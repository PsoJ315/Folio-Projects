'use strict';
const IO=(()=>{
  const local=document.documentElement.hasAttribute('data-portable')===false;
  let conn,volatile=false,memory=null;
  async function post(path,body={}){
    let r;try{r=await fetch('/'+path,{method:'POST',headers:{'x-projects':'1'},body:body instanceof Blob?body:JSON.stringify(body)})}catch{throw Error('로컬 서버에 연결할 수 없습니다. 실행 창을 확인하세요.')}
    const data=await r.json();
    if(!r.ok)throw Object.assign(Error(data.error||'요청이 실패했습니다.'),{retryAfter:data.retryAfter});
    return data;
  }
  function db(){
    return new Promise((res,rej)=>{
      const r=indexedDB.open('folio-projects-1',1);
      r.onupgradeneeded=()=>{r.result.createObjectStore('records')};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)
    });
  }
  function get(key){return new Promise((res,rej)=>{
    const req=conn.transaction('records').objectStore('records').get(key);req.onsuccess=()=>res(req.result);req.onerror=()=>rej(req.error)
  })}
  function put(key,val,version){
    return new Promise((res,rej)=>{
      const tx=conn.transaction('records','readwrite'),store=tx.objectStore('records');let mismatch=false;
      if(version!==undefined){
        const req=store.get(key);req.onsuccess=()=>{if((req.result?.rev??0)!==version){mismatch=true;tx.abort()}else store.put(val,key)};
      }else store.put(val,key);
      tx.oncomplete=()=>res();tx.onabort=()=>rej(Error(mismatch?'다른 창에서 변경했습니다. 새로고침 후 다시 시도하세요.':'브라우저 저장 공간을 확인하세요.'))
    });
  }
  async function load(){
    if(local)return post('load');
    try{conn=await db()}catch{volatile=true;return memory}
    return get('state')
  }
  async function save(data){
    Model.check(data);
    if(local)return (await post('save',data)).rev;
    const next={...data,rev:data.rev+1};
    if(!volatile)await put('state',next,data.rev);else memory=next;
    return next.rev;
  }
  async function upload(file){
    if(file.size>104857600)throw Error('100 MB 이하의 PDF를 선택하세요.');
    if(local)return (await post('upload',file)).key;
    if(volatile)throw Error('이 환경에서는 PDF를 저장할 수 없습니다. 브라우저에서 파일을 여세요.');
    if(await file.slice(0,5).text()!=='%PDF-')throw Error('PDF 형식을 확인하세요.');
    const key=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))].map(i=>i.toString(16).padStart(2,'0')).join('');
    await put(key,file);return key;
  }
  async function openFile(key){
    const w=window.open('about:blank','_blank');if(!w)throw Error('PDF를 열려면 팝업을 허용하세요.');
    w.opener=null;
    try{
      if(local){if((await post('present',{key})).found){w.location.href='/pdf/'+key;return}}
      else if(!volatile){const f=await get(key);if(f){const u=URL.createObjectURL(new Blob([f],{type:'application/pdf'}));w.location.href=u;setTimeout(()=>URL.revokeObjectURL(u),300000);return}}
      throw Error('PDF 사본을 찾지 못했습니다. 판본 편집에서 다시 연결하세요.');
    }catch(e){w.close();throw e}
  }
  return {local,load,save,upload,openFile,post,get volatile(){return volatile}};
})();
