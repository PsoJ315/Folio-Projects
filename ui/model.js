'use strict';
const Model=(()=>{
  const uid=()=>crypto.randomUUID?.()||'id'+[...crypto.getRandomValues(new Uint32Array(4))].join('-');
  const fmt='folio-projects-v1';
  // The register and JSON backups carry the encoded images, so cap their sizes.
  const artLimits=Object.freeze({photo:512*1024,patch:192*1024});
  function validImage(src,limit){
    if(typeof src!=='string'||src.length>limit)return false;
    const part=src.slice(src.indexOf(',')+1);
    return /^data:image\/(?:png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/|webp;base64,UklGR)/.test(src)
      &&part.length>=32&&part.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(part);
  }
  const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s./_–—-]/g,'');
  function safeURL(s){
    if(!s)return '';
    try {const u=new URL(s); if(['https:','http:'].includes(u.protocol)&&!u.username&&!u.password)return u.href}catch{}
    return '';
  }
  function byDate(a,b){return (a.date||'9999').localeCompare(b.date||'9999')}
  function versions(d){return [...d.versions].sort((a,b)=>a.date.localeCompare(b.date)).reverse()}
  function latest(d){return versions(d)[0]}
  const hasContent=v=>!!(v.url||v.body||v.file);
  const missing=d=>!hasContent(latest(d));
  function at(d,s){
    const link=d.events.find(t=>t.id===s.id);
    if(link?.version) return {v:d.versions.find(x=>x.id===link.version),mode:link.role};
    const v=versions(d).find(v=>v.date&&s.date&&v.date<=s.date);
    return {v,mode:v?'발행일 기준 후보':'당시 판본 미확인'};
  }
  function blank(name='새 프로젝트'){
    return {id:uid(),name,program:'',org:'',summary:'',stages:[],docs:[],edges:[]};
  }
  function record(code,title,kind='기술보고서',url='',date='',label=''){
    return {id:uid(),code,title,kind,scope:'',note:'',author:'',ntrs:'',events:[],
      versions:[{id:uid(),label,url,date,body:'',source:'',basis:'',file:'',filename:''}]};
  }
  function search(d,q){return norm([d.title,d.code,d.author,d.ntrs,d.kind,d.scope,d.note,d.abstract,d.bibliography,d.excerpt,d.projectIndex?.role,d.projectIndex?.proof,...(d.projectNames||[]),...(d.funding||[]),...d.versions.flatMap(v=>[v.label,v.body,v.basis,v.filename,v.date])].join(' ')).includes(norm(q))}
  const roles=['관련 자료','소속 연구','비교·참조'];
  function indexDocument(project,source,existingId,entry){
    let d=project.docs.find(item=>item.id===existingId);
    if(existingId&&!d)throw Error('저장 대상 문서를 다시 확인하세요.');
    if(!d){
      if(dup(project,source))throw Error('기존 문서와 번호 또는 원문 주소가 겹칩니다. 문서 대장에서 확인하세요.');
      d=structuredClone(source);
      d.id=uid();d.events=[];
      for(const v of d.versions)v.id=uid();
      project.docs.unshift(d);
    }
    d.projectIndex={...entry};
    return d;
  }
  const dup=(p,d)=>p.docs.find(x=>x.id!==d.id&&(
    d.ntrs&&x.ntrs?x.ntrs===d.ntrs:
    (d.code&&norm(d.code)&&norm(d.code)===norm(x.code))||d.versions.some(v=>v.url&&x.versions.some(w=>w.url===v.url))));
  function check(data){
    function ok(x,m='프로젝트 데이터 형식을 확인하세요.'){if(!x)throw Error(m)}
    function fields(o,list){for(const k of list.split(' '))ok(typeof o[k]==='string'&&o[k].length<1000001)}
    function links(o){for(const k of ['url','source'])if(o[k])ok(safeURL(o[k]),'올바른 http 또는 https 주소를 입력하세요.')}
    function date(s){if(s)ok(/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s))&&new Date(s).toISOString().startsWith(s),'날짜를 확인하세요.')}
    function ids(xs){
      ok(Array.isArray(xs)); const set=new Set();
      for(const x of xs){ok(typeof x?.id==='string'&&/^[\w-]{1,96}$/.test(x.id)&&!set.has(x.id)); set.add(x.id)}
      return set;
    }
    ok(data?.schema===fmt&&Array.isArray(data.projects)&&data.projects.length>0);
    ids(data.projects);
    for(const p of data.projects){
      fields(p,'name program org summary'); ok(p.name.trim(),'프로젝트명을 입력하세요.');
      if(p.artwork!==undefined){
        const a=p.artwork;
        ok(a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).every(k=>['photo','patch','position'].includes(k)),'프로젝트 이미지 설정을 확인하세요.');
        for(const key of Object.keys(artLimits))if(a[key]!==undefined)
          ok(validImage(a[key],artLimits[key]),'프로젝트 이미지의 형식이나 용량을 확인하세요.');
        if(a.position!==undefined)ok(Number.isInteger(a.position)&&a.position>=0&&a.position<=100,'사진 위치를 확인하세요.');
      }
      const ds=ids(p.docs), ss=ids(p.stages);ids(p.edges);
      for(const s of p.stages){
        fields(s,'title code date target note source state'); ok(s.title.trim()&&s.code.trim(),'단계명과 약어가 필요합니다.');links(s);date(s.date);
      }
      for(const d of p.docs){
        fields(d,'title code kind scope author note ntrs');ok(d.title.trim(),'문서 제목이 필요합니다.');
        if(d.abstract!==undefined)fields(d,'abstract');
        if(d.bibliography!==undefined)fields(d,'bibliography');
        if(d.excerpt!==undefined)fields(d,'excerpt');
        if(d.funding!==undefined)ok(Array.isArray(d.funding)&&d.funding.length<=40&&d.funding.every(f=>typeof f==='string'&&f.length<=200));
        if(d.projectNames!==undefined)ok(Array.isArray(d.projectNames)&&d.projectNames.length<=20&&d.projectNames.every(f=>typeof f==='string'&&f.trim()&&f.length<=100));
        if(d.projectIndex!==undefined){
          const entry=d.projectIndex;
          fields(entry,'role proof source date');
          ok(roles.includes(entry.role)&&entry.proof.trim()&&entry.date,'프로젝트 색인에 역할과 근거가 필요합니다.');
          links(entry);date(entry.date);
        }
        const vs=ids(d.versions);ok(vs.size>0);ids(d.events);
        for(const v of d.versions){
          fields(v,'label date body url file filename source basis');links(v);date(v.date);
          ok(!v.file||/^[0-9a-f]{64}$/.test(v.file),'첨부 파일 번호가 잘못되었습니다.');
        }
        for(const t of d.events){
          fields(t,'role version proof');ok(ss.has(t.id)&&(!t.version||vs.has(t.version)),'잘못된 단계·판본 연결입니다.');
          if(t.role==='적용 확인'){
            ok(t.version&&t.proof.trim(),'적용 판본과 근거를 함께 입력하세요.');
            const s=p.stages.find(s=>s.id===t.id),v=d.versions.find(v=>v.id===t.version);
            ok(!s.date||!v.date||s.date>=v.date,'단계 이후에 발행된 판본입니다. 적용일과 발행일을 다시 확인하세요.');
          }
        }
      }
      for(const r of p.edges){
        fields(r,'from to type note source');links(r);ok(ds.has(r.from)&&ds.has(r.to)&&r.from!==r.to,'문서 관계를 확인하세요.');
      }
    }
    return data;
  }
  function fromFolio(obj){
    if(obj?.schema!=='folio-1'||!Array.isArray(obj.items))throw Error('Folio 0.1 JSON 목록을 선택하세요.');
    return obj.items.map(i=>{
      const d=record(String(i.ident||''),String(i.title||''),String(i.type||'참고문헌'),safeURL(i.url));
      d.author=String(i.author||''); d.scope=String(i.collection||'');d.note=[i.note,i.year,i.tags,i.file?'Folio 로컬 사본 • '+(i.filename||'PDF 별도 연결 필요'):''].filter(Boolean).join('\n');
      return d;
    });
  }
  function toFolio(p){
    const now=new Date().toISOString();
    return {schema:'folio-1',collections:[p.name],items:p.docs.map(d=>{
      const v=latest(d);
      return {id:uid(),title:d.title,type:d.kind||'기술문헌',group:v.body?'doc':'ref',kind:'REF',url:v.url,author:d.author,year:v.date.slice(0,4),ident:d.code,collection:p.name,tags:d.scope,note:[v.label,d.note,v.body].filter(Boolean).join('\n').slice(0,20000),created:now,updated:now};
    })};
  }
  return {uid,fmt,artLimits,norm,safeURL,byDate,versions,latest,hasContent,missing,at,blank,record,search,dup,check,fromFolio,toFolio,roles,indexDocument};
})();
if(typeof module!=='undefined')module.exports=Model;

