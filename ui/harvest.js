'use strict';
// One step consumes one search page or one public text. The cursor advances
// only after a successful response, so a retry cannot skip a failed page.
const Harvest=(()=>{
  const D=typeof module!=='undefined'?require('./discovery.js'):Discovery;
  function terms(input){
    const seen=new Set(),list=[];
    for(const raw of input.split(/\r?\n/)){
      const s=raw.replace(/"/g,'').trim().replace(/\s+/g,' ');
      if(!s||seen.has(s.toLowerCase()))continue;
      if(s.length>278)throw Error('검색어 한 줄은 278자까지 가능합니다.');
      seen.add(s.toLowerCase());list.push(s);
    }
    if(!list.length)throw Error('프로젝트명 또는 별칭을 입력하세요.');
    return list;
  }
  function existing(project){
    const ids=new Set(),legacy={docs:[]};
    for(const doc of project.docs){
      const id=D.ntrs(doc);
      if(id)ids.add(id);else legacy.docs.push(doc);
    }
    return item=>ids.has(item.id)||!!(legacy.docs.length&&D.find(legacy,{
      ntrs:item.id,code:item.code,title:item.title,versions:[{url:D.nasaURL(item.id)}]
    }));
  }
  function classify(project,item,fulltext=''){
    const doc={...item,ntrs:item.id,versions:[]};
    const hits=D.candidates(doc,[project],fulltext);
    const target=h=>h.targets.includes(project.id);
    const primary=hits.ranked.find(target),hit=primary||hits.references.find(target);
    const evidence=hit?.evidence[0];
    const conflict=primary?.evidence.find(e=>['소속 부정','탑재 제외'].includes(e.relation));
    if(conflict)return {group:'review',proof:'근거 충돌 · '+conflict.label+' — '+conflict.excerpt};
    // Short aliases can refer to unrelated instruments, missions or processes.
    if(primary&&/^[A-Z]{2,4}$/.test(evidence.match)){
      const content=D.key([item.title,item.abstract,...(item.projectNames||[]),fulltext].join(' '));
      const spellings=[hit.name,...D.relatedTerms(hit.name)].filter(n=>n.length>4);
      if(!spellings.some(n=>content.includes(D.key(n))))
        return {group:'review',proof:'약칭만 일치 · '+evidence.label+' — '+evidence.excerpt};
    }
    // A name in an abstract, a body citation or an instrument name alone
    // is too weak for automatic registration. Keep those hits for review.
    const direct=primary?.evidence.find(e=>{
      if(e.label==='NTRS 과제명')return true;
      if(e.relation&&!['지원 명시','탑재·관측'].includes(e.relation))return false;
      if(e.label==='제목'||e.relation==='지원 명시'||e.relation==='탑재·관측')return true;
      if(!['초록','NTRS 본문'].includes(e.label)||!e.match||e.offset<0)return false;
      const before=e.excerpt.slice(0,e.offset),after=e.excerpt.slice(e.offset+e.match.length);
      return /\b(?:developed|designed|created|conducted|performed|built|produced|prepared|tested|measured|demonstrated|validated) (?:for|under|within|by|as part of)(?: the)?(?: NASA)? $/i.test(before)
        ||/^\s*(?:\([A-Za-z0-9 -]{2,16}\)\s*)?(?:project|program(?:me)?|mission)\b/i.test(after)
        ||/^\s*(?:프로젝트|사업|임무)(?:에서|의|을|를|에|으로)/.test(after);
    });
    const best=direct||evidence;
    return {group:direct?'direct':primary?'review':hit?'mention':'review',
      proof:hit?(best.relation||hit.relation)+' · '+best.label+' — '+best.excerpt:'검색어만 일치 · 프로젝트와의 관계를 확인하세요.'};
  }
  const day=ms=>new Date(ms).toISOString().slice(0,10);
  function split(range){
    const low=Date.parse(range.start||'1800-01-01'),high=Date.parse(range.end||'2200-12-31');
    if(low>=high)return [];
    const mid=Math.floor((low+high)/172800000)*86400000;
    return [{start:range.start,end:day(mid),from:0},{start:day(mid+86400000),end:range.end,from:0}];
  }
  class Job{
    constructor(project,config){
      this.project={id:project.id,name:project.name,docs:[]};
      this.terms=terms(config.terms);
      const {start='',end=''}=config;
      if([start,end].some(y=>y&&!/^[1-9]\d{3}$/.test(y))||(start&&end&&start>end))throw Error('발행 연도 범위를 확인하세요.');
      this.config={terms:this.terms.join('\n'),start,end,includeText:!!config.includeText,auto:config.auto!==false};
      this.queue=this.terms.map(term=>({term,start:start&&start+'-01-01',end:end&&end+'-12-31',from:0}));
      this.rows=new Map();this.warnings=new Set();this.scanned=0;this.duplicates=0;
      this.texts=[];this.processed=0;this.read=0;this.done=false;
      this.expected=new Map();this.unique=new Map();
    }
    insert(item,term){
      const row=this.rows.get(item.id);
      if(row){
        if(row.terms.includes(term))return;
        row.terms.push(term);
      }else this.rows.set(item.id,{item,terms:[term],...classify(this.project,item)});
      this.unique.set(term,(this.unique.get(term)||0)+1);
    }
    async step(request){
      if(this.done)return;
      if(this.queue.length){
        const range=this.queue[0],{term,start,end,from}=range;
        const r=await request({q:'"'+term+'"',start,end,from,collect:true});
        if(!Number.isInteger(r.total)||r.total<0||!Array.isArray(r.items)||r.items.some(x=>!D.idOf(x.id)))
          throw Error('NTRS 응답의 문서 식별번호 또는 건수를 확인할 수 없습니다.');
        if(!this.expected.has(term))this.expected.set(term,r.total);
        if(range.total!==undefined&&range.total!==r.total)this.warnings.add(term+' 검색 중 결과 수가 바뀌었습니다.');
        range.total=r.total;
        // A wide query can exceed the NTRS offset window. Visit disjoint
        // publication dates and keep any undated hits from the parent page.
        if(!from&&(r.total>10000||r.estimate&&r.total>=10000)){
          const halves=split(range);
          if(halves.length){
            for(const item of r.items)this.insert(item,term);
            this.queue.splice(0,1,...halves.map(h=>({...h,term})));
            this.warnings.add(term+' 검색은 발행일로 나누어 수집했습니다. 날짜 미상 자료가 빠질 수 있습니다.');
            return;
          }
          this.warnings.add(term+' 검색의 하루 결과가 조회 한도를 넘었습니다. 검색어를 좁혀 주세요.');
        }else if(r.estimate)this.warnings.add(term+' 검색 건수는 추정치입니다.');
        if(!r.items.length&&from<r.total)throw Error('NTRS가 빈 페이지를 반환했습니다. 이어서 다시 시도하세요.');
        for(const item of r.items){
          if(this.rows.has(item.id))this.duplicates++;
          this.insert(item,term);
        }
        this.scanned+=r.items.length;range.from+=r.items.length;
        if(range.from>=r.total||range.from>=10000){
          this.queue.shift();
          if(this.queue[0]?.term!==term&&(this.unique.get(term)||0)!==this.expected.get(term))
            this.warnings.add(term+' 검색의 고유 문서 수가 NTRS 집계와 다릅니다. 결과가 일부 누락됐을 수 있습니다.');
        }
        if(!this.queue.length&&this.config.includeText)
          this.texts=[...this.rows.values()].filter(row=>row.item.textAvailable);
      }else{
        const row=this.texts[this.processed];
        const r=await request({q:row.item.id,includeText:true});
        if(r.fulltext&&r.items?.[0]?.id===row.item.id){
          Object.assign(row,classify(this.project,row.item,r.fulltext));
          row.text=r.notice||'공개 본문 대조';this.read++;
        }else row.text=r.notice||'본문 미확보 · 서지정보만 사용';
        this.processed++;
      }
      this.done=!this.queue.length&&this.processed>=this.texts.length;
    }
    automatic(project){
      const exists=existing(project),selection=new Set();
      if(this.config.auto&&!this.queue.length)for(const row of this.rows.values()){
        if(row.group==='direct'&&!exists(row.item))selection.add(row.item.id);
      }
      return selection;
    }
    register(project,selection,convert,date,automatic=false){
      if(project.id!==this.project.id||project.name!==this.project.name)throw Error('수집 대상 프로젝트를 다시 확인하세요.');
      const exists=existing(project),docs=[];
      for(const row of this.rows.values()){
        if(!selection.has(row.item.id)||exists(row.item)||(automatic&&row.group!=='direct'))continue;
        const d=convert(row.item);
        d.projectIndex={role:row.group==='mention'?'비교·참조':'관련 자료',
          proof:(automatic?'자동 수집 · ':'')+row.proof+' (NTRS 검색어 · '+row.terms.join(' / ')+')',source:D.nasaURL(row.item.id),date};
        docs.push(d);
      }
      project.docs=docs.concat(project.docs);
      return docs.length;
    }
  }
  return {terms,existing,Job};
})();
if(typeof module!=='undefined')module.exports=Harvest;
