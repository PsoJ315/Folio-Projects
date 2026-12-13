'use strict';
// No service or embedding model is required. A match is a lead, never an assertion of affiliation.
const Discovery = (() => {
  const stable = s => (s || '').normalize('NFKC').toLowerCase().replace(/[‐‑‒–—−]/g,'-').trim().replace(/\s+/g,' ');
  const key = s => stable(s).replace(/[\s_-]/g,'');
  const compact = s => (s || '').normalize('NFKC').replace(/[‐‑‒–—−]/g,'-').replace(/\s+/g,' ').trim();
  const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const idOf = s => String(s || '').trim().match(/^(?:(?:NTRS\s*(?:ID\s*)?[:#-]?\s*)|(?:https?:\/\/ntrs\.nasa\.gov\/(?:api\/)?citations\/))?(\d{10,16})(?:\/?(?:[?#].*)?|\/downloads\/[^?\s]+(?:\?.*)?)$/i)?.[1] || '';
  const nasaURL = id => 'https://ntrs.nasa.gov/citations/'+id;
  const ntrs = d => idOf(d.ntrs) || idOf(d.code) || d.versions.map(v=>idOf(v.url)).find(Boolean) || '';
  const catalog = [
    ['Ares I-X','Ares 1-X','Ares I X'], ['Ares I','Ares 1'], ['Ares V','Ares 5'],
    ['Constellation Program','CxP'], ['Space Launch System','SLS'], ['Orion','Orion MPCV'],
    ['Artemis I','Artemis 1'], ['Artemis II','Artemis 2'], ['Artemis III','Artemis 3'],
    ['Artemis IV','Artemis 4'], ['Artemis Program'], ['Apollo Program'],
    ['Space Shuttle'], ['International Space Station','ISS','국제우주정거장'],
    ['Shuttle–Mir','Shuttle/Mir','Mir-Shuttle','Mir/Shuttle'],
    ['Lunar Gateway','Gateway Program'], ['Lunar Reconnaissance Orbiter','LRO'],
    ['Mars Science Laboratory','MSL','Curiosity Rover'], ['Mars 2020','Perseverance Rover'],
    ['Mars Reconnaissance Orbiter','MRO'],['Mars Sample Return'],['Europa Clipper'],
    ['James Webb Space Telescope','JWST'], ['Hubble Space Telescope','HST'],
    ['Nancy Grace Roman Space Telescope','Roman Space Telescope','WFIRST','Wide Field Infrared Survey Telescope'],
    ['Parker Solar Probe'], ['OSIRIS-REx'], ['New Horizons'],
    ['KSLV-II','KSLV-2','Nuri','누리호'], ['KSLV-I','KSLV-1','나로호'],
    ['Danuri','Korea Pathfinder Lunar Orbiter','KPLO','다누리']
  ];
  const omit = /^(?:NASA|ESA|KARI|JAXA|the|this|that|research|test|our|its|space|an?|new|current|future|data|analysis|engineering|science|flight|design|mission|project|program|연구|본|해당|우리|개발|우주|시험|분석|탐사|한국|신규|공동|수행)$/i;
  const program = name => /(?:program(?:me)?|프로그램|사업)$/i.test(name);
  // A flown instrument provides a lead about the data source, not a second
  // spelling for its host mission. Never merge instrument and mission records.
  const instruments = [
    ['MEDLI2','Mars 2020'], ['MEDLI 2','Mars 2020'], ['MEDLI II','Mars 2020'],
    ['MEDLI','Mars Science Laboratory']
  ];
  const relatedTerms = name => {
    const group=catalog.find(g=>g.some(a=>key(a)===key(name)));
    if(!group)return [];
    return [...group,...instruments.filter(([,host])=>host===group[0]).map(([a])=>a)]
      .filter(q=>key(q)!==key(name));
  };
  const secondary = new Set(['소속 부정','비교·참조','탑재 제외','기술 계승','향후 활용','상위 사업','본문 언급']);
  const specificFlight = s => /^(?:Apollo|Gemini|Voyager|Surveyor|Landsat|Mariner|Pioneer|Viking|STS)[ -]\d{1,3}[A-Z]?$/i.test(s);
  // Read only the clause around this mention. A negative in the previous
  // sentence must not demote the next spacecraft in a list.
  function context(s,pos,word) {
    const boundary=/[.!?;。•…]|\s-\s|\b(?:but|whereas|however)\b/i;
    const before=s.slice(Math.max(0,pos-120),pos).replace(/\bvs\.(?=\s)/gi,"versus").split(boundary).pop().trim();
    const after=s.slice(pos+word.length,pos+word.length+90).split(boundary)[0].trim();
    if(/\b(?:no (?:relation|link) to|unrelated to|not (?:part of|associated with|affiliated with))(?: the)?$/i.test(before)
       || /^(?:와|과)\s*(?:무관|관련이 없)/.test(after))return '소속 부정';
    if(/\b(?:never|not)\s+(?:\w+\s+){0,2}(?:flown|used|installed|carried|deployed|included|tested|selected|intended|developed)\s+(?:on|for|by|in|aboard)(?:\s+the)?$|\bnot(?: (?:on|for|[A-Z0-9]+ on))?(?: the)?$/i.test(before)
       || /^(?:(?:mission|project|rover)\s+)?(?:did not|never)\s+(?:carry|use|include|fly)\b|^(?:에[는서]?|은|는)\s*.{0,20}(?:탑재되지 않|탑재하지 않|사용되지 않|미탑재)/i.test(after))return '탑재 제외';
    if(/\b(?:future|upcoming|subsequent|follow-on)\b[^,]{0,68}$|\b(?:in preparation for|for (?:future )?use (?:on|in|by)|will (?:also )?be (?:used|needed|applied) (?:in|for|on|during))\b.{0,30}$|(?:향후|후속|차기)\s*.{0,12}$/i.test(before)
       || /^(?:에서|에)\s*.{0,18}(?:활용|적용|사용).{0,7}(?:예정|계획|전망)/.test(after))return '향후 활용';
    if(/\b(?:heritage (?:of|from)|inherited from|builds? (?:up)?on|successor to|previously flown on|predecessor)\b.{0,45}$|\b(?:based on|derived from).{1,84}\b(?:flew|flown|tested|used) on(?: the)?$|(?:선행|이전)\s*(?:임무|사업)?\s*$/i.test(before)
       || /^(?:의|에서)\s*.{0,20}(?:계승|물려받|이어받)/.test(after))return '기술 계승';
    if(/\b(?:compared (?:to|with)|in contrast to|unlike|versus|vs|relative to|comparison (?:with|to)|more \w+ than)(?:\s+the)?$|(?:비교 대상|대조군)\s*$/i.test(before)
       || /^(?:와|과|에)\s*(?:비교|대조|비해)/.test(after))return '비교·참조';
    if(/\b(?:funded|sponsored|supported|commissioned|contracted) by(?: the)?(?: NASA)?$/i.test(before)
       || /^(?:의|에서)\s*(?:연구비|지원|후원|발주)/.test(after))return '지원 명시';
    if(/^(?:will fly|carried|carries|collected|flew|is equipped with|will carry)\b/i.test(after)
       || /\b(?:aboard|onboard|flown on|on board|data from|installed on)(?: the)?$/i.test(before))return '탑재·관측';
    return '';
  }
  // Preserve named PROJECT grants separately from non-unique contract numbers.
  function projectNames(funding=[]) {
    return [...new Set((funding||[]).filter(f=>f.type==='PROJECT').map(f=>compact(String(f.number||'')))
      .filter(v=>v.length>=2&&v.length<=100&&/\p{L}/u.test(v)&&!/^(?:none|n\/a|unknown|tbd)$/i.test(v)))].slice(0,20);
  }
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
    for(const [name,...aliases] of catalog)add(name,aliases,program(name)||key(name)==='shuttlemir'?'프로그램':'프로젝트');
    for(const p of projects){
      add(p.name,[],program(p.name)?'프로그램':'프로젝트',p.id);
      if(p.program)add(p.program,[],'프로그램');
    }
    const record=(item,label,excerpt,weight,match='',relation='',offset=-1)=>{
      const k=key(item.name);
      if(!hits.has(k))hits.set(k,{name:item.name,kind:item.kind,targets:item.targets,evidence:[],score:0});
      const hit=hits.get(k);
      const e={label,excerpt,match,weight,relation,offset};
      const i=hit.evidence.findIndex(v=>v.label===label&&secondary.has(v.relation)===secondary.has(relation));
      if(i<0)hit.evidence.push(e);
      else if(weight>hit.evidence[i].weight)hit.evidence[i]=e;
    };
    for(const v of doc.projectNames||[]){
      add(v,[]);
      const item=names.get(byAlias.get(key(v)));
      if(item)record(item,'NTRS 과제명',v,105,v,'지원 정보',0);
    }
    const terms=[...names.values()].flatMap(item=>[...item.aliases].map(alias=>[item,alias,'']));
    for(const [alias,host] of instruments)terms.push([names.get(key(host)),alias,'탑재 장비']);
    // RST is ambiguous without observatory or instrument context.
    if(/\b(?:WFI|Wide Field Instrument|coronagraph|telescope|observatory)\b/i.test([doc.title,doc.abstract,doc.excerpt].join(' ')))
      terms.push([names.get(byAlias.get('wfirst')),'RST','약칭']);
    terms.sort((a,b)=>b[1].length-a[1].length);
    for(const [label,s,w] of fields){
      const covered=[];
      const body=label==='NTRS 본문'||label==='본문';
      function mention(item,word,pos,boost=0,hint=''){
        if(covered.some(([a,b])=>pos<b&&pos+word.length>a))return;
        if(covered.length<250)covered.push([pos,pos+word.length]);
        const relation=context(s,pos,word)||hint;
        const start=Math.max(0,pos-100),end=Math.min(s.length,pos+word.length+80);
        const extra=relation==='지원 명시'?38:relation==='탑재·관측'?26:relation==='탑재 장비'?-10:0;
        const weight=w+boost+extra+(!body&&specificFlight(item.name)?20:0);
        record(item,label,(start?'…':'')+s.slice(start,end)+(end<s.length?'…':''),weight,word,relation,pos-start+(start?1:0));
      }
      // Longer variants take precedence at the same position (Ares I-X vs Ares I).
      for(const [item,alias,hint] of terms){
        const term=compact(alias).split(/[ -]+/).map(escape).join('[ -]+');
        if(!term)continue;
        const re=new RegExp('(?<![a-z0-9])'+term+'(?![a-z0-9]|-(?!(?:PROC|SPEC|PLAN|REQ|ICD|SCA|HDBK|DOC|RPT|TN|TM|TR|ATP|SYS)[_-])[a-z0-9])','ig');
        let n=0;
        for(const m of s.matchAll(re)){
          if(++n>40)break;
          if(/^[A-Z]{2,4}$/.test(alias)&&m[0]!==alias)continue;
          const tail=s.slice(m.index+m[0].length,m.index+m[0].length+28);
          const explicit=/^ (?:project|program(?:me)?|mission)\b/i.test(tail)||/^ ?(?:프로젝트|사업|임무|프로그램)/.test(tail);
          const code=/^-(?:[A-Z]+)[_-]/.test(tail);
          mention(item,m[0],m.index,explicit?16:0,hint||(code?'문서번호 접두어':''));
        }
      }
      // Extract named projects even when they are absent from both the catalog and the user's workspace.
      function named(raw,pos,type,match=raw){
        let name=raw.replace(/^(?:(?:The|This|Our|For|Under|NASA|ESA|KARI|A|An|In|Of|On|And|From|About|To|Through|During|Within|As|By|With|Using|Supporting|Design|Overview|Report|본|해당|이|위한|대한|연구|개발) +)+/gi,'').trim();
        if(!name||omit.test(name)||name.length>100||key(name).length<2||/^(?:Forward Plan|Upper Stage|First Stage|Second Stage|Space Systems|NASA Space|General|Office|Operations|Overview|International|National|Safety|Control|Status|Reference|Background|Phase [IVX]+)$/i.test(name))return;
        const isProgram=program(type), kind=isProgram?'프로그램':'프로젝트';
        // Avoid interpreting section headings, acronyms in diagrams and
        // publisher boilerplate as affiliations in OCR / extracted body text.
        if(body&&!specificFlight(name)&&!names.has(byAlias.get(key(name)))){
          if(!/\b(?:under|for|aboard|by|called|named|part of|supporting|from|of|the)\s+(?:the\s+)?$/i.test(s.slice(Math.max(0,pos-40),pos))
             &&!/^Project |^(?:Project|Mission|Program)(?: Name)?\s*[:=]/.test(match)&&!/[가-힣]/.test(name))return;
          if(name.split(' ').length>4||/^(?:STI|Information|Spaceflight|Space Flight|Institutional|Technology|Scientific Satellite|Overall|Research|Support|Exploration Systems|Management|NASA|Space Station|Plan|System|Vehicle|Flight Test|Orbiter)$/i.test(name))return;
        }
        const known=names.get(byAlias.get(key(name)));
        if(!known&&isProgram&&!program(name))name+=' '+type;
        const item=known||names.get(byAlias.get(key(name)))||{name,kind,targets:[]};
        mention(item,match,pos,15,body&&!known?'본문 언급':'');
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
        if(item)record(item,'과제번호 일치',term+' · '+sibling.title.slice(0,125),25,term,'공통 과제번호',0);
      }
    }
    if(hits.has('aresi')||hits.has('aresv')||hits.has('aresix')){
      if(!hits.get('ares')?.targets.length)hits.delete('ares');
    }
    const ranked=[],references=[];
    const hasFlight=[...hits.values()].some(h=>/^STS[ -]\d/i.test(h.name)&&h.evidence.some(e=>e.label==='제목'&&!secondary.has(e.relation)));
    const phase1=/\bphase (?:1|i)\b/i.test(doc.title)&&hits.has('internationalspacestation')&&hits.has('shuttlemir');
    const general=/^(?:(?:NASA|Agency|Federal|General|National)\b.*(?:handbook|guidelines?|procedures?|standards?|manual|guide)\b|(?:공통|기관 공통|범용).*(?:지침|표준|매뉴얼))/i.test(doc.title.trim())
      && ![...hits.values()].some(h=>h.evidence.some(e=>['제목','NTRS 과제명','대상 체계'].includes(e.label)&&!secondary.has(e.relation)));
    for(const [k,h] of hits){
      h.evidence.sort((a,b)=>b.weight-a.weight);
      const direct=h.evidence.filter(e=>!secondary.has(e.relation)), side=h.evidence.filter(e=>secondary.has(e.relation));
      const parent=(hasFlight&&['spaceshuttle','shuttlemir'].includes(k))||(phase1&&k==='internationalspacestation');
      // Repetition in a weaker source cannot overturn an explicit comparison
      // or a future application. Keep the alternatives available for review.
      const contextual=side.length&&(!direct.length||side[0].weight>=direct[0].weight);
      const best=(contextual?side:direct)[0];
      h.evidence=[best,...h.evidence.filter(e=>e!==best)];
      h.relation=parent?'상위 사업':best.relation||'명칭 일치';
      if(phase1&&k==='shuttlemir'&&!contextual)h.relation='ISS 1단계';
      h.score=best.weight+Math.min(15,((contextual?side:direct).length-1)*5);
      if(general&&h.relation!=='지원 명시'){
        if(best.label==='본문'||best.label==='NTRS 본문'||best.label==='과제번호 일치')continue;
        h.relation='비교·참조';
      }
      (secondary.has(h.relation)?references:ranked).push(h);
    }
    const order=(a,b)=>b.score-a.score;
    const reason=ranked.length?'':general?'공통 지침으로 보입니다. 개별 프로젝트와 연결할 근거가 부족합니다.':
      references.length?'관련 언급만 확인되어 소속 판정을 보류했습니다.':'프로젝트를 특정할 근거가 부족합니다.';
    return {registered,ranked:ranked.sort(order).slice(0,18),references:references.sort(order).slice(0,10),reason};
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
  return {idOf,nasaURL,ntrs,key,find,candidates,projectNames,relatedTerms};
})();
if(typeof module!=='undefined')module.exports=Discovery;
