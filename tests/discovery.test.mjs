import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../ui/model.js';
import D from '../ui/discovery.js';

const entry={date:'2026-12-12',proof:'Acknowledgments, p. 4',source:'https://example.org/record',role:'관련 자료'};
const names=(s,projects=[])=>D.candidates(M.record('',s),projects).ranked.map(h=>h.name);

test('Parse NASA IDs, citation links and PDF links but not an arbitrary URL',()=>{
  for (const raw of ['20100023397','NTRS ID: 20100023397','https://ntrs.nasa.gov/citations/20100023397?source=local','https://ntrs.nasa.gov/api/citations/20100023397/downloads/20100023397.pdf'])
    assert.equal(D.idOf(raw),'20100023397');
  for(const raw of ['123','https://example.org/citations/20100023397','https://ntrs.nasa.gov.example.org/citations/20100023397'])assert.equal(D.idOf(raw),'');
});
test('Discover the project in the abstract even when the title does not mention it',()=>{
  const d=M.record('NF1676L-9383','Probabilistic Design Analysis');
  d.abstract='A comparison for two scenarios from the NASA Ares I project';
  const result=D.candidates(d,[],'Discussion of the Constellation Program.');
  assert.deepEqual(result.ranked.map(h=>h.name),['Ares I','Constellation Program']);
  assert.equal(result.ranked[0].evidence[0].label,'초록');
  assert.equal(result.ranked[1].evidence[0].label,'NTRS 본문');
  assert.equal(d.projectIndex,undefined);
});
test('Use token boundaries, prefer the exact variant and keep independent mentions',()=>{
  assert.deepEqual(names('Ares I-X and Ares I–X'),['Ares I-X']);
  assert.deepEqual(names('Ares I and Ares V'),['Ares I','Ares V']);
  assert.deepEqual(names('Artemis II'),['Artemis II']);
  assert.deepEqual(names('KSLV-II 누리호'),['KSLV-II']);
  assert.deepEqual(names('emissions on a next-generation space transportation system'),[]);
  assert.deepEqual(names('Ares I Crew Launch Vehicle Project: Forward Plan to Preliminary Design Review'),['Ares I']);
});
test('Index unfamiliar names, user-defined projects and aliases, preserving the excerpt',()=>{
  const p=M.blank('Blue Finch');
  assert.deepEqual(names('Work for the Blue Finch Project'),['Blue Finch']);
  assert.deepEqual(names('제주별빛 프로젝트의 과학 목표'),['제주별빛']);
  assert.deepEqual(names('A study using Blue Finch observations',[p]),['Blue Finch']);
  assert.deepEqual(names('Project Mercury'),['Mercury']);
  assert.deepEqual(names('JWST / James Webb Space Telescope'),['James Webb Space Telescope']);
  const d=M.record('','A general report');d.excerpt='Funded by the Blue Finch Project.';
  const h=D.candidates(d,[p]).ranked[0];
  assert.deepEqual(h.targets,[p.id]);assert.equal(h.evidence[0].label,'입력 발췌');
  assert.ok(h.evidence[0].excerpt.includes('Blue Finch'));
});
test('Match a shared funding number across the local catalog as a clue only',()=>{
  const p=M.blank('Project Nova'),d=M.record('','Remote sensing');
  p.docs.push(M.record('A','Another paper'));
  d.funding=['WBS 1234.56'];p.docs[0].funding=['WBS 1234.56'];
  const result=D.candidates(d,[p]);
  assert.equal(result.registered.length,0);
  assert.equal(result.ranked[0].evidence[0].label,'과제번호 일치');
  assert.equal(result.ranked[0].name,'Project Nova');
  d.funding=['WBS 1234.57'];assert.equal(D.candidates(d,[p]).ranked.length,0);
});
test('Index separate copies without leaking stage links, preserve originals and re-index without duplicates',()=>{
  const d=M.record('SRC-01','A shared paper'),p=M.blank('One'),other=M.blank('Two');
  d.events=[{id:'private-stage'}];d.note='Preserve note';d.ntrs='20100023397';
  const a=M.indexDocument(p,d,'',entry);
  const b=M.indexDocument(other,d,'',{...entry,role:'비교·참조'});
  assert.equal(a.events.length,0);assert.notEqual(a.id,b.id);
  assert.notEqual(a.versions[0].id,d.versions[0].id);assert.equal(d.events.length,1);
  assert.equal(D.candidates(d,[p,other]).registered.length,2);
  assert.equal(D.find(p,M.record('','X','보고서',D.nasaURL(d.ntrs))),a);
  assert.equal(D.find(p,M.record('NTRS 20100023398',d.title)),undefined);
  M.indexDocument(p,d,a.id,{...entry,role:'소속 연구'});
  assert.equal(p.docs.length,1);assert.equal(a.note,'Preserve note');
  assert.equal(a.projectIndex.role,'소속 연구');assert.equal(b.projectIndex.role,'비교·참조');
  assert.ok(M.search(b,'Acknowledgments'));
  const backup=JSON.parse(JSON.stringify({schema:M.fmt,projects:[p,other]}));
  assert.equal(M.check(backup).projects[1].docs[0].projectIndex.role,'비교·참조');
});
test('Reject incomplete evidence, invalid links, and malformed backup entries',()=>{
  const p=M.blank('One'),d=M.indexDocument(p,M.record('','Research'),'',entry);
  for(const part of [{proof:' '},{role:'guessed'},{source:'javascript:alert(1)'},{date:'2026-02-29'}]){
    d.projectIndex={...entry,...part};
    assert.throws(()=>M.check({schema:M.fmt,projects:[p]}));
  }
  delete d.projectIndex;assert.doesNotThrow(()=>M.check({schema:M.fmt,projects:[p]}));
});
