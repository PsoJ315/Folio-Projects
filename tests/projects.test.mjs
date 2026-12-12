
import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {runInNewContext} from 'node:vm';
import M from '../ui/model.js';
function sample(){
  return runInNewContext(fs.readFileSync(new URL('../ui/example.js',import.meta.url),'utf8')+'\nexample()', {Model:M});
}
const wrap=p=>({schema:M.fmt,projects:[p]});
test('Public example, version history and PDR',()=>{
 const p=sample(); M.check(wrap(p));assert.equal(p.docs.length,15);assert.equal(p.edges.length,8);
 const hs=p.docs[0],s=p.stages.find(s=>s.id==='pdr'),x=M.at(hs,s);
 assert.equal(M.latest(hs).label,'Rev. E');assert.equal(x.v.label,'Rev. B');assert.equal(x.mode,'발행일 기준 후보');
 assert.ok(!M.at(p.docs[1],s).v);assert.ok(M.search(hs,'CXP-70024'));
});
test('Evidence and date must support a confirmed link',()=>{
 const p=sample(),d=p.docs[0],s=p.stages.find(s=>s.id==='pdr');
 const t=d.events.find(t=>t.id===s.id);t.role='적용 확인';
 assert.throws(()=>M.check(wrap(p))); t.version=M.latest(d).id;t.proof='Test';
 assert.throws(()=>M.check(wrap(p))); t.version=d.versions.find(v=>v.label==='Rev. B').id;
 M.check(wrap(p));assert.equal(M.at(d,s).mode,'적용 확인');
});
test('No orphan references, duplicate IDs or unsafe URLs on restore',()=>{
 const p=sample(),d=p.docs[0];d.versions[0].url='javascript:alert(0)';assert.throws(()=>M.check(wrap(p)));
 d.versions[0].url='';p.docs.push(d);assert.throws(()=>M.check(wrap(p)));
 p.docs.pop();p.docs.shift();assert.throws(()=>M.check(wrap(p)));
});
test('Separate catalog format and restored copy',()=>{
 const p=sample(),copy=M.fromFolio(M.toFolio(p));assert.equal(copy.length,p.docs.length);
 assert.equal(M.dup(p,copy[0]).code,'CxP 70024');
 assert.equal(M.latest(copy[0]).url,M.latest(p.docs[0]).url);
 assert.doesNotThrow(()=>M.check(JSON.parse(JSON.stringify(wrap({...M.blank(),docs:copy})))));
});
test('Undated records are never guessed to be in effect',()=>{
 const d=M.record('A','Test');assert.equal(M.at(d,{id:'s',date:'2008-12-31'}).v,undefined);
 d.versions.push({...d.versions[0],id:M.uid(),date:'2008-12-31',label:'A'});assert.equal(M.latest(d).label,'A');
});


