'use strict';
const Collect=(()=>{
  // Work stays with the selected project in this tab. Only reviewed documents
  // are committed to the register. Do not send the project object to NASA.
  const jobs=new Map(),size=20;
  const labels={direct:'직접 관련',mention:'비교·참조 등',review:'추가 확인',saved:'등록됨'};
  const num=n=>n.toLocaleString('ko');
  function current(){
    const state=jobs.get(p.id);
    return state?.job.project.name===p.name?state:null;
  }
  function refresh(state){
    if(view==='collect'&&current()===state)renderBody();
  }
  function invalidate(){
    for(const [id,state] of jobs){
      if(!data.projects.some(t=>t.id===id&&t.name===state.job.project.name)){
        clearTimeout(state.timer);state.stop=true;jobs.delete(id);
      }else state.cache=null;
    }
  }
  function form(state){
    const c=state?.job.config||{terms:[p.name,...Discovery.relatedTerms(p.name)].join('\n')};
    return `<div class="lookup-layout"><form id="collectForm" class="lookup-box">
      <div class="lookup-title">${ic('search')}<h2>수집 범위</h2></div>
      ${area('프로젝트명과 추가 검색어 · 한 줄에 한 구문','terms',c.terms,4)}
      ${pair(field('발행 시작 연도','start',c.start,'inputmode="numeric" maxlength="4" placeholder="제한 없음"'),field('종료 연도','end',c.end,'inputmode="numeric" maxlength="4" placeholder="제한 없음"'))}
      ${check('공개 본문도 대조', 'includeText',c.includeText)}
      ${muted('NASA가 공개한 텍스트가 있을 때 문서별로 앞 12만 자까지 확인합니다. 많은 문서는 수 시간이 걸릴 수 있습니다.')}
      ${check('직접 관련 문서 자동 등록','auto',c.auto!==false)}
      ${muted('제목·과제명 일치, 연구 지원 등 구체적인 근거가 있는 문서를 관련 자료로 추가합니다. 단순 언급과 약칭만 일치한 문서는 검토 목록에 남깁니다.')}
      <button type="submit" class="primary lookup-run">${ic('download')}전체 결과 수집</button>
      ${state?btn('collect-back','기존 결과로 돌아가기','','flat lookup-run'):''}
      </form><div class="lookup-demo"><div class="eyebrow">NASA STI  /  NTRS</div>
      <h2>${E(p.name)}</h2>
      <p>각 구문의 검색 결과를 마지막 페이지까지 읽고 NTRS 번호로 합칩니다. 약칭, 이전 명칭, 장비명도 추가해 보세요.</p>
      <p>자동 등록한 문서는 ‘등록됨’에서 근거를 확인할 수 있습니다. 남은 자료는 검토한 뒤 개별 또는 일괄 등록하세요. 대장에 있는 문서는 유지합니다.</p>
      <div class="lookup-clue">검색어와 연도, 본문 조회용 문서 번호가 NASA에 전송됩니다. 등록 전 결과는 이 탭에서만 유지됩니다.</div>
      ${ext('https://www.sti.nasa.gov/harvesting-data-from-ntrs/','NASA STI Compliance and Distribution Services','lnk')}</div></div>`;
  }
  function status(state){
    const j=state.job,r=j.queue[0];
    const stage=r?`${r.term}  ·  ${num(r.from)} / ${r.total===undefined?'…':num(r.total)}건`
      :j.config.includeText?`공개 본문  ${num(j.processed)} / ${num(j.texts.length)}건 대조 시도  ·  ${num(j.read)}건 판독`:'서지정보 및 초록 대조';
    const title=state.registering?'자동 등록 중':j.done?j.warnings.size?'수집 종료 · 범위 확인 필요':'수집 완료':state.timer?'요청 대기':state.running?state.stop?'현재 요청 후 중지':'수집 중':'일시 정지';
    const actions=state.running||state.timer?btn('collect-pause','일시 정지'):(!j.done?btn('collect-resume','이어서 수집','download','primary'):'')+btn('collect-edit','검색 조건 수정','pencil');
    return `<section class="lookup-box collect-state" aria-live="polite">
      <div class="sectiontitle"><h2>${title}</h2><span class="spacer"></span>${actions}</div>
      <strong>${num(j.rows.size)}건</strong> <span>고유 문서</span> · 중복 ${num(j.duplicates)}건
      ${j.config.auto?`<b class="blue"> · 자동 등록 ${num(state.added)}건</b>`:''}
      ${muted(stage)}${!j.done?`<progress aria-label="현재 검색 또는 본문 대조" ${r&&!r.total?'':`value="${r?r.from:j.processed}" max="${r?r.total:j.texts.length||1}"`}></progress>`:''}
      ${muted(j.terms.map(t=>t+' '+num(j.unique.get(t)||0)+'건').join('  /  '))}
      ${state.error?`<div role="alert" class="lookup-alert">${E(state.error)}</div>`:''}
      ${[...j.warnings].map(w=>`<div class="lookup-alert">${E(w)}</div>`).join('')}
      </section>`;
  }
  function rowsFor(state){
    if(state.cache)return state.cache;
    const exists=Harvest.existing(p),all=[...state.job.rows.values()];
    const groups={all:[],direct:[],mention:[],review:[],saved:[]};
    for(const row of all){
      row.saved=exists(row.item);
      if(row.saved){groups.saved.push(row);state.selected.delete(row.item.id)}
      else{groups.all.push(row);groups[row.group].push(row)}
    }
    state.cache=groups;
    return groups;
  }
  function lineItem(row,state){
    const x=row.item;
    return `<article class="collect-item">
      <input type="checkbox" aria-label="${E(x.title)} 선택" name="collectPick" value="${E(x.id)}" ${row.saved?'disabled checked':state.selected.has(x.id)?'checked':''}>
      <div><div class="collect-meta"><span class="tag">${labels[row.group]}</span>${date(x.date)} · ${E(x.code)} · ${ext(Discovery.nasaURL(x.id),'NTRS '+x.id,'lnk')}</div>
      <h3>${E(x.title)}</h3>
      <div class="collect-proof">${E(row.proof)}</div>
      <details><summary>서지정보 및 초록</summary>
      ${muted([x.author,x.type,(x.projectNames||[]).join(' / '),'검색어 · '+row.terms.join(' / '),row.text].filter(Boolean).join(' · '))}
      ${x.bibliography?`<p>${E(x.bibliography)}</p>`:''}
      <p>${E(x.abstract||'공개 초록이 없습니다.')}</p></details>
      ${row.saved?btn('collect-detail','등록 문서 열기','file-text','tiny',x.id):''}</div></article>`;
  }
  const saveLabel=s=>'선택 '+num(s.selected.size)+'건 등록';
  function results(state){
    if(!state.job.rows.size)return state.job.done?empty('일치하는 NTRS 자료가 없습니다.','검색어 또는 발행 연도를 바꿔 보세요.'):'';
    const groups=rowsFor(state),rows=groups[state.group],pages=Math.max(1,Math.ceil(rows.length/size));
    state.page=Math.min(pages-1,Math.max(0,state.page));
    const from=state.page*size;
    const pager=`<div class="collect-pages">${state.page?btn('collect-prev','이전','','tiny'):''}${state.page+1} / ${pages}${state.page+1<pages?btn('collect-next','다음','','tiny'):''}</div>`;
    return `<section id="collected">
      <div class="sectiontitle"><h2>수집 문서 검토</h2><div class="spacer"></div>${btn('collect-export','결과 JSON','download','tiny')}${btn('nav','문서 대장','files','tiny','docs')}</div>
      <div class="actions">${Object.entries({all:'미등록 전체',...labels}).map(([k,v])=>btn('collect-filter',v+' '+num(groups[k].length),'',state.group===k?'tiny primary':'tiny',k)).join('')}</div>
      ${muted('분류는 검토용입니다. 선택은 다른 페이지와 분류에서도 유지됩니다. 등록 전 결과는 새로고침하면 사라집니다.')}
      <div class="actions collect-picks">${rows.length&&state.group!=='saved'?btn('collect-all','이 분류 전체 선택 ('+num(rows.length)+')','','tiny'):''}${btn('collect-none','선택 해제','','tiny flat')}
      ${btn('collect-save',saveLabel(state),'plus','primary')}<div class="spacer"></div>${pager}</div>
      ${rows.slice(from,from+size).map(row=>lineItem(row,state)).join('')||muted('이 분류에 표시할 문서가 없습니다.')}
      ${pages>1?pager:''}</section>`;
  }
  function screen(){
    const head=hd('프로젝트 문서 수집','공개 NTRS 자료를 검색하고 관련 근거를 문서 대장에 기록합니다.');
    if(!IO.local)return head+empty('NTRS 전체 수집은 실행판에서 사용할 수 있습니다.','ZIP을 풀고 Windows에서 Start.cmd, macOS에서 sh Start.command로 실행하세요. 프로젝트는 JSON 백업으로 옮길 수 있습니다.',ext('https://github.com/PsoJ315/Folio-Projects/archive/refs/heads/main.zip','실행판 ZIP 받기','lnk')+btn('backup','프로젝트 백업','database'));
    const state=current();
    return head+(!state||state.editing?form(state):status(state)+(state.running?muted('다른 화면을 사용해도 계속됩니다. 검토하려면 일시 정지하세요. 수집 중에는 탭을 닫거나 새로고침하지 마세요.'):results(state)));
  }
  async function registerDirect(state){
    const j=state.job;
    const target=data.projects.find(t=>t.id===j.project.id&&t.name===j.project.name);
    if(!target||jobs.get(target.id)!==state)return;
    const selection=j.automatic(target);
    for(const id of state.registered)selection.delete(id);
    if(!selection.size)return;
    state.registering=true;refresh(state);
    try{
      let count=0;
      await commit((_,next)=>{
        const dest=next.projects.find(t=>t.id===target.id);
        count=j.register(dest,selection,citationDoc,today(),true);
      },'',null,target.id);
      state.added+=count;
      for(const id of selection)state.registered.add(id);
    }catch(e){
      j.warnings.add('자동 등록을 마치지 못했습니다. '+e.message+' 미등록 문서를 확인하세요.');
    }finally{state.registering=false}
  }
  async function run(state){
    if(state.running||state.job.done)return;
    state.stop=false;state.running=true;state.error='';refresh(state);
    try{
      while(!state.stop&&!state.job.done){
        const wasSearch=state.job.queue.length>0;
        await state.job.step(body=>IO.post('search',body));
        state.cache=null;
        if(state.job.config.auto&&!state.job.queue.length&&(wasSearch||state.job.done))await registerDirect(state);
        if(!state.job.done)refresh(state);
      }
    }catch(e){
      state.error=e.message;
      if(e.retryAfter&&!state.stop){
        const delay=Math.min(2147483647,e.retryAfter*1000);
        state.error+=' '+new Date(Date.now()+delay).toLocaleTimeString('ko')+'에 자동으로 재개합니다.';
        state.timer=setTimeout(()=>{state.timer=null;run(state)},delay);
      }
    }finally{state.running=false;refresh(state)}
  }
  function start(f){
    if(!IO.local)return;
    const before=current();
    if(before?.running||before?.timer)return;
    const job=new Harvest.Job(p,{...f,auto:!!f.auto});
    if(before?.job.rows.size&&!confirm('기존 수집 결과를 새 검색으로 교체할까요? 대장에 등록한 문서는 유지됩니다.'))return;
    const state={job,selected:new Set(),registered:new Set(),added:0,group:'all',page:0};
    jobs.set(p.id,state);return run(state);
  }
  function pick(input){
    const state=current();if(!state)return;
    if(input.checked)state.selected.add(input.value);else state.selected.delete(input.value);
    const button=$('[data-a="collect-save"]');
    button.lastChild.textContent=saveLabel(state);
  }
  async function action(a,id){
    const state=current();if(!state)return;
    switch(a){
      case 'collect-edit':state.editing=true;break;
      case 'collect-back':state.editing=false;break;
      case 'collect-resume':return run(state);
      case 'collect-pause':state.stop=true;clearTimeout(state.timer);state.timer=null;state.error='';break;
      case 'collect-filter':state.group=id;state.page=0;break;
      case 'collect-detail':{
        const d=Discovery.find(p,citationDoc(state.job.rows.get(id).item));
        if(d)return detail(d.id);
        break;
      }
      case 'collect-prev':state.page--;break;
      case 'collect-next':state.page++;break;
      case 'collect-all':for(const row of rowsFor(state)[state.group])if(!row.saved)state.selected.add(row.item.id);break;
      case 'collect-none':state.selected.clear();break;
      case 'collect-export':return download('NTRS-'+today()+'.json',{source:'NASA STI Compliance and Distribution Services',project:p.name,query:state.job.config,finished:state.job.done,warnings:[...state.job.warnings],results:[...state.job.rows.values()]});
      case 'collect-save':{
        if(!state.selected.size)return tip('등록할 문서를 선택하세요.');
        if(!confirm(p.name+'에 선택한 '+num(state.selected.size)+'건을 등록할까요? 기존 문서는 유지되며 비교·참조 분류 외에는 관련 자료로 기록됩니다.'))return;
        const count=state.selected.size;
        return commit(x=>{state.job.register(x,state.selected,citationDoc,today())},num(count)+'건을 등록했습니다.',()=>{
          state.selected.clear();state.page=0;state.group='saved';refresh(state);
        });
      }
    }
    refresh(state);
    if(a==='collect-prev'||a==='collect-next')$('#collected')?.scrollIntoView({block:'start'});
  }
  return {screen,action,start,pick,invalidate};
})();
