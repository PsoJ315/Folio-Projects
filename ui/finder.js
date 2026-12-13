'use strict';
// The finder keeps the working text in memory. Only the reviewed association is saved.
let finder=null, inquiry=0;
function resetFinder(){finder=null;inquiry++}
function citationDoc(x){
 const url=Discovery.nasaURL(x.id);
 const d=Model.record(x.code,x.title,({CONFERENCE_PAPER:'학회논문',PRESENTATION:'발표자료',EXTENDED_ABSTRACT:'발표 초록',SPECIAL_PUBLICATION:'특별 간행물'})[x.type]||'기술보고서',x.pdf?url:'',x.date);
 d.author=x.author||'';d.ntrs=x.id;d.abstract=x.abstract||'';d.funding=x.funding||[];
 d.projectNames=x.projectNames||[];
 if(x.bibliography)d.bibliography=x.bibliography;
 if(x.excerpt)d.excerpt=x.excerpt;
 Object.assign(d.versions[0],{source:url,basis:'NASA STI · NTRS '+x.id+(x.pdf?'':' · PDF 제공 여부 미확인')});
 return d;
}
function startFinder(source,notice=''){
 modal.close();inquiry++;
 finder={source:structuredClone(source),notice};
 go('finder');
}
function localRecord(raw){
 const id=Discovery.idOf(raw);
 const docs=[p,...data.projects.filter(t=>t!==p)].flatMap(t=>t.docs);
 const d=docs.find(d=>id?Discovery.ntrs(d)===id:
    (Discovery.key(d.code)&&Discovery.key(d.code)===Discovery.key(raw))||
    d.title.trim().toLowerCase()===raw.trim().toLowerCase()||d.versions.some(v=>v.url===raw));
 const item=[...exampleIndex,...lookupExamples].find(x=>id?x.id===id:Discovery.key(raw)===Discovery.key(x.code)||x.title.toLowerCase()===raw.toLowerCase());
 if(d){
   const copy=structuredClone(d);
   if(!copy.abstract&&item?.abstract)copy.abstract=item.abstract;
   return copy;
 }
 return item?citationDoc(item):null;
}
async function analyseInput(f,refresh=false){
 const raw=f.paper.trim(), id=Discovery.idOf(raw),token=++inquiry;
 const current=()=>view==='finder'&&token===inquiry;
 const stored=refresh?structuredClone(finder.source):localRecord(raw);
 let source=stored, notice=source?'등록 자료 및 예제 색인에서 대조했습니다.':'',fulltext='';
 if(!raw)throw Error('문서 제목 또는 NTRS 번호를 입력하세요.');
 if(id && IO.local){
   const old=finder;
   finder={...old,draft:f,busy:true};renderBody();
   try{
     const r=await IO.post('search',{q:id,includeText:!!f.includeText});
     if(!current())return;
     if(r.items[0]?.id!==id)throw Error('해당 번호에 대한 공개 기록을 찾지 못했습니다.');
     const live=citationDoc(r.items[0]);
     if(!source||!refresh)source=live;
     else {source.abstract=live.abstract||source.abstract;source.funding=live.funding;source.projectNames=live.projectNames;source.ntrs=id}
     notice=r.notice||'NTRS 서지정보와 초록을 대조했습니다.';
     fulltext=r.fulltext||'';
   }catch(e){
     if(!current())return;
     if(!stored){finder={...old,draft:f,error:e.message};renderBody();return}
     notice=e.message+' 저장된 자료만 사용했습니다.';
   }
 }
 if(!current())return;
 if(!source){
   if(id||/^https?:\/\//i.test(raw)){
     finder={draft:f,error:id?'이 번호의 자료가 기기에 없습니다. NTRS에서 제목과 초록을 복사해 입력하거나 실행판을 이용하세요.':'NTRS 인용 주소 또는 문서 제목을 입력하세요.',url:id?Discovery.nasaURL(id):''};renderBody();return;
   }
   source=Model.record(f.code||'',raw,'기술보고서');
 }
 if(f.excerpt)source.excerpt=[source.excerpt,f.excerpt].filter(Boolean).join('\n').slice(0,120000);
 if(f.code&&!source.code)source.code=f.code;
 finder={source,notice,fulltext,draft:f};renderBody();
 window.scrollTo(0,0);
}
function finderForm(state){
 const f=state.draft||{};
 const docs=p.docs.map(d=>[d.id,[d.code,d.title].filter(Boolean).join(' · ')]);
 return `<form id="lookupForm" class="lookup-box">
 <div class="lookup-title">${ic('file-search',21)}<h2>논문 또는 보고서</h2></div>
 ${field('문서 제목, NTRS 번호 또는 주소','paper',f.paper||'','required maxlength="600" placeholder="예시  20100023397"')}
 ${area('초록 또는 본문 발췌','excerpt',f.excerpt||'',5,'소속 과제나 지원 사업이 나오는 부분을 붙여 넣으세요.')}
 <details ${f.code?'open':''}><summary>보고서 번호 추가</summary>${field('문서번호','code',f.code||'','maxlength="120" placeholder="CxP 72034"')}</details>
 ${IO.local?check('NTRS 번호 조회 시 공개 본문도 대조','includeText',!!f.includeText):muted('이 파일에서는 저장 문서와 예제 22건을 번호로 조회합니다. 다른 자료는 제목과 초록을 입력하세요.')}
 <button type="submit" class="primary lookup-run">${ic('search')}프로젝트 찾기</button>
 </form>
 ${docs.length?`<form id="shelfForm" class="lookup-box">${sel('현재 프로젝트의 문서로 찾기','stored',docs)}<button class="lookup-run" type="submit">등록 문서 분석 ${ic('arrow-right',16)}</button></form>`:''}`;
}
function evidenceLine(e){
 const k=e.offset>=0?e.offset:e.match?e.excerpt.indexOf(e.match):-1;
 return `<div class="lookup-evidence"><span>${E(e.label)}</span><div>${k<0?E(e.excerpt):E(e.excerpt.slice(0,k))+'<mark>'+E(e.match)+'</mark>'+E(e.excerpt.slice(k+e.match.length))}</div></div>`;
}
function indexHistory(){
 const list=data.projects.flatMap(t=>t.docs.filter(d=>d.projectIndex).map(d=>({project:t,doc:d})));
 list.sort((a,b)=>b.doc.projectIndex.date.localeCompare(a.doc.projectIndex.date));
 const sample=exampleIndex.find(x=>x.id==='20100023397');
 return `<div class="lookup-demo"><div class="eyebrow">${ic('orbit')} Ares I · NTRS ${sample.id}</div>
 <h2>제목에 프로젝트명이 없는 경우</h2>
 <p>${E(sample.title)}</p>
 <div class="lookup-clue">초록에서 찾은 단서 <b>NASA Ares I project</b></div>
 ${btn('find-demo','예제로 확인하기','arrow-right','tiny')}</div>
 <div class="lookup-box practice"><h2>역검색 연습 <span class="count">8</span></h2>
 ${muted('번호를 선택하면 NTRS 서지정보와 짧은 발췌로 분석합니다. 결과는 자동 저장되지 않습니다.')}
 <div class="practice-list">${lookupExamples.map((x,i)=>btn('find-practice','R-0'+(i+1)+' · '+x.id,'','tiny',i)).join('')}</div></div>
 <div class="sectiontitle"><h2>색인 기록 <span class="count">${list.length}</span></h2></div>
 ${list.length?`<div class="lookup-log">${list.map(({project,doc:d})=>`<button type="button" data-a="open-index" data-id="${project.id}" data-doc="${d.id}"><span><b>${E(project.name)}</b> · ${E(d.projectIndex.role)}<small>${E(d.title)}</small></span>${ic('chevron-right')}</button>`).join('')}</div>`:muted('검토한 문서를 프로젝트에 연결하면 여기에 표시됩니다.')}`;
}
function finderView(){
 const z=finder||{},d=z.source;
 const heading=hd('프로젝트 역검색','논문 한 편에서 시작해 연관된 프로젝트와 근거를 찾습니다.',d||z.busy?btn('find-new','다른 문서 찾기','search'):'');
 if(z.busy)return heading+`<div role="status" class="context">NTRS에서 문서 ${E(z.draft.paper)}를 조회하고 있습니다.</div>`;
 const warning=z.error?`<div role="alert" class="lookup-alert">${E(z.error)} ${ext(z.url,'NTRS에서 열기')}</div>`:'';
 if(!d)return heading+`<div class="lookup-layout"><div>${warning+finderForm(z)}</div><div>${indexHistory()}</div></div>`;
 const n=Discovery.ntrs(d),v=latest(d);
 const {registered,ranked,references,reason}=Discovery.candidates(d,data.projects,z.fulltext);
 z.hits=[...ranked,...references];
 const left=`<article class="lookup-box source-card"><div class="eyebrow">${ic('file-text')} 기준 문서</div>
 <h2>${E(d.title)}</h2>${muted([d.kind,d.code,v.date,d.author].filter(Boolean).join(' · '))}
 ${d.abstract?`<details><summary>초록</summary><p>${E(d.abstract)}</p></details>`:''}
 ${d.excerpt?`<details><summary>입력 발췌</summary><p>${E(d.excerpt)}</p></details>`:''}
 ${d.funding?.length?muted('과제번호 · '+d.funding.join(' / ')):''}
 ${d.projectNames?.length?muted('NTRS 과제명 · '+d.projectNames.join(' / ')):''}
 ${n?ext(Discovery.nasaURL(n),'NTRS '+n,'lnk'):ext(v.url,'원문 열기','lnk')}
 ${muted(z.notice||'기기에 있는 정보로 분석했습니다.')}
 <div class="actions">${btn('find-expand','발췌 추가','plus','tiny')}${!n?btn('find-title','NTRS 제목 검색','search','tiny'):''}${n&&IO.local&&!z.fulltext?btn('find-full','NTRS 본문 대조','file-search','tiny'):''}</div></article>
 <div class="sectiontitle"><h2>등록된 프로젝트 <span class="count">${registered.length}</span></h2></div>
 ${registered.map(({project:t,doc:r})=>`<article class="lookup-box saved">
 <div class="sectiontitle"><b>${E(t.name)}</b><span class="tag">${E(r.projectIndex?.role||'대장 등록')}</span></div>
 ${muted(r.projectIndex?.proof||'등록만으로 소속이 확인되지는 않습니다.')}
 <div class="actions"><button type="button" class="tiny" data-a="open-index" data-id="${t.id}" data-doc="${r.id}">문서 열기</button>${btn('collect','관련 문서 수집','download','tiny',t.id)}${btn('find-existing',r.projectIndex?'색인 편집':'근거 기록','pencil','tiny flat',t.id)}</div>
 </article>`).join('')||muted('일치하는 문서가 대장에 없습니다.')}`;
 function card(h,i){
   const side=i>=ranked.length;
   const saved=registered.find(r=>h.targets.includes(r.project.id));
   return `<article class="lookup-box candidate${side?' secondary':''}">
   <div class="sectiontitle"><h2>${E(h.name)}</h2><span class="tag">${E(h.relation)}</span>${h.targets.length?'<small>내 프로젝트</small>':''}</div>
   ${h.relation==='탑재 장비'?muted('장비명으로 탑재 임무를 추정했습니다. 연구비 지원 여부는 별도 확인이 필요합니다.'):''}
   ${evidenceLine(h.evidence[0])}
   ${h.evidence.length>1?`<details><summary>근거 ${h.evidence.length-1}건 더 보기</summary>${h.evidence.slice(1).map(evidenceLine).join('')}</details>`:''}
   <div class="actions">${btn('find-save',saved?.doc.projectIndex?'색인 편집':h.targets.length?'프로젝트에 연결':'새 프로젝트로 색인',saved?.doc.projectIndex?'pencil':'plus',!side&&i===0?'primary tiny':'tiny',i)}
   ${btn('find-more','관련 문헌 검색','search','tiny flat',i)}</div></article>`;
 }
 const right=`<div class="sectiontitle"><h2>프로젝트 후보 <span class="count">${ranked.length}</span></h2><div class="spacer"></div>${btn('find-save','직접 지정','plus','tiny')}</div>
 ${ranked.length?muted('근거 문구를 확인한 후 문서의 역할을 선택하세요.')+ranked.map(card).join(''):empty('소속 판정 보류',reason,btn('find-expand','발췌 추가','plus'))}
 ${references.length?`<div class="sectiontitle"><h2>그 밖의 관련 언급 <span class="count">${references.length}</span></h2></div>
 ${muted('선행 사례와 후속 활용처 등을 별도로 표시합니다. 문서의 역할은 저장할 때 선택하세요.')}
 ${references.map((h,i)=>card(h,ranked.length+i)).join('')}`:''}`;
 return heading+warning+`<div class="lookup-layout has-results"><div>${left}</div><div>${right}</div></div>`;
}

