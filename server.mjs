import http from 'node:http';
import {createHash,randomUUID} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import Model from './ui/model.js';
import Discovery from './ui/discovery.js';

const port=Number(process.env.PROJECTS_PORT||48627), host='127.0.0.1', base='http://'+host+':'+port;
const home=path.resolve(process.env.PROJECTS_HOME||path.join(os.homedir(),'.folio-projects'));
const files=path.join(home,'pdf'), registry=path.join(home,'projects.json');
fs.mkdirSync(files,{recursive:true,mode:0o700});
const ui=fileURLToPath(new URL('./ui/',import.meta.url));
const assets={'harvest.js':'text/javascript','collection.js':'text/javascript','artwork.js':'text/javascript','lookup-examples.js':'text/javascript','index.html':'text/html','style.css':'text/css','font.woff2':'font/woff2','icons.js':'text/javascript','model.js':'text/javascript','example.js':'text/javascript','io.js':'text/javascript','app.js':'text/javascript','discovery.js':'text/javascript','finder.js':'text/javascript'};
const read=()=>fs.existsSync(registry)?JSON.parse(fs.readFileSync(registry,'utf8')):null;
async function bytes(req,max=25*1024*1024){
  let n=0;const chunks=[];
  for await(const c of req){n+=c.length;if(n>max)throw Error('파일이 너무 큽니다.');chunks.push(c)}
  return Buffer.concat(chunks);
}
function save(data){
  const s=read();if((s?.rev??0)!==data.rev)throw Error('다른 창에서 저장했습니다. 새로고침 후 다시 시도하세요.');
  Model.check(data);data.rev++;
  const tmp=registry+'.'+randomUUID();
  fs.writeFileSync(tmp,JSON.stringify(data),{flush:true,mode:0o600});
  if(s)fs.copyFileSync(registry,registry+'.previous');
  fs.renameSync(tmp,registry);return {rev:data.rev};
}
let calls=[];
function publicationDate(raw){
  const s=String(raw||'').slice(0,10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)?s:'';
}
function bibliography(x){
  const lines=[];
  function line(label,...fields){
    const values=[...new Set(fields.flat().filter(v=>typeof v==='string'&&v.trim()))];
    if(values.length)lines.push(label+' · '+values.join(' / '));
  }
  line('유형',x.stiTypeDetails,x.stiType);
  line('담당 센터',x.center?.name,x.center?.code);
  line('저자 소속',(x.authorAffiliations||[]).map(a=>a.meta?.organization?.name));
  line('문서번호',x.otherReportNumbers);
  line('분야',x.subjectCategories,x.keywords);
  for(const pub of x.publications||[]){
    line('간행물',pub.publicationName,pub.name,pub.publisher,pub.volume,pub.issue,pub.pageRange,publicationDate(pub.publicationDate));
    line('DOI',pub.doi);
  }
  line('학술회의',(x.meetings||[]).map(m=>m.name||m.meetingName));
  line('과제 및 계약',(x.fundingNumbers||[]).map(f=>f.number));
  return lines.join('\n').slice(0,1000000);
}
async function nasa(body){
  const q=String(body.q||'').trim().slice(0,280);
  if(!q)throw Error('검색어를 입력하세요.');
  const id=Discovery.idOf(q);
  const url=new URL('https://ntrs.nasa.gov/api/citations/'+(id||'search'));
  if(!id){
    url.searchParams.set(['title','reportNumber','q'].includes(body.field)?body.field:'q',q);
    const from=Math.min(body.collect===true?9999:9988,Math.max(0,parseInt(body.from)||0));
    const size=body.collect===true?Math.min(100,10000-from):12;
    url.searchParams.set('page.size',String(size));
    url.searchParams.set('page.from',String(from));
    if(body.pdf)url.searchParams.set('disseminated','DOCUMENT_AND_METADATA');
    for(const [key,suffix] of [['start','-01-01'],['end','-12-31']]){
      const value=body[key];
      const bound=/^\d{4}$/.test(value)?value+suffix:body.collect===true?publicationDate(value):'';
      if(bound)url.searchParams.set(key==='start'?'published.gte':'published.lte',bound);
    }
  }
  const r=await nasaFetch(url);
  if(r.status===404&&id)return {total:0,items:[]};
  if(!r.ok)throw Error('NTRS 응답 오류 ('+r.status+'). 잠시 후 다시 시도하세요.');
  const j=await r.json();
  if(!id&&(!Array.isArray(j.results)||!Number.isInteger(j.stats?.total)))throw Error('NTRS 검색 결과 형식을 확인할 수 없습니다.');
  const result={total:id?1:j.stats.total,estimate:!!j.stats?.estimate,items:(id?[j]:j.results).map(x=>({
    id:String(x.id),title:String(x.title||'').trim()||String(x.id),code:String(x.otherReportNumbers?.[0]||'NTRS '+x.id),
    author:(x.authorAffiliations||[]).map(a=>a.meta?.author?.name).filter(Boolean).join(' · ').slice(0,1000000),
    bibliography:bibliography(x),
    date:publicationDate(x.publications?.[0]?.publicationDate),type:x.stiType||'',
    textAvailable:!!x.downloads?.some(d=>d.links?.fulltext?.endsWith('.txt')),
    pdf:!!x.downloads?.some(d=>d.links?.pdf),abstract:x.abstract?.slice(0,1000000)||'',
    projectNames:Discovery.projectNames(x.fundingNumbers),
    funding:[...new Set((x.fundingNumbers||[]).filter(f=>f.type!=='PROJECT'||!/[a-zA-Z가-힣]/.test(String(f.number||''))).map(f=>String(f.number||'').trim()).filter(v=>v.length>=5&&v.length<=200&&/\d/.test(v)))].slice(0,40)
  }))};
  if(id && body.includeText===true && String(j.id)===id){
    // Only follow a public text link for this exact record, never a user-supplied URL.
    const base='https://ntrs.nasa.gov/api/citations/'+id+'/downloads/';
    const link=j.downloads?.map(d=>d.links?.fulltext).find(x=>typeof x==='string'&&x.endsWith('.txt'));
    result.notice='공개 텍스트가 없어 서지정보와 초록을 사용했습니다.';
    if(link)try{
      const u=new URL(link,base);
      if(!u.href.startsWith(base)||!/^[A-Za-z0-9_.%-]+\.txt$/.test(u.href.slice(base.length)))return result;
      let response=await nasaFetch(u,'manual');
      if([301,302,303,307,308].includes(response.status)){
        const target=new URL(response.headers.get('location'),u);
        await response.body?.cancel();
        if(target.origin!=='https://sti-public.s3.us-gov-west-1.amazonaws.com'||
           target.username||target.password||target.pathname!=='/'+id+'/'+u.href.slice(base.length))return result;
        response=await nasaFetch(target);
      }
      if(!response.ok || !/^text\/plain/i.test(response.headers.get('content-type')||'')){
        await response.body?.cancel();return result;
      }
      const decoder=new TextDecoder();
      let text='';
      for await (const chunk of response.body){
        text+=decoder.decode(chunk,{stream:true});
        if(text.length>=120000)break;
      }
      result.fulltext=text.slice(0,120000).trim();
      if(result.fulltext)result.notice='NTRS 공개 텍스트 '+result.fulltext.length.toLocaleString('ko')+'자 대조'+(text.length>=120000?' (앞부분)':'');
    }catch(e){
      if(e.retryAfter)throw e;
      result.notice='본문을 가져오지 못해 서지정보와 초록을 사용했습니다.';
    }
  }
  return result;
}
async function nasaFetch(url,redirect='error'){
  calls=calls.filter(t=>Date.now()-t<900000);
  if(calls.length>=440)throw Object.assign(Error('NASA 요청 한도에 도달했습니다.'),{retryAfter:Math.ceil((calls[0]+900000-Date.now())/1000)+1});
  calls.push(Date.now());
  let r;
  const signal=AbortSignal.timeout(15500);
  try{
    const request=()=>fetch(url,{signal,redirect});
    r=await request();
    if([502,503,504].includes(r.status)&&!r.headers.has('retry-after')&&calls.length<440){
      await r.body?.cancel();
      await new Promise(resolve=>setTimeout(resolve,1200));
      calls.push(Date.now());r=await request();
    }
  }catch{throw Error('NASA에 연결하지 못했습니다. 네트워크를 확인하세요.')}
  if(r.status===429){
    await r.body?.cancel();
    const delay=r.headers.get('retry-after');
    const seconds=Number(delay)||Math.ceil((Date.parse(delay)-Date.now())/1000)||900;
    throw Object.assign(Error('NASA 요청 한도에 도달했습니다.'),{retryAfter:Math.max(5,seconds)});
  }
  return r;
}
const server=http.createServer(async(req,res)=>{
  const json=(obj,status=200)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(obj))};
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  try{
    if(req.headers.host!==host+':'+port)return json({},403);
    const page=new URL(req.url,base).pathname.slice(1)||'index.html';
    if(req.method==='GET'&&Object.hasOwn(assets,page)){res.setHeader('Content-Type',assets[page]);return res.end(fs.readFileSync(path.join(ui,page)))}
    if(page==='favicon.ico'){res.writeHead(204);return res.end()}
    if(req.method==='GET'&&/^pdf\/[a-f0-9]{64}$/.test(page)&&req.headers['sec-fetch-site']!=='cross-site'){
      const file=path.join(home,page+'.pdf');if(!fs.existsSync(file))return json({error:'다른 기기의 PDF입니다. 해당 판본에 사본을 다시 연결하세요.'},404);
      res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition','inline; filename="document.pdf"');
      return fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
    }
    if(req.method!=='POST'||req.headers.origin!==base||req.headers['x-projects']!=='1')return json({},403);
    if(page==='upload'){
      const b=await bytes(req,100*1024*1024);
      if(b.subarray(0,5).toString()!=='%PDF-')throw Error('PDF 형식을 확인하세요.');
      const key=createHash('sha256').update(b).digest('hex'),target=path.join(files,key+'.pdf');
      if(!fs.existsSync(target)){
        const tmp=path.join(files,randomUUID()+'.tmp');fs.writeFileSync(tmp,b,{flush:true,mode:0o600});fs.renameSync(tmp,target);
      }
      return json({key});
    }
    const limit=page==='save'?100:page==='export'?200:25;
    const data=JSON.parse((await bytes(req,limit*1024*1024)).toString()||'{}');
    if(page==='load')return json(read());
    if(page==='save')return json(save(data));
    if(page==='export'){
      if(!['csv','json','md'].includes(data.ext)||typeof data.contents!=='string')return json({},400);
      const exports=path.join(home,'exports');fs.mkdirSync(exports,{recursive:true,mode:0o700});
      const filename='Folio-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID().slice(0,5)+'.'+data.ext;
      const target=path.join(exports,filename);
      fs.writeFileSync(target,data.contents,{flag:'wx',mode:0o600,flush:true});return json({path:target});
    }
    if(page==='search')return json(await nasa(data));
    if(page==='present')return json({found:/^[0-9a-f]{64}$/.test(data.key)&&fs.existsSync(path.join(files,data.key+'.pdf'))});
    return json({},404);
  }catch(e){return json({error:e.message,retryAfter:e.retryAfter},e.retryAfter?429:400)}
});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Check running server at '+base:e.message);process.exitCode=1});
server.listen(port,host,()=>{
  console.log('Folio Projects   '+base+'   /   Ctrl+C to stop');
  if(process.argv.includes('--open')){
    const [cmd,...args]=process.platform==='win32'?['rundll32.exe','url.dll,FileProtocolHandler',base]:[process.platform==='darwin'?'open':'xdg-open',base];
    const child=spawn(cmd,args,{stdio:'ignore',windowsHide:true});child.on('error',()=>console.log(base));child.unref();
  }
});
