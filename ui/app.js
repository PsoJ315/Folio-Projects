
'use strict';
const $=(s,dom=document)=>dom.querySelector(s), $$=(s,dom=document)=>[...dom.querySelectorAll(s)];
const E=s=>String(s??'').replace(/[<>"'&]/g,c=>({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
const {uid,byDate,versions,latest,missing,hasContent,safeURL}=Model;
const extras={
  picture:'<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m5 19 5-5 3 3 4-5 4 4"/>',
  badge:'<path d="M12 2 21 6v6q0 6-9 10-9-4-9-10V6z"/><path d="m8 14 4-7 4 7-4-2z"/>',
  orbit:'<circle cx="12" cy="12" r="7"/><ellipse cx="12" cy="12" rx="12" ry="4" transform="rotate(-35 12 12)"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  network:'<rect x="9" y="2" width="6" height="6" rx="1"/><rect x="2" y="16" width="6" height="6" rx="1"/><rect x="16" y="16" width="6" height="6" rx="1"/><path d="M12 8v4M5 16v-4h14v4"/>',
  route:'<circle cx="6" cy="5" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M9 5h7a3.5 3.5 0 1 1 0 7H8a3.5 3.5 0 1 0 0 7h7"/>',
  star4:'<path d="m12 2 2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7Z"/>'
};
const ic=(id,n=18)=>id?`<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[id]||extras[id]||''}</svg>`:'';
const btn=(a,label,i='',cl='',id='',tail='')=>`<button type="button" data-a="${a}" data-id="${E(id)}" class="${cl}" ${cl.includes('sq')?`aria-label="${E(label)}" title="${E(label)}"`:''}>${ic(i,cl.includes('tiny')?15:17)}${cl.includes('sq')?'':E(label)}${tail}</button>`;
const ext=(url,label,cl='')=>safeURL(url)?`<a target="_blank" rel="noopener noreferrer" href="${E(safeURL(url))}" class="${cl}">${E(label)} ${ic('arrow-up-right',15)}</a>`:'';
const date=x=>x?E(x.replaceAll('-','.')):'—', stageDate=s=>date(s.month?s.date.slice(0,7):s.date);
const today=()=>{const now=new Date();return new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const opts=(a,v)=>a.map(x=>{const [k,l]=Array.isArray(x)?x:[x,x];return `<option value="${E(k)}"${v===k?' selected':''}>${E(l)}</option>`}).join('');
const labelV=v=>v?.label||'판본 미기재',stages=()=>[...p.stages].sort(byDate);
const doc=id=>p.docs.find(d=>d.id===id),step=id=>p.stages.find(s=>s.id===id);
const modal=$('#modal'),main=$('main');
const views={home:'프로젝트 개요',docs:'문서 대장',timeline:'개발 연표',graph:'문서 관계',gaps:'원문 미확보',nasa:'NTRS 검색',finder:'프로젝트 역검색',collect:'프로젝트 문서 수집'};
const kinds=['요구사항','운용개념서','SE 관리계획','인터페이스','설계 문서','검토 기록','의사결정 기록','검증 계획','시험 보고서','분석 보고서','기술보고서','학회논문','발표 초록','연구 노트','기타'];
const templates={'요구사항':'요구사항 ID\n\n상위 요구사항과 근거\n\n요구사항 본문\n\n검증 방법 및 합격 기준\n','의사결정 기록':'결정할 문제\n\n검토한 대안\n\n결정과 근거\n\n영향받는 문서와 후속 조치\n','검토 기록':'검토 목적\n\n검토 대상과 적용 판본\n\n검토 결과\n\n미해결 사항 · 담당자 · 기한\n','연구 노트':'연구 질문\n\n관찰 및 근거\n\n해석과 한계\n\n후속 조사\n','인터페이스':'연결 대상\n\n교환 항목과 단위\n\n제약 조건\n\n검증 기준\n','검증 계획':'검증 대상 요구사항\n\n방법과 조건\n\n판정 기준\n\n결과 기록 방식\n'};
let data,p,view='home',stage='',filter='',q='',sort='base',focus='',dialogState={},timeout,activeRev='',remote=null,remoteKey=0,projectMenu=false;
function tip(t){clearTimeout(timeout);const el=$('#note');el.textContent=t;el.showPopover?.();el.classList.add('show');timeout=setTimeout(()=>{el.classList.remove('show');el.hidePopover?.()},3200)}
function fail(e){const m=$('#error',modal);if(modal.open&&m){m.textContent=e.message;m.hidden=false;m.scrollIntoView({block:'nearest'})}else tip(e.message)}
function prefs(){try{localStorage.setItem('folio-project-last',p.id)}catch{}}
let recordLimit=100;
function reset(){recordLimit=100;stage=filter=q='';sort='base'}
function go(to,id=''){if(to!=='finder'&&finder?.busy)resetFinder();reset();view=to;stage=id;projectMenu=false;document.body.classList.remove('openSide');render();window.scrollTo(0,0)}
function switchTo(id){resetFinder();p=data.projects.find(x=>x.id===id)||data.projects[0];focus='';remote=null;remoteKey++;prefs();go('home')}
let saving=false;
async function commit(edit,msg,after,backgroundProject=''){
  if(saving)throw Error('이전 변경을 저장하고 있습니다.');
  saving=true;
  try{
    const next=structuredClone(data);const x=next.projects.find(t=>t.id===p.id);
    edit(x,next);next.rev=await IO.save(next);data=next;Collect.invalidate();p=next.projects.find(t=>t.id===p.id)||next.projects[0];
    if(!step(stage))stage='';if(!doc(focus))focus='';
    if(backgroundProject){
      sidebar();
      if(p.id===backgroundProject&&['home','docs','gaps','collect'].includes(view))renderBody();
      return;
    }
    modal.close();render();after?.();tip(IO.volatile?'임시 상태입니다. JSON을 내려받으세요.':msg||'저장했습니다.');
  }finally{saving=false}
}
function show(title,body,submit='',handler=null,mode=''){
  dialogState={handler};modal.className=mode;
  modal.innerHTML=`<form><div class="modalhead"><h2>${E(title)}</h2>${btn('close','닫기','x','sq flat')}</div><div class="inner"><div id="error" role="alert" hidden></div>${body}</div>${submit?`<footer>${btn('close','취소')}<button class="primary" type="submit">${E(submit)}</button></footer>`:''}</form>`;
  if(!modal.open)modal.showModal();
  $('.inner',modal).scrollTop=0;const input=$('[autofocus]',modal);if(input)input.focus();
}
function field(label,key,value='',attr='',cl=''){
  return `<label class="${cl}"><span>${E(label)}</span><input name="${key}" value="${E(value)}" ${attr}></label>`;
}
const area=(label,key,v='',rows=3,ph='')=>`<label><span>${E(label)}</span><textarea name="${key}" rows="${rows}" placeholder="${E(ph)}" maxlength="1000000">${E(v)}</textarea></label>`;
const sel=(label,key,a,v)=>`<label><span>${E(label)}</span><select name="${key}">${opts(a,v)}</select></label>`;
const pair=(a,b)=>`<div class="pair">${a+b}</div>`;
const check=(label,key,checked=false,value='1')=>`<label class="tick"><input type="checkbox" name="${key}" value="${E(value)}"${checked?' checked':''}>${E(label)}</label>`;
const muted=t=>`<div class="muted">${E(t)}</div>`;
const empty=(title,ex,cta='')=>`<div class="empty">${ic('files',28)}<strong>${E(title)}</strong>${muted(ex)}${cta}</div>`;
const line=(t,u)=>`<div class="line"><span>${E(t)}</span><div>${u}</div></div>`;
const displayLink=(s,label='근거 보기')=>s?ext(s,label,'lnk'):'';
function mark(){return `<svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><path d="M3 7 19 1l10 5-16 6Z" fill="#759afa"/><path d="m3 9 10 5v16L3 24z" fill="#183fbd"/><path d="m15 14 14-6v8l-14 6Z" fill="#2657ed"/><path d="m15 24 8-3v5l-8 4Z" fill="#729dff"/></svg>`}
function sidebar(){
 const nav=(key,i,n)=>btn('nav',views[key],i,'nav'+(view===key?' on':''),key,n===undefined?'':`<small>${n}</small>`);
 const projectButton=(t,active)=>`<button type="button" data-a="${active?'switch':'project'}" data-id="${E(t.id)}" class="${active?'switch':'flat'}">${t.artwork?.patch?`<img class="switch-patch" src="${E(t.artwork.patch)}" alt="">`:ic(active?'orbit':'folder')}<span>${E(t.name)}</span>${active?ic('chevrons-up-down',15):t.id===p.id?ic('check',15):''}</button>`;
 $('#side').innerHTML=`<div class="brand">${mark()}Folio <b>Projects</b>${btn('menu','메뉴 닫기','x','mobile sq flat')}</div>
 <div class="switcher">${projectButton(p,true)}
 ${projectMenu?`<div class="floating">${data.projects.map(t=>projectButton(t,false)).join('')}${btn('newproject','새 프로젝트','plus','flat blue')}</div>`:''}</div>
 ${btn('newproject','새 프로젝트','plus','flat newproject')}
 <div class="navlabel">워크스페이스</div>
 ${nav('home','grid')}${nav('docs','files',p.docs.length)}${nav('timeline','route')}${nav('graph','network')}${nav('gaps','file-search',p.docs.filter(d=>d.versions.some(v=>!hasContent(v))).length)}
 <div class="navlabel">문헌 탐색</div>${nav('nasa','search')}${nav('finder','orbit')}${nav('collect','download')}
 <div class="foot">${btn('backup','가져오기 및 백업','database','nav')}${btn('help','사용 안내','circle-help','nav')}
 <div class="storage ${IO.volatile?'warn':''}"><i></i>${IO.volatile?'임시 모드 · 백업 필요':IO.local?'이 PC에 저장':'이 브라우저에 저장'}</div></div>`;
}
function bar(){
 $('#bar').innerHTML=`${btn('menu','메뉴','menu','mobile sq flat')}<div class="crumb">${ic('folder',17)}<span>${E(p.name)}</span>${ic('chevron-right',14)}<strong>${views[view]}</strong></div>
 <label class="searchbox">${ic('search',17)}<input id="search" type="search" aria-label="프로젝트 내 검색" placeholder="프로젝트 내 검색" value="${E(q)}"><kbd>Ctrl K</kbd></label>
 ${btn('newdoc','문서 추가','plus','primary')}`;
}
function globe(){
  let grid='';
  for(let t=-80;t<=80;t+=10){
    const r=t*Math.PI/180,rad=136*Math.cos(r);
    grid+=`<ellipse cy="${134*Math.sin(r)}" rx="${rad}" ry="${rad*.16}"/>`;
    if(t>0)grid+=`<ellipse rx="${136*Math.sin(r)}" ry="136"/>`;
  }
  return `<svg class="globe" aria-hidden="true" viewBox="0 0 500 210" fill="none">
  <defs><pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="#678ade" opacity=".4"/></pattern>
  <radialGradient id="planet" cx=".26" cy=".18" r=".84"><stop stop-color="#f7faff"/><stop offset=".62" stop-color="#cbddff"/><stop offset="1" stop-color="#6d9df9"/></radialGradient></defs>
  <rect width="500" height="210" fill="url(#dots)"/>
  <g transform="translate(309 162) rotate(-26)" stroke="#2d62ce"><circle r="136" fill="url(#planet)" stroke-width="1"/>
   <g opacity=".48" stroke-width=".58">${grid}<path d="M0-156V152M-136 0h272"/></g>
   <ellipse rx="262" ry="62" stroke-width="1.25" transform="rotate(3)"/>
   <ellipse rx="214" ry="97" stroke-dasharray="4 5" transform="rotate(-12)" opacity=".65"/>
   <g transform="translate(-155 -58)"><circle r="11" stroke-opacity=".35"/><circle r="5" fill="#194fda" stroke="white" stroke-width="1.5"/></g>
   <circle cx="119" cy="-47" r="4" fill="#1645ad" stroke="white"/></g>
   <g stroke="#547ac0" opacity=".7"><path d="M138 42h12m-6-6v12M78 124h10m-5-5v10M423 44h10m-5-5v10"/></g></svg>`;
}
function hero(){
 const stats=[['files','문서',p.docs.length,'docs'],['route','개발 단계',p.stages.length,'timeline'],['network','문서 관계',p.edges.length,'graph']];
 return `<section class="hero${p.artwork?.photo?' has-photo':''}${p.artwork?.patch?' has-patch':''}">${Artwork.visual(p.artwork)}
 ${p.artwork?.photo||p.artwork?.patch?btn('artwork','프로젝트 이미지 편집','picture','art-edit sq tiny'):btn('artwork','이미지 추가','picture','art-edit tiny')}
 <div class="herotxt"><div class="eyebrow">${E([p.org,p.program].filter(Boolean).join('  /  ')||'PROJECT')}${p.sample?'<small>예제</small>':''}</div>
 <div class="heroTitle"><h1>${E(p.name)}</h1>${btn('editproject','프로젝트 편집','pencil','sq flat tiny')}</div>
 <p>${E(p.summary||'프로젝트 설명을 추가하고 개발 과정을 기록하세요.')}</p>
 <div class="metrics">${stats.map(([i,t,n,k])=>btn('nav',t,i,'flat',k,`<b>${n}</b>`)).join('')}</div></div></section>`;
}
function stepsPanel(){
 const list=stages();
 return `<section class="rail"><div class="sectiontitle"><h2>개발 단계</h2>${stage?btn('all','전체 보기','x','flat tiny blue'):''}<div class="spacer"></div>${btn('newstage','단계 추가','plus','flat tiny')}${btn('nav','연표 보기','arrow-right','sq flat tiny','timeline')}</div>
 ${list.length?`<div class="track">${list.map(s=>`<button data-a="stage" data-id="${s.id}" class="station ${s.id===stage?'active':''} ${s.state==='완료'?'done':''}" title="${E(s.title)}"><time>${stageDate(s)}</time><span class="stationline"><i></i></span><strong>${E(s.code)}</strong><small>${E(s.target||s.title)}</small></button>`).join('')}</div>`:`<p class="muted">일정에 첫 검토나 시험을 추가하세요.</p>`}</section>`;
}


function status(v){
 const [style,text]=v.file?['teal','PDF 보관']:v.body?['teal','직접 작성']:v.url?['blue','원문 연결']:v.source||v.basis?['amber','서지 확인']:['gray','탐색 중'];
 return `<span class="status ${style}"><i></i>${text}</span>`;
}
function fileicon(d,n=19){
 const cl=d.kind.includes('요구')?'violet':d.kind.includes('보고')?'green':d.kind.includes('기록')?'orange':'';
 return `<span class="fileico ${cl}">${ic(d.kind.includes('요구')?'book-marked':d.kind.includes('기록')?'notebook-pen':'file-text',n)}</span>`;
}
function docline(d){return `${fileicon(d)}<span class="fname"><b>${E(d.title)}</b><small>${E(d.code||'번호 미지정')} <em>·</em> ${E(d.kind)}</small></span>`}
function hd(label,desc,actions=''){return `<div class="hd"><div><h1>${E(label)}</h1>${muted(desc)}</div><div class="actions">${actions}</div></div>`}
function registry(){
 let rows=p.docs.filter(d=>(view!=='gaps'||d.versions.some(v=>!hasContent(v)))&&(!stage||d.events.some(t=>t.id===stage))&&(!filter||d.kind===filter)&&(!q||Model.search(d,q)));
 if(sort==='date')rows.sort((a,b)=>(latest(b).date||'').localeCompare(latest(a).date||''));
 if(sort==='name')rows.sort((a,b)=>a.title.localeCompare(b.title,'ko'));
 const s=step(stage);
 return `<section class="records">
 <div class="sectiontitle"><h2>${q?'검색 결과':view==='gaps'?'미확보 문서':s?E(s.code)+' 관련 문서':'전체 문서'} <span class="count">${rows.length}</span></h2>${view==='gaps'?'':btn('collect','관련 문서 수집','download','tiny flat blue')}<div class="spacer"></div>
 <div class="filters"><select aria-label="개발 단계 필터" id="stage">${opts([['','전체 단계'],...stages().map(s=>[s.id,s.code+' · '+(s.target||s.title)])],stage)}</select>
 <select aria-label="유형 필터" id="kind">${opts([['','전체 유형'],...[...new Set(p.docs.map(d=>d.kind))]],filter)}</select>
 <select aria-label="정렬" id="sort">${opts([['base','기본 순서'],['date','최신 발행순'],['name','제목순']],sort)}</select></div></div>
 ${s?`<div class="context"><div><b>${E(s.title)} · ${stageDate(s)}</b>${muted('발행일 기준 후보는 적용이 확인된 판본과 구분됩니다.')}</div>${btn('editstage','단계 편집','pencil','tiny',stage)}</div>`:''}
 ${rows.length?`<div class="table"><div class="row th"><span>문서명 / 식별번호</span><span>${view==='gaps'?'미확보 판본':'개발 단계'}</span><span>${s?'당시 판본':'최신 판본'}</span><span>발행일</span><span>${s?'단계 연결':'자료 상태'}</span><span></span></div>${rows.slice(0,recordLimit).map(d=>{
  const at=s?Model.at(d,s):null;const missed=versions(d).filter(v=>!hasContent(v));const v=at?at.v:view==='gaps'?missed[0]:latest(d);
  const es=stages().filter(t=>d.events.some(e=>e.id===t.id));
  return `<button class="row" data-a="detail" data-id="${d.id}"><span class="filecell">${docline(d)}</span>
  <span>${view==='gaps'?`${missed.length}개`:es.slice(0,2).map(t=>`<span class="tag" title="${E(t.title)}">${E(t.code)}</span>`).join('')+(es.length>2?`<small>+${es.length-2}</small>`:'')||'—'}</span>
  <span>${E(v?.label||'—')}</span><time>${date(v?.date)}</time><span>${at?`<span class="hint">${E(at.mode)}</span>`:status(v)}</span>${ic('chevron-right',16)}</button>`;
 }).join('')}</div>${rows.length>recordLimit?`<div class="actions">${btn('more-docs','문서 더 보기  ·  '+recordLimit+' / '+rows.length,'chevron-right')}</div>`:''}`:empty('표시할 문서가 없습니다.',p.docs.length?'검색어나 선택한 필터를 확인하세요.':'문서를 작성하거나, URL과 PDF를 등록할 수 있습니다.',p.docs.length?btn('clear','필터 초기화','rotate-cw'):btn('newdoc','첫 문서 추가','plus','primary'))}</section>`;
}
function timeline(){
 return hd('개발 연표','단계별 사건과 관련 문서를 시간순으로 검토합니다.',btn('newstage','단계 추가','plus'))+
 (p.stages.length?`<div class="timeline">${stages().map(s=>{
   const docs=p.docs.filter(d=>d.events.some(t=>t.id===s.id));
   return `<section class="event"><div class="when"><time>${stageDate(s)}</time><small>${E(s.state)}</small></div><div class="eventbox">
   <div class="sectiontitle"><span class="tag">${E(s.code)}</span><h2>${E(s.title)}</h2><div class="spacer"></div>${btn('editstage','단계 편집','pencil','sq flat',s.id)}</div>
   <b class="blue">${E(s.target)}</b><p class="body">${E(s.note)}</p>
   <div class="actions">${displayLink(s.source)}${btn('addlink','문서 연결','link-2','tiny',s.id)}${btn('showstage','관련 문서 '+docs.length+'건','files','tiny',s.id)}</div>
   ${docs.map(d=>{const x=Model.at(d,s);return `<button class="flat related" data-a="detail" data-id="${d.id}" data-step="${s.id}">${ic('file-text',16)}<span>${E(d.code||d.title)}</span><small>${E(x.v?.label||'')} · ${E(x.mode)}</small>${ic('chevron-right',14)}</button>`}).join('')}
   </div></section>`;
 }).join('')}</div>`:empty('개발 단계가 없습니다.','기획, 검토, 시험, 회고 등 필요한 단계를 직접 등록하세요.'));
}
function graph(){
 if(!p.docs.length)return hd('문서 관계','')+empty('먼저 문서를 추가하세요.','두 문서를 선택해서 관계를 만들 수 있습니다.');
 const d=doc(focus)||p.docs.find(x=>p.edges.some(r=>r.to===x.id))||p.docs[0];focus=d.id;
 const col=direction=>`<div class="branch"><h3>${direction?'들어오는 관계':'나가는 관계'}</h3>${p.edges.filter(r=>(direction?r.to:r.from)===d.id).map(r=>{
  const other=doc(direction?r.from:r.to);
  return `<div class="node"><button class="flat filecell" data-a="focus" data-id="${other.id}">${docline(other)}</button><div class="flow">${ic('arrow-right',15)}${E(r.type)}<div class="spacer"></div>${btn('edge','근거 및 편집','pencil','sq flat tiny',r.id)}</div>${muted(r.note)}${displayLink(r.source)}</div>`;
 }).join('')||muted('연결된 문서 없음')}</div>`;
 return hd('문서 관계','화살표는 출발 문서에서 도착 문서로 향합니다. 양쪽 문서를 누르면 중심이 바뀝니다.',btn('edge','관계 추가','plus','', ''))+
 `<div class="graphsel">${sel('중심 문서','focus',p.docs.map(d=>[d.id,[d.code,d.title].filter(Boolean).join(' · ')]),focus)}</div>
 <section class="network">${col(true)}<div class="pivot"><div class="node"><small>중심 문서</small><h2>${E(d.code||d.kind)}</h2><p>${E(d.title)}</p>${btn('detail','문서 열기','file-text','tiny',d.id)}</div></div>${col(false)}</section>
 <div class="sectiontitle"><h2>모든 관계 <span class="count">${p.edges.length}</span></h2></div>
 <div class="edgeList">${p.edges.map(r=>`<button data-a="edge" data-id="${r.id}" class="flat"><span>${E(doc(r.from).code||doc(r.from).title)}</span><b>${E(r.type)} ${ic('arrow-right',14)}</b><span>${E(doc(r.to).code||doc(r.to).title)}</span>${ic('pencil',14)}</button>`).join('')}</div>`;
}
function renderBody(){
 main.innerHTML=(IO.volatile?'<div class="context">임시 모드입니다. 창을 닫기 전에 JSON을 백업하세요.</div>':'')+
 (view==='home'?(q?'':hero()+stepsPanel())+registry():view==='docs'?hd('문서 대장','문서와 판본을 검색하고 각 개발 단계와 연결합니다.',btn('md','프로젝트 보고서','book-open')+btn('csv','CSV','download'))+registry():view==='gaps'?hd('원문 미확보','원문 링크, 본문, PDF가 없는 판본이 하나라도 있는 문서입니다. 문서를 열어 해당 판본을 보완하세요.')+registry():view==='timeline'?timeline():view==='graph'?graph():view==='finder'?finderView():view==='collect'?Collect.screen():nasaView());
}
function render(){sidebar();bar();renderBody();document.title=p.name+' · Folio Projects'}
function projectForm(edit){
 const x=edit?p:Model.blank('');
 show(edit?'프로젝트 편집':'새 프로젝트',field('프로젝트명 *','name',x.name,'required autofocus placeholder="예: 달 표면 탐사 임무" maxlength="100"')+
 pair(field('소속 기관','org',x.org),field('상위 프로그램','program',x.program))+area('목적 및 범위','summary',x.summary,3)+
 `<details class="project-visuals"><summary>대표 사진 및 미션 패치</summary>${Artwork.panel()}</details>`+
 (edit?(data.projects.length>1?btn('deleteproject','프로젝트 삭제','trash-2','flat danger tiny'):''):check('기본 검토 단계 포함  ·  SRR, SDR, PDR, CDR, TRR, FRR','defaults',true)),edit?'저장':'프로젝트 만들기',async f=>{
  const val={name:f.name,program:f.program,org:f.org,summary:f.summary};
  applyArt(val);
  await commit((t,next)=>{
   if(edit){delete t.artwork;Object.assign(t,val)}
   else{
    if(f.defaults)x.stages=['SRR','SDR','PDR','CDR','TRR','FRR'].map((code,i)=>({id:uid(),code,title:['시스템 요구사항 검토','시스템 정의 검토','예비설계 검토','상세설계 검토','시험 준비 검토','비행 준비 검토'][i],date:'',target:f.name,state:'계획',note:'',source:''}));
    next.projects.push({...x,...val});
   }
  },edit?'프로젝트를 수정했습니다.':'새 프로젝트를 만들었습니다.',()=>switchTo(x.id));
 });
 const applyArt=Artwork.bind(x);
}
function stageForm(id){
 const x=step(id)||{id:uid(),title:'',code:'',state:'계획',target:p.name,date:'',note:'',source:''};
 show(id?'개발 단계 편집':'개발 단계 추가',pair(field('약어 *','code',x.code,'required maxlength="25" autofocus placeholder="PDR"'),field('단계명 *','title',x.title,'required placeholder="예비설계 검토"'))+
 pair(field('대상 체계','target',x.target),sel('상태','state',['계획','진행 중','완료','보류','취소'],x.state))+
 pair(field('일자','date',x.date,'type="date"'),check('월 단위로 기록','month',x.month))+area('결정, 근거 및 후속 조치','note',x.note,4)+field('출처 URL','source',x.source,'type="url"')+(id?btn('deletestage','단계 삭제','trash-2','flat danger tiny',id):''),'저장',async f=>{
  let date=f.date;if(f.month&&date)date=new Date(Date.UTC(+date.slice(0,4),+date.slice(5,7),0)).toISOString().slice(0,10);
  const y={...x,...f,month:!!(f.month&&date),date};
  await commit(t=>{if(id)t.stages[t.stages.findIndex(z=>z.id===id)]=y;else t.stages.push(y)},'개발 단계를 저장했습니다.');
 });
}
function edgeForm(id,from){
 if(p.docs.length<2)return tip('프로젝트에 문서가 2건 이상 필요합니다.');
 const src=from||focus||p.docs[0].id;
 const r=p.edges.find(e=>e.id===id)||{id:uid(),from:src,to:p.docs.find(d=>d.id!==src).id,type:'참조',note:'',source:''};
 const ds=p.docs.map(d=>[d.id,[d.code,d.title].filter(Boolean).join(' · ')]);
 show('문서 관계',sel('출발 문서','from',ds,r.from)+sel('관계 →','type',['참조','요구사항 할당','근거 제공','구현','검증','대체','관련'],r.type)+sel('도착 문서','to',ds,r.to)+area('근거 및 페이지','note',r.note)+field('출처 URL','source',r.source,'type="url"')+(id?btn('deledge','관계 삭제','trash-2','flat danger tiny',id):''),'저장',f=>commit(t=>{
  if(t.edges.some(z=>z.id!==id&&z.from===f.from&&z.to===f.to&&f.type===z.type))throw Error('같은 관계가 이미 있습니다.');
  if(id)Object.assign(t.edges.find(z=>z.id===id),f);else t.edges.push({...r,...f});
 },'문서 관계를 저장했습니다.',()=>{focus=f.from;if(view==='graph')renderBody()}));
}


function linkFields(d,id){
 const t=d.events.find(z=>z.id===id)||{role:'관련 자료',version:'',proof:''};
 return sel('단계에서의 역할','role',['관련 자료','계획','검토 대상','산출물','사후 분석','적용 확인'],t.role)+
 sel('특정 판본 지정','version',[['','미지정 · 날짜 기준으로 후보만 표시'],...versions(d).map(v=>[v.id,labelV(v)+' · '+date(v.date)])],t.version)+area('판본과 역할의 근거 · 적용 확인 시 필수','proof',t.proof,3,'회의록, 승인 기록, 문서번호, 쪽수 등');
}
function linkForm(did,sid){
 if(!p.docs.length||!p.stages.length)return tip('문서와 개발 단계를 먼저 추가하세요.');
 const d=doc(did)||p.docs[0],s=step(sid)||stages()[0];
 show('단계와 문서 연결',sel('개발 단계','linkedS',stages().map(x=>[x.id,x.code+' · '+x.title+' / '+x.target]),s.id)+sel('문서','linkedD',p.docs.map(x=>[x.id,x.title]),d.id)+
 `<div id="linkFields">${linkFields(d,s.id)}</div>`+btn('unlink','선택한 연결 해제','link-2-off','flat danger tiny'),'연결 저장',f=>commit(x=>{
  const doc=x.docs.find(z=>z.id===f.linkedD);
  doc.events=doc.events.filter(t=>t.id!==f.linkedS);
  doc.events.push({id:f.linkedS,role:f.role,version:f.version,proof:f.proof});
 },'개발 단계와 연결했습니다.',()=>detail(f.linkedD)));
}
function detail(id,vid,stepId){
 const d=doc(id);if(!d)return;
 const s=step(stepId||stage);const candidate=s&&d.events.some(x=>x.id===s.id)?Model.at(d,s):null;
 const v=d.versions.find(x=>x.id===vid)||candidate?.v||(view==='gaps'&&versions(d).find(v=>!hasContent(v)))||latest(d);
 activeRev=v.id;
 const links=stages().filter(s=>d.events.some(t=>t.id===s.id));
 const edges=p.edges.filter(r=>r.from===id||r.to===id);
 show('문서 상세',`<div class="kicker">${E(d.code||d.kind)} ${status(v)}</div>
 <h2 class="docname">${E(d.title)}</h2>
 ${muted([d.kind,d.scope,d.author].filter(Boolean).join('  ·  '))}
 <div class="actions">${ext(v.url,d.ntrs&&v.url.includes('ntrs.nasa.gov')?'NTRS 원문 열기':'원문 열기','primary')}${v.file?btn('pdf','PDF 열기','file-text','primary',v.file):''}${btn('editdoc','문서 편집','pencil','',id)}${btn('newrev','새 판본','plus','',id)}${btn('find-doc','프로젝트 찾기','orbit','',id)}</div>
 ${d.projectIndex?`<div class="lookup-box saved"><b>${E(p.name)} · ${E(d.projectIndex.role)}</b> ${muted(d.projectIndex.proof)} ${displayLink(d.projectIndex.source,'색인 근거 열기')} <small>${date(d.projectIndex.date)}</small></div>`:''}
 ${d.bibliography?`<details><summary>NTRS 서지정보</summary><p class="body">${E(d.bibliography)}</p></details>`:''}
 ${d.abstract?`<details><summary>초록</summary><p class="body">${E(d.abstract)}</p></details>`:''}
 ${d.excerpt?`<details><summary>입력 발췌</summary><p class="body">${E(d.excerpt)}</p></details>`:''}
 ${candidate?`<div class="context"><div><b>${E(s.code)} · ${E(candidate.mode)}</b>${muted(candidate.v?labelV(candidate.v)+' · '+date(candidate.v.date)+(candidate.v!==v?' (아래에 다른 판본 표시 중)':''):'열람 중인 자료는 당시의 적용판으로 확인되지 않았습니다.')}</div></div>`:''}
 <h3>개정 이력 <small>${d.versions.length}</small></h3>
 <div class="versions">${versions(d).map(r=>`<button type="button" data-a="rev" data-id="${id}" data-v="${r.id}" data-step="${s?.id||''}" class="${r===v?'chosen':''}"><b>${E(labelV(r))}</b><time>${date(r.date)}</time>${status(r)}</button>`).join('')}</div>
 <div class="sectiontitle"><h3>${E(labelV(v))}</h3><div class="spacer"></div>${btn('editrev','판본 편집','pencil','tiny flat',id)}</div>
 ${v.body?`<div class="body written">${E(v.body)}</div>`:''}${v.filename?muted('첨부 · '+v.filename):''}
 <div class="body">${E(v.basis||(!hasContent(v)?'원문 미확보 · 판본 편집에서 링크나 파일을 추가하세요.':''))}</div>${displayLink(v.source,'확인 근거 열기')}
 <div class="sectiontitle"><h3>개발 단계</h3><div class="spacer"></div>${btn('linkdoc','단계 연결','plus','flat tiny',id)}</div>
 ${links.map(s=>{const t=d.events.find(e=>e.id===s.id),r=Model.at(d,s);return `<button type="button" data-a="linkdoc" data-id="${id}" data-step="${s.id}" class="linked"><b>${E(s.code)} · ${E(s.target)} <em>${stageDate(s)}</em></b>${muted([t.role,r.v?labelV(r.v):'',!t.version?r.mode:''].filter(Boolean).join(' / '))}${t.proof?`<span>${E(t.proof)}</span>`:''}</button>`}).join('')||muted('연결된 단계가 없습니다.')}
 <div class="sectiontitle"><h3>문서 관계</h3><div class="spacer"></div>${btn('addedge','관계 추가','plus','flat tiny',id)}</div>
 ${edges.map(r=>{const other=doc(r.from===id?r.to:r.from);return `<div class="rel"><button type="button" class="flat related" data-a="detail" data-id="${other.id}"><b>${r.from===id?'→':'←'} ${E(r.type)}</b><span>${E(other.code||other.title)}</span></button>${btn('edge','관계 편집','pencil','sq flat tiny',r.id)}</div>`}).join('')||muted('연결된 문서가 없습니다.')}
 <div class="sectiontitle"><h3>연구 노트</h3><div class="spacer"></div>${btn('editnote','노트 편집','pencil','tiny flat',id)}</div>
 <div class="body">${E(d.note||'기록한 메모가 없습니다.')}</div>
 <div class="actions">${btn('graphdoc','관계 보기','network','tiny',id)}${btn('deldoc','문서 삭제','trash-2','flat tiny danger',id)}</div>`,'',null,'drawer');
}
const vFields=v=>pair(field('판본','label',v.label,'placeholder="예: Rev. A" maxlength="80"'),field('발행일','date',v.date,'type="date"'))+
 field('원문 URL · Google Docs, NTRS 등','url',v.url,'type="url" placeholder="https://"')+
 `<label><span>PDF 사본 첨부 · 100 MB 이내</span><input type="file" name="pdf" accept="application/pdf,.pdf"></label>`+
 (v.file?check('기존 사본 연결 해제 · '+v.filename,'detach'):'')+
 `<label><span>본문 직접 작성</span><textarea name="body" rows="${v.body?8:4}" maxlength="1000000" placeholder="비워 두면 원문 링크 또는 서지정보로 등록됩니다.">${E(v.body)}</textarea></label>`+
 field('확인 근거 URL','source',v.source,'type="url" placeholder="서지정보를 발견한 주소"')+area('판본 근거 · 변경 사유','basis',v.basis,2,'근거 문서와 페이지, 변경 범위를 남기세요.');
async function setV(v,f){
 if(f.pdf?.size){v.file=await IO.upload(f.pdf);v.filename=f.pdf.name}
 else if(f.detach)v.file=v.filename='';
 for(const k of ['label','date','url','source','basis','body'])v[k]=f[k];
}
function docForm(id,pre){
 const d=doc(id)||pre||Model.record('','','연구 노트');const v=latest(d);
 const selected=pre?.events?.map(t=>t.id)||[];
 show(id?'문서 편집':'문서 추가',(!id?`<div class="actions tools">${btn('nasa','NTRS에서 찾기','search','tiny')}${btn('template','유형별 본문 틀','notebook-pen','tiny')}</div>`:'')+
 field('문서 제목 *','title',d.title,'required autofocus maxlength="500" placeholder="예: 시스템 정의 검토 회의록"')+
 pair(field('문서번호','code',d.code,'placeholder="예: SYS-001"'),sel('문서 유형','kind',[...new Set([...kinds,d.kind])],d.kind))+
 pair(field('대상 체계','scope',d.scope||(!id?step(stage)?.target||'':'')),field('작성자 / 기관','author',d.author))+
 (p.stages.length?`<fieldset><legend>개발 단계 · 여러 단계 선택 가능</legend>${stages().map(s=>check(s.code+' · '+(s.target||s.title),'event',d.events.some(t=>t.id===s.id)||selected.includes(s.id)||(!id&&stage===s.id),s.id)).join('')}</fieldset>`:muted('나중에 개발 단계를 추가하고 연결할 수 있습니다.'))+
 (id?muted('기존 판본과 원문은 문서 상세의 ‘판본 편집’에서 관리합니다.'):vFields(v))+area('연구 노트','note',d.note,3),id?'저장':'문서 등록',async(f,fd)=>{
   const next=structuredClone(d);
   for(const k of ['title','code','scope','kind','author','note'])next[k]=f[k];
   next.events=fd.getAll('event').map(s=>d.events.find(t=>t.id===s)||{id:s,version:'',role:'관련 자료',proof:''});
   if(id&&d.events.some(t=>t.version&&!next.events.some(r=>r.id===t.id))&&!confirm('특정 판본과 연결된 개발 단계도 해제할까요?'))return;
   if(!id)await setV(next.versions[0],f);
   const other=Model.dup(p,next);
   if(other)throw Error('동일한 식별번호 또는 링크가 있습니다. ‘'+other.title+'’에서 새 판본을 추가하세요.');
   await commit(x=>{if(id)x.docs[x.docs.findIndex(t=>t.id===id)]=next;else x.docs.unshift(next)},'문서를 저장했습니다.',()=>detail(next.id));
 },'wide');
}
function revForm(id,edit){
 const d=doc(id),old=d.versions.find(v=>v.id===activeRev)||latest(d);
 const v=edit?structuredClone(old):{id:uid(),label:'',date:today(),url:'',body:old.body,source:'',basis:'',file:'',filename:''};
 show(edit?'판본 편집':'새 판본 추가',muted(d.title)+(edit?'':muted('본문만 선택한 판본에서 복사했습니다. 날짜가 없는 판본은 시간 비교에서 제외됩니다.'))+vFields(v)+
 (edit&&d.versions.length>1?btn('delrev','이 판본 삭제','trash-2','flat danger tiny',id):''),'판본 저장',async f=>{
  if((!edit||d.versions.length>1)&&!f.label)throw Error('판본 이름을 입력하세요.');
  if(d.versions.some(r=>r.id!==v.id&&Model.norm(r.label)===Model.norm(f.label)))throw Error('이미 등록된 판본입니다.');
  await setV(v,f);await commit(x=>{
    const vs=x.docs.find(r=>r.id===id).versions;
    if(edit)vs[vs.findIndex(r=>r.id===v.id)]=v;else vs.push(v);
  },'판본을 저장했습니다.',()=>detail(id,v.id));
 });
}


function nasaView(){
 const z=remote||{},r=z.result;
 const alternatives=Discovery.relatedTerms(z.q||p.name);
 return hd('NTRS 검색','NASA 공개 자료에서 검색하고 이 프로젝트에 연결합니다.')+
 `<form id="nasaForm" class="nasa"><div class="query"><select aria-label="검색 범위" name="field">${opts([['q','통합 검색'],['title','제목'],['reportNumber','보고서 번호']],z.field)}</select><input type="search" name="q" required value="${E(z.q||p.name)}" aria-label="NTRS 검색어" placeholder="검색어, NTRS ID 또는 주소"><button type="submit" class="primary">${ic('search')}검색</button></div>
 ${IO.local?`<div class="range">${field('시작 연도','start',z.start,'type="number" min="1800" max="2200"')}${field('종료 연도','end',z.end,'type="number" min="1800" max="2200"')}${check('파일 제공 기록만','pdf',z.pdf)}</div>`:''}
 ${alternatives.length?`<div class="search-aliases"><span>다른 명칭·장비로 검색</span>${alternatives.map(term=>btn('query-alias',term,'','tiny',term)).join('')}</div>`:''}
 <div class="actions">${btn('offline','Ares 예제 색인 검색 · 14건','database','tiny')}${btn('lead','조사할 문서 기록','file-plus-2','tiny')}</div>
 ${muted('예제 색인은 오프라인으로 검색합니다.  ·  자료 제공 NASA STI Compliance and Distribution Services')}</form>
 ${!IO.local?`<div class="context"><div><b>단일 파일에서는 NASA 검색 페이지를 엽니다.</b>${muted('실시간 검색 결과를 바로 등록하려면 실행판을 이용하세요. 예제 색인의 자료는 여기서도 등록할 수 있습니다.')}</div>${btn('newdoc','직접 등록','plus')}</div>`:''}
 ${z.loading?empty('NASA에서 검색 중입니다.','검색 결과를 가져오고 있습니다.'):z.error?empty('검색하지 못했습니다.',z.error,ext('https://ntrs.nasa.gov/search?'+new URLSearchParams({[z.field]:z.q}),'NASA에서 직접 검색')):!r?'':`<div class="sectiontitle"><h2>${z.offline?'Ares 예제 색인 · 오프라인':'검색 결과'} <span class="count">${r.total.toLocaleString('ko')}</span></h2>
 <div class="spacer"></div>${z.from?btn('prev','이전','chevron-left','tiny'):''} ${r.items.length?muted((z.from+1)+' – '+(z.from+r.items.length)):''}${!z.offline&&z.from+12<Math.min(r.total,10000)?btn('next','다음','chevron-right','tiny'):''}</div>
 ${r.items.map((t,i)=>{
   const url='https://ntrs.nasa.gov/citations/'+t.id;
   const d=p.docs.find(h=>h.ntrs===t.id||h.versions.some(v=>v.url===url||v.source===url&&h.code===t.code));
   const source=citationDoc(t);
   const {ranked,references,reason}=Discovery.candidates(source,[p]);
   const match=ranked[0];
   const related=references.slice(0,2).map(h=>h.name+' ('+h.relation+')');
   const summary=[match?'후보 · '+match.name+' ('+match.relation+')':reason,...related].join('   /   ');
   return `<article class="result"><div class="actions"><span class="tag">${t.pdf?'PDF':'서지정보'}</span>${muted('NTRS '+t.id+' · '+date(t.date))}<div class="spacer"></div>${btn('find-result','프로젝트 찾기','orbit','tiny',i)}${d?btn('detail','등록됨','check','tiny',d.id):btn('capture','등록','plus','tiny',i)}</div>${ext(url,t.title)}${muted(t.author)}<div class="result-scope">${E(source.kind)} · ${E(summary)}</div>${t.abstract?`<details><summary>초록</summary><p>${E(t.abstract)}</p></details>`:''}</article>`;
 }).join('')||empty('검색 결과가 없습니다.','따옴표를 제거하거나 다른 명칭을 입력해 보세요.')}`}`;
}
async function nasaSearch(input,from=0){
 if(!IO.local){window.open('https://ntrs.nasa.gov/search?'+new URLSearchParams({[input.field]:input.q}),'_blank','noopener,noreferrer');return}
 if(input.start&&input.end&&input.start>input.end)throw Error('연도 범위를 확인하세요.');
 const k=++remoteKey;const {q,field,start,end,pdf}=input;
 remote={q,field,start,end,pdf,from,loading:true};renderBody();
 try{const r=await IO.post('search',remote);if(remoteKey===k)remote.result=r}
 catch(e){if(remoteKey===k)remote.error=e.message}
 if(remoteKey===k){remote.loading=false;if(view==='nasa')renderBody()}
}
function capture(i){
 const x=remote.result.items[i],url='https://ntrs.nasa.gov/citations/'+x.id;
 const d=citationDoc(x);

 const lead=p.docs.find(h=>h.code==='NTRS '+x.id&&!h.ntrs&&h.versions.length===1&&!hasContent(h.versions[0]));
 if(lead&&confirm('조사 중인 동일 문서가 있습니다. 기존 메모와 단계 연결을 유지하고 서지정보를 보완할까요?')){
  return commit(t=>{
    const old=t.docs.find(z=>z.id===lead.id);
    const v=old.versions[0];
    old.title=x.title;old.ntrs=x.id;old.author=x.author||old.author;old.abstract=d.abstract;old.funding=d.funding;old.projectNames=d.projectNames;
    if(d.bibliography)old.bibliography=d.bibliography;
    v.date=v.date||x.date;v.url=d.versions[0].url;v.source=url;
    v.basis=[v.basis,d.versions[0].basis].filter(Boolean).join('\n');
  },'서지정보를 보완했습니다.',()=>detail(lead.id));
 }
 docForm('',d);
}

function projectReport(){
 const clean=s=>String(s||'').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('[','\\[').replaceAll(']','\\]');
 const parts=['# '+clean(p.name),[p.org,p.program,today()].map(clean).filter(Boolean).join(' · '),clean(p.summary),'문서 '+p.docs.length+'건 · 개발 단계 '+p.stages.length+'건 · 문서 관계 '+p.edges.length+'건'];
 const name=d=>[d.code,d.title].filter(Boolean).map(clean).join(' · ');
 if(p.sample)parts.push('공개 자료로 구성한 예제입니다. 단계와의 연관성만으로 공식 검토나 적용 사실을 확정할 수 없습니다.');
 parts.push('## 개발 연표','날짜를 기준으로 추린 판본 후보와 근거가 기록된 적용판을 구분했습니다.');
 for(const s of stages()){
   parts.push('### '+[stageDate(s),s.code,s.title,s.target,s.state].filter(Boolean).map(clean).join(' · '),clean(s.note));
   if(s.source)parts.push('근거  '+safeURL(s.source));
   const list=[];
   for(const d of p.docs.filter(d=>d.events.some(t=>t.id===s.id))){
    const x=d.events.find(t=>t.id===s.id),a=Model.at(d,s);
    list.push('- '+[name(d),clean(x.role),a.v?clean(labelV(a.v)):'',x.version?'':a.mode,clean(x.proof)].filter(Boolean).join(' / '));
   }
   parts.push(list.join('\n'));
 }
 parts.push('## 문서 관계');
 for(const r of p.edges)parts.push('- '+[name(doc(r.from))+' → '+clean(r.type)+' → '+name(doc(r.to)),clean(r.note),safeURL(r.source)].filter(Boolean).join(' · '));
 parts.push('## 미확보 판본');
 for(const d of p.docs){
  const gaps=versions(d).filter(v=>!hasContent(v));
  if(gaps.length)parts.push('- '+name(d)+' / '+gaps.map(v=>clean(labelV(v))).join(', '));
 }
 parts.push('## 문서 및 연구 노트');
 for(const d of p.docs){
  parts.push('### '+name(d),[d.kind,d.scope,d.author].filter(Boolean).map(clean).join(' · '),clean(d.note));
  if(d.projectIndex)parts.push(['프로젝트 색인',clean(d.projectIndex.role),clean(d.projectIndex.proof),safeURL(d.projectIndex.source),d.projectIndex.date].filter(Boolean).join(' · '));
  for(const v of versions(d)){
   parts.push('#### '+clean(labelV(v))+' · '+date(v.date),clean(v.body));
   if(v.url)parts.push('원문  '+safeURL(v.url));
   if(v.filename)parts.push('로컬 사본  '+clean(v.filename));
   if(v.basis||v.source)parts.push([clean(v.basis),safeURL(v.source)].filter(Boolean).join('  \n'));
  }
 }
 if(p.docs.some(d=>d.ntrs))parts.push('NTRS 서지정보 제공  NASA STI Compliance and Distribution Services  https://ntrs.nasa.gov/');
 return parts.filter(Boolean).join('\n\n')+'\n';
}
function textExport(type){
 const md=type==='md';
 const raw=md?projectReport():JSON.stringify({schema:Model.fmt,projects:data.projects},null,2);
 show(md?'프로젝트 보고서 · Markdown':'전체 백업 · JSON',muted(md?'연표, 검토 근거, 문서 간 관계, 개정 이력과 연구 노트가 포함됩니다.':'PDF 파일은 별도로 보관하세요. 아래 텍스트는 파일로 저장하거나 가져오기 창에 붙여넣을 수 있습니다.')+
 `<div class="actions">${btn('copytext','전체 복사','copy')}${btn('savetext','파일로 저장','download')}</div><textarea id="plainout" aria-label="내보낼 내용" readonly rows="17"></textarea>`,'',null,'wide');
 $('#plainout').value=raw;
 const saveName=(md?p.name+'-report':'Folio-Projects')+'-'+today()+(md?'.md':'.json');
 dialogState.name=saveName.replace(/[\\/:*?"<>|]/g,'-');
}
async function saveText(){
 const text=$('#plainout').value,name=dialogState.name;
 if(!IO.local&&window.showSaveFilePicker){
  try{
   const dest=await window.showSaveFilePicker({suggestedName:name});const w=await dest.createWritable();await w.write(text);await w.close();tip('파일로 저장했습니다.');return;
  }catch(e){if(e.name==='AbortError')return;if(e.name!=='SecurityError')throw e}
 }
 return download(name,text,false,true);
}

async function download(name,obj,csv=false,raw=false){
 const contents=raw||csv?obj:JSON.stringify(obj,null,2);
 if(IO.local){
  const result=await IO.post('export',{ext:name.split('.').pop(),contents});
  show('내보내기 완료',muted('아래 경로에 새 파일을 저장했습니다.')+'<textarea id="plainout" readonly rows="3">'+E(result.path)+'</textarea>'+btn('copytext','경로 복사','copy'));
  return;
 }
 const blob=new Blob([contents],{type:raw?'text/markdown;charset=utf-8':csv?'text/csv;charset=utf-8':'application/json'});
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name.replace(/[\\/:*?"<>|]/g,'-');
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
function csv(){
 const rows=[['프로젝트','문서번호','제목','유형','대상 체계','개발 단계','판본','발행일','원문','근거','판본 메모','첨부 사본','연구 노트','프로젝트 역할','색인 근거','색인 출처','색인일']];
 for(const d of p.docs)for(const v of versions(d))rows.push([p.name,d.code,d.title,d.kind,d.scope,d.events.map(e=>step(e.id).code+' '+e.role+(e.version?' '+labelV(d.versions.find(r=>r.id===e.version)):'')).join(' / '),v.label,v.date,v.url,v.source,v.basis,v.filename,d.note,d.projectIndex?.role||'',d.projectIndex?.proof||'',d.projectIndex?.source||'',d.projectIndex?.date||'']);
 const quote=s=>'"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
 download(p.name+'-'+today()+'.csv','\ufeff'+rows.map(r=>r.map(quote).join(',')).join('\r\n'),true);
}
function backup(){
 show('가져오기 및 백업',`<h3>프로젝트 백업</h3>${muted('사진과 미션 패치, 본문, 연결, 판본, 단계와 연구 노트를 보존합니다. PDF 사본은 별도 보관하세요. '+(IO.local?'전체 이전 시 홈 폴더의 .folio-projects 폴더를 복사하세요.':'브라우저 데이터나 파일 경로가 바뀌면 저장 내용을 찾지 못할 수 있습니다.'))}
 <div class="actions">${btn('export','모든 프로젝트 JSON','download')}${btn('exportone','현재 프로젝트 JSON','download')}${btn('csv','판본별 CSV','file-spreadsheet')}${btn('jsontext','백업 복사 및 저장','copy')}${btn('md','프로젝트 보고서','book-open')}</div>
 <h3>Folio 0.1 연동</h3>${muted('현재 프로젝트의 최신판 서지정보와 노트를 Folio 목록으로 변환합니다. 관계, 이력, PDF 사본은 포함되지 않습니다.')}
 <div class="actions">${btn('folio','Folio 목록 내보내기','download')}</div>
 <h3>JSON 가져오기</h3>${muted('프로젝트 백업은 별도 프로젝트로 추가합니다. Folio 0.1 목록은 현재 프로젝트에 중복을 제외하고 추가합니다.')}
 <label><span>백업 파일 또는 Folio 자료 목록</span><input name="json" type="file" accept=".json"></label><details><summary>JSON 텍스트 붙여넣기</summary><textarea name="jsonText" rows="4" aria-label="JSON 텍스트"></textarea></details>`,'가져오기',async f=>{
  if(!f.json?.size&&!f.jsonText)throw Error('파일을 선택하거나 JSON을 붙여넣으세요.');
  const obj=JSON.parse(f.json?.size?await f.json.text():f.jsonText);
  if(obj.schema==='folio-1'){
   const docs=Model.fromFolio(obj);let keep=structuredClone(p),added=0;
   for(const d of docs)if(!Model.dup(keep,d)&&!keep.docs.some(x=>x.title===d.title&&x.author===d.author&&!d.code&&!latest(d).url)){keep.docs.push(d);added++}
   if(!confirm(p.name+'에 '+added+'건을 추가합니다. 중복 '+(docs.length-added)+'건은 건너뜁니다. 계속할까요?'))return;
   return commit(x=>{x.docs=keep.docs},added+'건 추가했습니다.',()=>go('docs'));
  }
  Model.check(obj);
  const arr=obj.projects;for(const t of arr){t.id=uid();if(data.projects.some(z=>z.name===t.name))t.name+=' (복원)'}
  await commit((x,n)=>n.projects.push(...arr),'프로젝트를 가져왔습니다.',()=>switchTo(arr[0].id));
 });
}
function help(){
 show('사용 안내',`<h3>1 · 프로젝트와 단계</h3><p>왼쪽 이름을 눌러 프로젝트를 전환하거나 새로 만드세요. 검토 단계는 편집할 수 있습니다. 월 단위 단계는 해당 월 말일까지 발행한 자료를 후보로 봅니다.</p>
 <h3>2 · 문서 작성과 개정</h3><p>문서 추가에서 본문을 쓰거나 링크, PDF, 서지정보만 등록할 수 있습니다. 문서번호가 같으면 기존 문서에서 새 판본을 추가하세요. 판본 편집은 선택한 기록을 수정합니다.</p>
 <h3>3 · 관련 자료와 실제 적용판</h3><p>단계 선택 시 해당 시점까지 발행된 최신판을 후보로 표시합니다. ‘단계 연결’에서 특정 판본을 선택하고 ‘적용 확인’에 근거를 남겨야 적용판으로 취급합니다. 날짜 미상 판본은 시간 비교에서 제외합니다.</p>
 <h3>4 · 문서 추적</h3><p>문서 관계에는 문서 간 방향과 근거를 기록합니다. 원문 미확보에서는 구판이 빠진 문서도 확인하세요. 원문 연결은 URL 등록 상태로, 접근 권한과 파일의 실제 내용은 원문에서 확인하세요.</p>
 <h3>5 · 프로젝트 역검색</h3><p>제목과 초록을 입력하거나 문서 상세와 NTRS 검색 결과에서 프로젝트 찾기를 누르세요. 주요 후보와 비교·계승·활용 맥락을 나눠 보여줍니다. 후보가 없을 때는 과제명이 적힌 발췌를 추가하세요. 관계는 검토 후 저장해야 색인 기록에 남습니다. 프로젝트마다 역할과 근거를 별도로 관리합니다. PDF 첨부 자체는 분석하지 않습니다.</p>
 <h3>6 · 프로젝트 문서 수집</h3><p>실행판에서 프로젝트명과 추가 검색어로 NTRS 결과를 끝까지 조회합니다. 공개 본문 대조는 선택 사항입니다. 기본 설정에서는 직접 관련 문서를 자동 등록합니다. 나머지 자료는 근거를 검토한 뒤 선택해 등록하세요. 기존 문서는 유지됩니다.</p>
 <h3>7 · 대표 사진과 미션 패치</h3><p>프로젝트 개요의 이미지 추가에서 사진과 패치를 지정합니다. JSON으로 백업하면 두 이미지도 포함됩니다.</p>
 <h3>8 · Ares I 예제</h3><p>공개 자료 일부를 선별했습니다. 단계 연결은 탐색용 분류입니다. 각 검토에서 공식 사용했다는 의미는 없습니다. NTRS의 발행일은 원문과 다를 수 있습니다.</p>
 ${displayLink('https://www.sti.nasa.gov/harvesting-data-from-ntrs/','NASA STI 자료 안내')}<div class="actions">${btn('resetexample','예제 사본 추가','plus')}${btn('backup','백업 열기','database')}</div>${muted('Folio Projects 0.4 · Pretendard · Lucide')}`);
}
async function act(a,id,b){
 if(a.startsWith('collect-'))return Collect.action(a,id);
 if(a==='collect'){if(id&&p.id!==id)switchTo(id);return go('collect')}
 if(a==='more-docs'){recordLimit+=100;return renderBody()}
 if(a.startsWith('find-')||a==='open-index')return finderAction(a,id,b);
 const sid=b.dataset.step;
 const back=()=>modal.close();
 switch(a){
  case 'menu':document.body.classList.toggle('openSide');return;
  case 'switch':projectMenu=!projectMenu;return sidebar();
  case 'project':return switchTo(id);
  case 'nav':return go(id);
  case 'nasa':back();return go('nasa');
  case 'newproject':return projectForm(false);
  case 'editproject':return projectForm(true);
  case 'artwork':return Artwork.edit();
  case 'deleteproject':if(confirm('“'+p.name+'”의 모든 단계와 문서를 삭제할까요?'))return commit((x,n)=>{n.projects=n.projects.filter(y=>x.id!==y.id)},'프로젝트를 삭제했습니다.',()=>switchTo(p.id));return;
  case 'close':return back();
  case 'stage':stage=stage===id?'':id;return renderBody();
  case 'showstage':return go('docs',id);
  case 'all':stage='';return renderBody();
  case 'clear':reset();return render();
  case 'editstage':return stageForm(id);
  case 'newstage':return stageForm('');
  case 'deletestage':if(confirm('단계와 그 연결을 제거할까요? 문서는 남습니다.'))return commit(x=>{x.stages=x.stages.filter(z=>z.id!==id);for(const d of x.docs)d.events=d.events.filter(t=>t.id!==id)});return;
  case 'newdoc':return docForm('');
  case 'editdoc':return docForm(id);
  case 'template':{
    const f=$('form',modal).elements;const tmp=templates[f.kind.value]||'목적 및 범위\n\n배경과 근거\n\n주요 내용\n\n결론 및 후속 조치\n';
    if(!f.body.value||confirm('작성 중인 본문을 기본 틀로 바꿀까요?')){f.body.value=tmp;f.body.focus()}return;
  }
  case 'deldoc':if(confirm('문서와 모든 판본, 단계 연결, 관계를 삭제할까요?'))return commit(x=>{x.docs=x.docs.filter(d=>d.id!==id);x.edges=x.edges.filter(r=>r.to!==id&&r.from!==id)},'문서를 삭제했습니다.');return;
  case 'detail':case 'rev':return detail(id,b.dataset.v,sid);
  case 'pdf':return IO.openFile(id);
  case 'newrev':case 'editrev':return revForm(id,a==='editrev');
  case 'delrev':if(confirm('이 판본을 삭제할까요?'))return commit(x=>{const d=x.docs.find(t=>t.id===id);if(d.events.some(t=>t.version===activeRev))throw Error('판본과 연결된 개발 단계를 먼저 해제하세요.');d.versions=d.versions.filter(v=>v.id!==activeRev)},'판본을 삭제했습니다.',()=>detail(id));return;
  case 'editnote':return show('연구 노트',muted(doc(id).title)+area('메모 · 페이지 · 후속 조사','note',doc(id).note,12),'저장',f=>commit(x=>{x.docs.find(t=>t.id===id).note=f.note},'연구 노트를 저장했습니다.',()=>detail(id,activeRev)));
  case 'linkdoc':return linkForm(id,sid||stage);
  case 'addlink':return linkForm('',id);
  case 'unlink':{
    const el=$('form',modal).elements;const did=el.linkedD.value,s=el.linkedS.value;
    if(!doc(did).events.some(t=>t.id===s))throw Error('연결된 단계가 아닙니다.');
    if(confirm('이 단계에서 문서 연결을 해제할까요?'))return commit(x=>{let d=x.docs.find(t=>t.id===did);d.events=d.events.filter(t=>t.id!==s)},'단계 연결을 해제했습니다.');return;
  }
  case 'graphdoc':back();focus=id;return go('graph');
  case 'focus':focus=id;return renderBody();
  case 'addedge':return edgeForm('',id);
  case 'edge':return edgeForm(id);
  case 'deledge':if(confirm('관계만 삭제할까요?'))return commit(x=>{x.edges=x.edges.filter(r=>r.id!==id)});return;
  case 'offline':case 'lead':{
    const f=Object.fromEntries(new FormData($('#nasaForm')));
    const raw=f.q.trim().replace(/^https?:\/\/ntrs\.nasa\.gov\/citations\/(\d+).*$/i,'$1');
    if(a==='lead'){
      const isId=/^\d{10,16}$/.test(raw);
      const d=Model.record(isId?'NTRS '+raw:'',raw?'조사 예정 · '+raw:'','기술보고서');
      d.note='NTRS 검색 단서 · '+raw;
      if(isId)d.versions[0].basis='문서번호 확인 필요 · https://ntrs.nasa.gov/citations/'+raw;
      return docForm('',d);
    }
    remoteKey++;
    const items=exampleIndex.filter(t=>{
      const year=t.date.slice(0,4);
      const txt=f.field==='title'?t.title:f.field==='reportNumber'?t.code:[t.id,t.title,t.author,t.code].join(' ');
      return (!f.start||year>=f.start)&&(!f.end||year<=f.end)&&(!f.pdf||t.pdf)&&raw.replaceAll('"','').split(/\s+/).every(k=>Model.norm(txt).includes(Model.norm(k)));
    });
    remote={...f,from:0,offline:true,result:{total:items.length,items}};return renderBody();
  }
  case 'query-alias':{
    const form=$('#nasaForm');
    form.elements.q.value=id;
    if(form.elements.field.value==='reportNumber')form.elements.field.value='q';
    form.requestSubmit();return;
  }
  case 'prev':case 'next':return nasaSearch(remote,remote.from+(a==='next'?12:-12));
  case 'capture':return capture(+id);
  case 'backup':return backup();
  case 'md':case 'jsontext':return textExport(a);
  case 'savetext':return saveText();
  case 'copytext':{
    const node=$('#plainout');node.select();try{await navigator.clipboard.writeText(node.value);tip('복사했습니다.')}catch{tip('텍스트를 선택했습니다. Ctrl+C 또는 ⌘C를 누르세요.')}return;
  }
  case 'csv':return csv();
  case 'export':case 'exportone':return download('Folio-Projects-'+today()+'.json',{schema:Model.fmt,projects:a==='export'?data.projects:[p]});
  case 'folio':return download('Folio-'+today()+'.json',Model.toFolio(p));
  case 'help':return help();
  case 'resetexample':{const ex=example();ex.name+=' (예제 사본)';return commit((x,n)=>n.projects.push(ex),'예제를 추가했습니다.',()=>switchTo(ex.id))}
 }
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-a]');
 if(projectMenu&&!e.target.closest('.switcher')){projectMenu=false;sidebar()}
 if(document.body.classList.contains('openSide')&&!e.target.closest('aside,dialog,[data-a="menu"]')){document.body.classList.remove('openSide');return}
 if(!b)return;
 try{await act(b.dataset.a,b.dataset.id,b)}catch(err){fail(err)}
});
document.addEventListener('submit',async e=>{
 e.preventDefault();const fd=new FormData(e.target),f=Object.fromEntries([...fd].map(([k,v])=>[k,typeof v==='string'?v.trim():v]));
 const button=e.submitter;if(button)button.disabled=true;
 try{if(e.target.id==='lookupForm')await analyseInput(f);
 else if(e.target.id==='collectForm')await Collect.start(f);
 else if(e.target.id==='shelfForm')startFinder(doc(f.stored));
 else if(e.target.id==='nasaForm')await nasaSearch(f);else if(dialogState.handler)await dialogState.handler(f,fd)}
 catch(err){fail(err)}finally{if(button)button.disabled=false}
});
document.addEventListener('change',e=>{
 const x=e.target;
 if(x.name==='collectPick')return Collect.pick(x);
 if(x.name==='linkedD'||x.name==='linkedS'){const el=x.form.elements;$('#linkFields').innerHTML=linkFields(doc(el.linkedD.value),el.linkedS.value);return}
 recordLimit=100;
 if(x.id==='stage')stage=x.value;else if(x.id==='kind')filter=x.value;else if(x.id==='sort')sort=x.value;else if(x.name==='focus')focus=x.value;else return;
 renderBody();
});
document.addEventListener('input',e=>{
 if(e.target.id!=='search')return;
 if(!['home','docs','gaps'].includes(view)){if(finder?.busy)resetFinder();view='docs';reset();sidebar();$('.crumb strong').textContent=views.docs}
 q=e.target.value.trim();recordLimit=100;renderBody();
});
document.addEventListener('keydown',e=>{
 if(modal.open)return;
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#search').focus();$('#search').select()}
 if(e.key==='Escape'){projectMenu=false;sidebar();document.body.classList.remove('openSide')}
});
(async()=>{
 try{
   data=await IO.load();
   if(!data){data={schema:Model.fmt,rev:0,projects:[example()]};data.rev=await IO.save(data)}
   Model.check(data);let id;try{id=localStorage.getItem('folio-project-last')}catch{}
   switchTo(id);
 }catch(e){main.innerHTML=empty('프로젝트를 열 수 없습니다.',e.message)}
})();