function reviewIndex(h,targetId){
 const src=finder.source;
 const n=Discovery.ntrs(src);
 const destination=targetId||h?.targets[0]||'';
 const target=data.projects.find(t=>t.id===destination);
 const saved=target&&Discovery.find(target,src), entry=saved?.projectIndex;
 const ev=h?.evidence[0];
 const proof=entry?.proof||(ev?[h.relation,ev.label,ev.excerpt].join(' · '):'');
 const suggested=['소속 부정','비교·참조','탑재 제외','기술 계승','향후 활용'].includes(h?.relation)?'비교·참조':'관련 자료';
 const url=entry?.source??(ev&&['입력 발췌','연구 노트','대상 체계'].includes(ev.label)?'':n?Discovery.nasaURL(n):latest(src).url);
 const options=[['','새 프로젝트 만들기'],...data.projects.map(t=>[t.id,t.name+(t.sample?' · 예제':'')])];
 show('프로젝트 색인',muted(src.title)+sel('저장할 프로젝트','destination',options,destination)+
  `<div id="newTarget">${field('새 프로젝트명','newName',h?.name||'','maxlength="100"')}</div><div id="targetInfo"></div>`+
  sel('문서의 역할','role',Model.roles,entry?.role||suggested)+
  area('판단 근거 *','proof',proof,4,'프로젝트명과 소속을 확인할 수 있는 구절, 쪽수 등')+
  field('근거 URL','source',url,'type="url"')+
  muted('소속 연구로 분류하려면 발주·지원 정보나 프로젝트 명시 문구를 직접 확인하세요.')+
  (entry?btn('find-remove','색인만 해제','trash-2','flat tiny danger',target.id):''),
  '색인 저장',async f=>{
    if(!f.proof)throw Error('문서와 프로젝트의 관계를 확인한 근거를 입력하세요.');
    if(f.source&&!safeURL(f.source))throw Error('http 또는 https 주소를 입력하세요.');
    if(!f.destination){
      if(!f.newName)throw Error('새 프로젝트명을 입력하세요.');
      if(data.projects.some(t=>Discovery.key(t.name)===Discovery.key(f.newName)))throw Error('같은 이름의 프로젝트가 있습니다. 기존 프로젝트를 선택하세요.');
    }
    let dest;
    await commit((_,db)=>{
      dest=db.projects.find(t=>t.id===f.destination);
      if(!dest){
        if(f.destination)throw Error('프로젝트를 다시 선택하세요.');
        dest=Model.blank(f.newName);db.projects.push(dest);
      }
      const match=Discovery.find(dest,src);
      if(match?.projectIndex && dest.id!==destination)throw Error('기존 색인은 등록된 프로젝트의 색인 편집에서 수정하세요.');
      Model.indexDocument(dest,src,match?.id,{role:f.role,proof:f.proof,date:today(),source:f.source});
    },'프로젝트 색인을 저장했습니다.');
  });
 const select=$('[name="destination"]',modal);
 const update=()=>{
   const t=data.projects.find(t=>t.id===select.value);
   const found=t&&Discovery.find(t,src);
   $('#newTarget',modal).hidden=!!t;
   $('#targetInfo',modal).innerHTML=muted(found?'기존 문서에 색인 근거만 저장합니다. '+found.title:'문서와 판본을 독립 사본으로 등록합니다. 원래 프로젝트의 단계와 문서 관계는 복사하지 않습니다.');
   const remove=$('[data-a="find-remove"]',modal);
   if(remove)remove.hidden=select.value!==destination;
 };
 select.addEventListener('change',update);update();
}
async function finderAction(a,id,b){
 switch(a){
   case 'find-practice':return startFinder(citationDoc(lookupExamples[+id]),'R-0'+(+id+1)+' · NTRS 예제의 일부 문구만 사용했습니다.');
   case 'find-demo':return startFinder(citationDoc(exampleIndex.find(x=>x.id==='20100023397')),'Ares 예제 · NTRS 초록의 마지막 문장 일부를 대조했습니다.');
   case 'find-result':return startFinder(citationDoc(remote.result.items[+id]),remote.offline?'Ares 예제 색인':'NTRS 검색 결과');
   case 'find-doc':return startFinder(doc(id));
   case 'find-new':resetFinder();return renderBody();
   case 'find-full':return analyseInput({paper:Discovery.ntrs(finder.source),includeText:true},true);
   case 'find-expand':return show('분석할 발췌 추가',muted(finder.source.title)+area('초록, 본문 또는 감사의 글','excerpt','',7),'다시 분석',f=>{
     if(!f.excerpt)throw Error('분석할 내용을 입력하세요.');
     const text=[finder.source.excerpt,f.excerpt].filter(Boolean).join('\n');
     if(text.length>120000)throw Error('발췌는 합계 12만 자까지 분석할 수 있습니다.');
     finder.source.excerpt=text;modal.close();renderBody();
   });
   case 'find-title':case 'find-more':{
     const byTitle=a==='find-title',name=byTitle?finder.source.title:finder.hits[+id].name;
     const field=byTitle?'title':'q';
     if(!IO.local)return window.open('https://ntrs.nasa.gov/search?'+new URLSearchParams({[field]:name}),'_blank','noopener,noreferrer');
     go('nasa');return nasaSearch({field,q:name});
   }
   case 'find-save':return reviewIndex(id===''?null:finder.hits[+id]);
   case 'find-existing':return reviewIndex(finder.hits.find(h=>h.targets.includes(id)),id);
   case 'find-remove':{
     if(!confirm('프로젝트 색인 근거만 지울까요? 문서와 판본은 대장에 남습니다.'))return;
     return commit((_,db)=>{const t=db.projects.find(t=>t.id===id);delete Discovery.find(t,finder.source).projectIndex},'색인을 해제했습니다.');
   }
   case 'open-index':modal.close();switchTo(id);return detail(b.dataset.doc);
 }
}
