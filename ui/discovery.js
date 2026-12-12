'use strict';
// No service or embedding model is required. A match is a lead, never an assertion of affiliation.
const Discovery = (() => {
  const stable = s => (s || '').normalize('NFKC').toLowerCase().replace(/[‐‑‒–—−]/g,'-').trim().replace(/\s+/g,' ');
  const key = s => stable(s).replace(/[\s_-]/g,'');
  const compact = s => (s || '').normalize('NFKC').replace(/[‐‑‒–—−]/g,'-').replace(/\s+/g,' ').trim();
  const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const idOf = s => String(s || '').trim().match(/^(?:(?:NTRS\s*(?:ID\s*)?[:#-]?\s*)|(?:https?:\/\/ntrs\.nasa\.gov\/(?:api\/)?citations\/))?(\d{10,12})(?:\/?(?:[?#].*)?|\/downloads\/[^?\s]+(?:\?.*)?)$/i)?.[1] || '';
  const nasaURL = id => 'https://ntrs.nasa.gov/citations/'+id;
  const ntrs = d => idOf(d.ntrs) || idOf(d.code) || d.versions.map(v=>idOf(v.url)).find(Boolean) || '';
  const catalog = [
    ['Ares I-X','Ares 1-X','Ares I X'], ['Ares I','Ares 1'], ['Ares V','Ares 5'],
    ['Constellation Program','CxP'], ['Space Launch System','SLS'], ['Orion','Orion MPCV'],
    ['Artemis I','Artemis 1'], ['Artemis II','Artemis 2'], ['Artemis III','Artemis 3'],
    ['Artemis IV','Artemis 4'], ['Artemis Program'], ['Apollo Program'],
    ['Space Shuttle'], ['International Space Station','ISS','국제우주정거장'],
    ['Lunar Gateway','Gateway Program'], ['Lunar Reconnaissance Orbiter','LRO'],
    ['Mars Science Laboratory','MSL','Curiosity Rover'], ['Mars 2020','Perseverance Rover'],
    ['Mars Reconnaissance Orbiter','MRO'],['Mars Sample Return'],['Europa Clipper'],
    ['James Webb Space Telescope','JWST'], ['Hubble Space Telescope','HST'],
    ['Nancy Grace Roman Space Telescope','Roman Space Telescope','WFIRST'],
    ['Parker Solar Probe'], ['OSIRIS-REx'], ['New Horizons'],
    ['KSLV-II','KSLV-2','Nuri','누리호'], ['KSLV-I','KSLV-1','나로호'],
    ['Danuri','Korea Pathfinder Lunar Orbiter','KPLO','다누리']
  ];
  const omit = /^(?:NASA|ESA|KARI|JAXA|the|this|that|research|test|our|its|space|an?|new|current|future|data|analysis|engineering|science|flight|design|mission|project|program|연구|본|해당|우리|개발|우주|시험|분석|탐사|한국|신규|공동|수행)$/i;
  const program = name => /(?:program(?:me)?|프로그램|사업)$/i.test(name);
  function candidates(doc, projects, fulltext='') {
    const fields = [
      ['제목',doc.title,60],['문서번호',doc.code,38],['초록',doc.abstract,45],['입력 발췌',doc.excerpt,40],
      ['대상 체계',doc.scope,32],['본문',doc.versions.map(v=>v.body).filter(Boolean).join('\n'),24],
      ['NTRS 본문',fulltext,22],['연구 노트',doc.note,12]
    ].filter(([,s])=>s).map(([label,s,weight])=>[label,compact(s.slice(0,120000)),weight]);
    const names = new Map(), byAlias = new Map(), hits = new Map();
    function add(name,aliases=[],kind='프로젝트',target='') {
      name=compact(name).slice(0,100);
      if(!name || key(name).length<2 || (!target && omit.test(name)))return;
      const canonical=byAlias.get(key(name)) || key(name);
      let item=names.get(canonical);
      if(!item){
        item={name,kind,aliases:new Set(),targets:[]};names.set(canonical,item);
      }
      if(target)item.targets.push(target);
      for(const v of [name,...aliases]){
        if(!key(v))continue;
        byAlias.set(key(v),canonical);item.aliases.add(v);
      }
    }
    for(const [name,...aliases] of catalog)add(name,aliases,program(name)?'프로그램':'프로젝트');
    for(const p of projects){
      add(p.name,[],program(p.name)?'프로그램':'프로젝트',p.id);
      if(p.program)add(p.program,[],'프로그램');
    }
    const record=(item,label,excerpt,weight,match='')=>{
      const k=key(item.name);
      if(!hits.has(k))hits.set(k,{name:item.name,kind:item.kind,targets:item.targets,evidence:[],score:0});
      const hit=hits.get(k);
      if(hit.evidence.some(e=>e.label===label))return;
      hit.evidence.push({label,excerpt,match,weight});
      hit.score+=weight;
    };
    const terms=[...names.values()].flatMap(item=>[...item.aliases].map(alias=>[item,alias]));
    terms.sort((a,b)=>b[1].length-a[1].length);
    for(const [label,s,w] of fields){
      const covered=[];
      function mention(item,word,pos,boost=0){
        if(covered.some(([a,b])=>pos<b&&pos+word.length>a))return;
        if(covered.length<250)covered.push([pos,pos+word.length]);
        let start=Math.max(0,pos-56),end=Math.min(s.length,pos+word.length+80);
        record(item,label,(start?'…':'')+s.slice(start,end)+(end<s.length?'…':''),w+boost,word);
      }
      // Longer variants take precedence at the same position (Ares I-X vs Ares I).
      for(const [item,alias] of terms){
        const term=compact(alias).split(/[ -]+/).map(escape).join('[ -]+');
        if(!term)continue;
        const re=new RegExp('(?<![a-z0-9])'+term+'(?![a-z0-9]|-[a-z0-9])','ig');
        let n=0;
        for(const m of s.matchAll(re)){
          if(++n>40)break;
          if(/^[A-Z]{2,4}$/.test(alias)&&m[0]!==alias)continue;
          const tail=s.slice(m.index+m[0].length,m.index+m[0].length+28);
          const explicit=/^ (?:project|program(?:me)?|mission)\b/i.test(tail)||/^ ?(?:프로젝트|사업|임무|프로그램)/.test(tail);
          mention(item,m[0],m.index,explicit?18:0);
        }
      }
      // Extract named projects even when they are absent from both the catalog and the user's workspace.
      function named(raw,pos,type,match=raw){
        let name=raw.replace(/^(?:(?:The|This|Our|For|Under|NASA|ESA|KARI|A|An|In|Of|On|And|From|About|To|Through|During|Within|As|By|With|Using|Supporting|Design|Overview|Report|본|해당|이|위한|대한|연구|개발) +)+/gi,'').trim();
        if(!name||omit.test(name)||name.length>100||key(name).length<2||/^(?:Forward Plan|Upper Stage|First Stage|Second Stage|Space Systems|NASA Space|General|Office|Operations|Overview|International|National|Safety|Control|Status|Reference|Background|Phase [IVX]+)$/i.test(name))return;
        const isProgram=program(type), kind=isProgram?'프로그램':'프로젝트';
        if(isProgram&&!program(name))name+=' '+type;
        const item=names.get(byAlias.get(key(name)))||{name,kind,targets:[]};
        mention(item,match,pos,15);
      }
      for(const m of s.matchAll(/(?:^|[^\p{L}\d])((?:[A-Z][A-Za-z0-9‐-]*(?: +|$)){1,6})(?:\([A-Z0-9-]{2,15}\) )?([Pp]roject|[Pp]rogram(?:me)?|[Mm]ission)\b/gu)){
        const phrase=m[0].trim().replace(/^[^A-Za-z0-9]+/,'');
        named(m[1],m.index+m[0].indexOf(phrase),m[2],phrase);
      }
      for(const m of s.matchAll(/(?:^|[(;,.]\s*|\s(?=프로젝트명|사업명|과제명|임무명))(Project|Program|Mission|프로젝트명?|사업명|과제명|임무명)(?: Name)?\s*[:=]\s*([A-Za-z가-힣0-9][\w가-힣-]*(?: +[A-Z가-힣][\w가-힣-]*){0,6})/gu)){
        named(m[2],m.index+m[0].indexOf(m[2]),m[1]);
      }
      for(const m of s.matchAll(/(?:^|[\s(])([가-힣A-Za-z0-9][가-힣A-Za-z0-9-]{1,40})\s*(프로젝트|프로그램|사업|탐사선)(?=[은는이가을를의에와과로\s.,)]|$)/gu)){
        named(m[1],m.index+m[0].indexOf(m[1]),m[2]);
      }
      for(const m of s.matchAll(/\b(?:Project [A-Z][A-Za-z0-9-]{2,35}|(?:Apollo|Gemini|Voyager|Surveyor|Landsat|Mariner|Pioneer|Viking|STS)[ -]\d{1,3}[A-Z]?)\b/g)){
        const term=m[0].replace(/^Project /,'');
        if(!/^(?:Office|Manager|Management|Team|Report|Overview|Plan|Systems|Review|Requirements|Integration|Success|Documentation|Status|Name)$/i.test(term))named(term,m.index,'Project',m[0]);
      }
    }
    const registered=[];
    for(const project of projects){
      const saved=find(project,doc);
      if(saved)registered.push({project,doc:saved});
      if(!doc.funding?.length || saved)continue;
      const sibling=project.docs.find(d=>d.funding?.some(k=>doc.funding.includes(k)));
      if(sibling){
        const term=sibling.funding.find(k=>doc.funding.includes(k));
        const item=names.get(byAlias.get(key(project.name)));
        if(item)record(item,'과제번호 일치',term+' · '+sibling.title.slice(0,125),25,term);
      }
    }
    if(hits.has('aresi')||hits.has('aresv')||hits.has('aresix')){
      if(!hits.get('ares')?.targets.length)hits.delete('ares');
    }
    const ranked=[...hits.values()].sort((a,b)=>b.score-a.score);
    for(const h of ranked)h.evidence.sort((a,b)=>b.weight-a.weight);
    return {registered,ranked:ranked.slice(0,18)};
  }
  function find(project,d){
    const n=ntrs(d);
    return project.docs.find(other=>other.id===d.id && other===d)
      || project.docs.find(other=>n && ntrs(other)===n)
      || project.docs.find(other=>!(n&&ntrs(other)&&n!==ntrs(other)) && (
          (key(d.code)&&key(d.code)===key(other.code)) ||
          d.versions.some(v=>v.url&&other.versions.some(u=>u.url===v.url)) ||
          (stable(d.title) && stable(d.title)===stable(other.title) && !(key(d.code)&&key(other.code)&&key(d.code)!==key(other.code)))
        ));
  }
  return {idOf,nasaURL,ntrs,key,find,candidates};
})();
if(typeof module!=='undefined')module.exports=Discovery;
