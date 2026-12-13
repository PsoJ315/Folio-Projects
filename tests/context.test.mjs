import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../ui/model.js';
import D from '../ui/discovery.js';
import samples from '../ui/lookup-examples.js';

const roman='Nancy Grace Roman Space Telescope';
const expected=['Mars 2020',roman,'STS-71',roman,'Mars 2020','Mars 2020','Shuttle-Mir',null];
const check=(title,abstract='',text='',projects=[])=>D.candidates({...M.record('',title),abstract},projects,text);
for(const [i,sample] of samples.entries()){
  test('Offline example R-0'+(i+1)+' uses document evidence without its ID',()=>{
    const {id,code,...metadata}=sample;
    const d={...M.record('',metadata.title),...metadata};
    const result=D.candidates(d,[]);
    assert.equal(result.ranked[0]?.name||null,expected[i]);
    if(!expected[i])assert.ok(result.reason);
    if(i===2)assert.equal(result.references.find(h=>h.name==='Shuttle-Mir')?.relation,'상위 사업');
    if(i===4)assert.equal(result.references.find(h=>h.name==='Mars Science Laboratory')?.relation,'탑재 제외');
    if(i===5)assert.equal(result.references.find(h=>h.name==='Mars Sample Return')?.relation,'향후 활용');
    if(i===6)assert.equal(result.ranked[0].relation,'ISS 1단계');
    assert.equal(d.projectIndex,undefined);
  });
}
test('Prefer a later statement of support to an earlier comparison in the same source',()=>{
  const result=check('Study','Compared with JWST. This research was supported by JWST.');
  const h=result.ranked[0], e=h.evidence[0];
  assert.equal(h.relation,'지원 명시');
  assert.equal(e.offset,e.excerpt.lastIndexOf('JWST'));
  assert.equal(h.evidence.length,2);
});
test('Repeating a background reference does not promote it',()=>{
  const result=check('Research update','New tools for future missions including Europa Clipper.', 'Europa Clipper mission. '.repeat(24));
  assert.equal(result.ranked.length,0);
  assert.equal(result.references[0].relation,'향후 활용');
  assert.ok(result.reason);
});
test('Distinguish heritage from mission data in English and Korean',()=>{
  const r=check('Observations','Data from JWST, successor to HST. Compared with Roman Space Telescope.');
  assert.deepEqual(r.ranked.map(h=>h.name),['James Webb Space Telescope']);
  assert.deepEqual(r.references.map(h=>h.relation).sort(),['기술 계승','비교·참조'].sort());
  const ko=check('관측 자료','JWST에서 관측했다. HST와 비교했다. 향후 다누리에서 활용할 예정이다.');
  assert.equal(ko.ranked.length,1);
  assert.equal(ko.references.length,2);
});
test('Abstain on generic guidance and preserve project-specific handbooks',()=>{
  const r=check('NASA Engineering Handbook','Agency-wide practice.','Project Management. The Solar Wind Project. Apollo 13 and JWST.');
  assert.equal(r.ranked.length,0);
  assert.equal(r.references.length,0);
  assert.equal(check('NASA JWST Operations Handbook').ranked[0].name,'James Webb Space Telescope');
  assert.equal(check('RST network traffic').ranked.length,0);
  assert.equal(check('RST WFI Handbook').ranked[0].name,roman);
});
test('Project grants, report prefixes, and aliases',()=>{
  const projectNames=D.projectNames([{type:'PROJECT',number:'WFIRST'},{type:'WBS',number:'333333'},{type:'PROJECT',number:'WFIRST'}]);
  assert.deepEqual(projectNames,['WFIRST']);
  const p=M.blank('WFIRST'),d=M.record('','Calibration');
  d.projectNames=projectNames;
  const h=D.candidates(d,[p]).ranked[0];
  assert.equal(h.name,roman);
  assert.deepEqual(h.targets,[p.id]);
  assert.equal(h.evidence[0].label,'NTRS 과제명');
  assert.ok(M.search(d,'WFIRST'));
  assert.equal(check('Calibration','See WFIRST-PROC-12345.').ranked[0].name,roman);
  assert.equal(check('WFIRST-UNKNOWN').ranked.length,0);
  assert.ok(D.relatedTerms('WFIRST').includes(roman));
  assert.ok(D.relatedTerms('Mars 2020').includes('MEDLI2'));
  assert.equal(check('MEDLI2').ranked.length,1);
  assert.equal(check('MEDLI').ranked[0].name,'Mars Science Laboratory');
  p.docs=[d];M.check({schema:M.fmt,projects:[p]});
  d.projectNames=[5];assert.throws(()=>M.check({schema:M.fmt,projects:[p]}));
});
test('Different NTRS IDs survive a shared title and report code',()=>{
  const p=M.blank('Research');
  const record=id=>({...M.record('A','Example'),ntrs:id});
  p.docs=[record('20170009078')];
  const b=record('20170009080');
  assert.equal(D.find(p,b),undefined);
  assert.equal(M.dup(p,b),undefined);
  assert.equal(M.dup(p,record('20170009078')),p.docs[0]);
});
test('Retain source when affiliation is denied for another mission',()=>{
  const r=check('Study','Data from JWST. This is unrelated to Mars 2020.');
  assert.deepEqual(r.ranked.map(h=>h.name),['James Webb Space Telescope']);
  assert.equal(r.references[0].relation,'소속 부정');
  const q=check('Data from MEDLI2 on Mars 2020, not MEDLI on MSL.');
  assert.deepEqual(q.ranked.map(h=>h.name),['Mars 2020']);
});
test('Do not merge separately registered instruments with the spacecraft',()=>{
  const p=M.blank('MEDLI2');
  const result=check('MEDLI2 thermal data','','',[p]);
  assert.deepEqual(result.ranked[0].targets,[p.id]);
  assert.equal(result.ranked[0].name,'MEDLI2');
});
