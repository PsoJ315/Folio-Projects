'use strict';
const Artwork=(()=>{
  const labels={photo:'대표 사진',patch:'미션 패치'};
  async function prepare(file,key){
    if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('JPG, PNG 또는 WebP 이미지를 선택하세요.');
    if(!file.size||file.size>15*1024*1024)throw Error('15 MB 이하의 이미지 파일을 선택하세요.');
    let img;
    try{img=await createImageBitmap(file)}catch{throw Error('이미지를 읽을 수 없습니다. 다른 파일을 선택하세요.')}
    try{
      if(!img.width||!img.height||img.width*img.height>48000000)throw Error('4,800만 화소 이하의 사진을 선택하세요.');
      const patch=key==='patch',canvas=document.createElement('canvas');
      const ctx=canvas.getContext('2d');
      let scale=Math.min(1,(patch?512:1600)/Math.max(img.width,img.height));
      for(let i=0;i<8;i++,scale*=.8){
        canvas.width=Math.max(1,Math.round(img.width*scale));
        canvas.height=Math.max(1,Math.round(img.height*scale));
        ctx.imageSmoothingQuality='high';
        ctx.drawImage(img,0,0,canvas.width,canvas.height);
        // Canvas re-encoding drops EXIF data and preserves transparent patch edges.
        let src=canvas.toDataURL('image/webp',patch ? .96 : .87);
        if(!patch&&src.startsWith('data:image/png'))src=canvas.toDataURL('image/jpeg',.87);
        if(src.startsWith('data:image/')&&src.length<=Model.artLimits[key])return src;
      }
      throw Error('저장할 수 있도록 이미지 크기를 줄인 뒤 다시 선택하세요.');
    }finally{img.close()}
  }
  function visual(a={}){
    if(!a.photo&&!a.patch)return globe();
    return `<div class="hero-art${a.photo?' with-photo':''}">
      ${a.photo?`<img class="hero-photo" alt="대표 사진" src="${E(a.photo)}" style="object-position:50% ${a.position??50}%">`:''}
      ${a.patch?`<img class="hero-patch" alt="미션 패치" src="${E(a.patch)}">`:''}</div>`;
  }
  function panel(){
    return `<div class="art-panel">
      <div class="art-preview"><div class="art-demo"></div><div class="art-caption"><small>PROJECT</small><strong></strong></div></div>
      <div class="art-controls">${Object.entries(labels).map(([k,label])=>`<div class="art-row">
        ${ic(k==='photo'?'picture':'badge')}<b>${label}</b>
        <input type="file" id="art-${k}" aria-label="${label} 파일" accept="image/jpeg,image/png,image/webp" hidden>
        <button type="button" class="tiny" data-pick="${k}"></button>
        <button type="button" class="tiny flat danger" data-clear="${k}" aria-label="${label} 제거" hidden>제거</button>
      </div>`).join('')}</div>
      <div class="art-position" hidden><label><span>사진 세로 위치</span>위<input type="range" min="0" max="100" value="50" aria-label="사진 세로 위치">아래</label></div>
      <div class="muted" role="status">JPG, PNG, WebP · 각 15 MB 이하 · 두 이미지를 함께 표시할 수 있습니다.</div>
    </div>`;
  }
  function bind(project){
    const box=$('.art-panel',modal),form=box.closest('form'),title=form.elements.namedItem('name');
    const draft={...project.artwork},pos=$('input[type=range]',box),status=$('[role=status]',box),hint=status.textContent;
    const submit=$('footer .primary',form);
    let busy=false;
    function caption(){$('.art-caption strong',box).textContent=title?.value.trim()||project.name||'새 프로젝트'}
    function redraw(){
      $('.art-demo',box).innerHTML=visual(draft);
      $('.art-position',box).hidden=!draft.photo;
      pos.value=draft.position??50;
      for(const k in labels){
        const pick=$('[data-pick="'+k+'"]',box);
        pick.textContent=draft[k]?'변경':'추가';
        pick.setAttribute('aria-label',labels[k]+' '+pick.textContent);
        $('[data-clear="'+k+'"]',box).hidden=!draft[k];
      }
    }
    function lock(on){
      busy=submit.disabled=on;
      for(const b of $$('button,input',box))b.disabled=on;
      status.textContent=on?'이미지를 준비하고 있습니다.':hint;
    }
    title?.addEventListener('input',caption);
    pos.oninput=()=>{draft.position=Number(pos.value);$('.hero-photo',box).style.objectPosition='50% '+pos.value+'%'};
    for(const k in labels){
      const file=$('#art-'+k,box);
      $('[data-pick="'+k+'"]',box).onclick=()=>file.click();
      $('[data-clear="'+k+'"]',box).onclick=()=>{
        delete draft[k];if(k==='photo')delete draft.position;
        $('#error',form).hidden=true;redraw();
      };
      file.onchange=async()=>{
        const selected=file.files[0];file.value='';
        if(!selected||busy)return;
        lock(true);$('#error',form).hidden=true;
        try{
          draft[k]=await prepare(selected,k);
          if(k==='photo')draft.position=50;
          redraw();
        }catch(e){if(box.isConnected&&modal.open)fail(e)}
        finally{lock(false)}
      };
    }
    caption();redraw();
    return project=>{
      if(busy)throw Error('이미지를 준비하고 있습니다.');
      if(draft.photo||draft.patch)project.artwork={...draft};
      else delete project.artwork;
    };
  }
  function edit(){
    show('프로젝트 이미지',panel(),'저장',()=>commit(apply,'프로젝트 이미지를 저장했습니다.'),'wide');
    const apply=bind(p);
  }
  return {panel,bind,visual,edit};
})();
