import {test} from 'node:test';
import assert from 'node:assert/strict';
import M from '../ui/model.js';
import D from '../ui/discovery.js';
import H from '../ui/harvest.js';

const project=()=>M.blank('Space Launch System');
const config={terms:'Space Launch System\nSLS\nsls',start:'2005',end:'2026'};
const item=(k,title='Space Launch System',abstract='')=>({id:String(20100001000+k),code:'Report '+k,title,abstract});
const record=x=>({...M.record(x.code,x.title),ntrs:x.id,abstract:x.abstract});
const page=(items,total=items.length)=>({items,total});
const wrap=p=>({schema:M.fmt,projects:[p]});

test('Images are optional and stay in the JSON backup, never as external URLs',()=>{
  const p=project();M.check(wrap(p));
  const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  p.artwork={photo:image,patch:image,position:40};
  assert.deepEqual(M.check(JSON.parse(JSON.stringify(wrap(p)))).projects[0].artwork,p.artwork);
  for(const a of [{photo:'https://example.com/a.png'},{patch:'data:image/svg+xml;base64,PHN2Zy8+'},{patch:image+'a'.repeat(M.artLimits.patch)},{position:101},{position:'2'},{other:'x'},null]){
    p.artwork=a;assert.throws(()=>M.check(wrap(p)));
  }
});

test('Exact phrases, date validation and deduplicated multi-page search',async()=>{
  const p=project(),job=new H.Job(p,config);
  assert.throws(()=>new H.Job(p,{terms:' "" '}));
  assert.throws(()=>new H.Job(p,{...config,start:'2030'}));
  const requests=[];
  const run=async f=>{
    requests.push(f);
    return f.q==='"SLS"'?page([item(1),item(3)]):f.from?page([item(2)],2):page([item(1)],2);
  };
  while(!job.done)await job.step(run);
  assert.deepEqual(requests.map(f=>[f.q,f.from]),[['"Space Launch System"',0],['"Space Launch System"',1],['"SLS"',0]]);
  assert.equal(requests[0].start,'2005-01-01');assert.equal(requests[0].end,'2026-12-31');
  assert.equal(job.rows.size,3);assert.equal(job.duplicates,1);assert.equal(job.warnings.size,0);
  assert.deepEqual(job.rows.get(item(1).id).terms,['Space Launch System','SLS']);
  assert.equal(D.idOf('https://ntrs.nasa.gov/citations/98133477574474'),'98133477574474');
});

test('Failures and empty pages leave the cursor and partial records intact',async()=>{
  const p=project(),job=new H.Job(p,{terms:'SLS'});
  await job.step(async()=>page([item(1)],2));
  assert.equal(job.automatic(p).size,0);
  await assert.rejects(()=>job.step(async()=>{throw Error('network')}));
  await assert.rejects(()=>job.step(async()=>page([],2)));
  assert.equal(job.rows.size,1);assert.equal(job.queue[0].from,1);
  await job.step(async f=>{assert.equal(f.from,1);return page([item(2)],2)});
  assert.ok(job.done);assert.equal(job.rows.size,2);
});

test('Large windows split into contiguous date ranges and disclose incomplete coverage',async()=>{
  const job=new H.Job(project(),{terms:'SLS'});
  await job.step(async()=>page([item(1)],10001));
  const [a,b]=job.queue;
  assert.equal(a.start,'');assert.equal(b.end,'');
  assert.equal(Date.parse(b.start)-Date.parse(a.end),86400000);
  await job.step(async()=>page([item(1),item(2)]));
  await job.step(async()=>page([item(3)]));
  assert.ok(job.done);assert.equal(job.rows.size,3);assert.ok(job.warnings.size>=2);
});

test('Only explicit project evidence enters the register automatically',async()=>{
  const p=project(),job=new H.Job(p,{terms:'SLS'});
  const data=[item(1),item(2,'Overview','Compared with the Space Launch System, the design changed.'),
    item(3,'Selective laser sintering (SLS)'),item(4,'Study','The Space Launch System is also mentioned.'),
    item(5,'Investigation','This work was funded by the Space Launch System project.'),
    {...item(6,'Study'),projectNames:['Space Launch System']},item(7,'Other mission'),
    item(8,'Space Launch System','This study is unrelated to the Space Launch System.')];
  await job.step(async()=>page(data));
  assert.deepEqual([...job.automatic(p)],[1,5,6].map(k=>item(k).id));
  assert.equal(job.rows.get(item(2).id).group,'mention');
  assert.equal(job.register(p,new Set(job.rows.keys()),record,'2026-12-13',true),3);
  assert.equal(job.automatic(p).size,0);
  assert.ok(p.docs.every(d=>d.projectIndex.role==='관련 자료'&&d.projectIndex.proof.startsWith('자동 수집')));
  const preserved=structuredClone(p.docs);
  assert.equal(job.register(p,new Set(job.rows.keys()),record,'2026-12-13'),5);
  assert.deepEqual(p.docs.slice(-3),preserved);
  assert.equal(p.docs[0].projectIndex.role,'비교·참조');M.check(wrap(p));
  assert.throws(()=>job.register(project(),new Set(),record,'2026-12-13'));
});

test('Manual-only mode, legacy documents and distinct IDs sharing a report number',async()=>{
  const p=project(),job=new H.Job(p,{terms:'SLS',auto:false});
  p.docs=[M.record('Report 1','Existing'),record(item(2))];
  const third={...item(3),code:item(2).code};
  await job.step(async()=>page([item(1),item(2),third]));
  assert.equal(job.automatic(p).size,0);
  assert.equal(job.register(p,new Set(job.rows.keys()),record,'2026-12-13'),1);
  assert.equal(p.docs[0].ntrs,third.id);assert.equal(p.docs[1].title,'Existing');
});

test('Public texts are optional and deduplicated, only review evidence survives',async()=>{
  const p=project(),entry={...item(9,'Study'),textAvailable:true};
  const job=new H.Job(p,{...config,includeText:true});
  let texts=0;
  const request=async f=>{
    if(!f.includeText)return page([entry,item(10,'Other')]);
    texts++;assert.equal(f.q,entry.id);
    return {...page([entry]),fulltext:'This work was funded by the Space Launch System project.'+' '.repeat(3)+'x'.repeat(150)+'END_OF_TEXT'};
  };
  await job.step(request);await job.step(request);
  assert.equal(job.automatic(p).size,0);assert.equal(texts,0);
  await job.step(request);
  assert.equal(job.read,1);assert.equal(texts,1);assert.ok(job.done);
  assert.equal(job.automatic(p).size,1);
  assert.ok(!JSON.stringify([...job.rows.values()]).includes('END_OF_TEXT'));
  const offline=new H.Job(p,config);
  while(!offline.done)await offline.step(request);
  assert.equal(texts,1);
});
