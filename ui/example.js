// Selected NTRS public metadata for the optional offline example, 2026-12-12.
const exampleIndex=[
 {
  "id": "20070002810",
  "title": "Systems Integration Processes for NASA Ares I Crew Launch Vehicle",
  "date": "2006-01-01",
  "author": "Taylor, James L. · Reuter, James L. · Sexton, Jeffrey D.",
  "code": "NTRS 20070002810",
  "pdf": true,
  "type": "CONFERENCE_PAPER"
 },
 {
  "id": "20070036792",
  "title": "Ares I Crew Launch Vehicle Project: Forward Plan to Preliminary Design Review",
  "date": "2007-09-18",
  "author": "Dumbacher, Daniel L. · Reuter, James L.",
  "code": "NTRS 20070036792",
  "pdf": true,
  "type": "EXTENDED_ABSTRACT"
 },
 {
  "id": "20080018962",
  "title": "The Next Giant Leap: NASA's Ares Launch Vehicles Overview",
  "date": "2007-11-30",
  "author": "Cook, Stephen A. · Vanhooser, Teresa",
  "code": "IEEEAC Paper 1555, Version 4",
  "pdf": true,
  "type": "CONFERENCE_PAPER"
 },
 {
  "id": "20080037300",
  "title": "Materials, Processes and Manufacturing in Ares 1 Upper Stage: Integration with Systems Design and Development",
  "date": "2008-06-23",
  "author": "Bhat, Biliyar N.",
  "code": "NTRS 20080037300",
  "pdf": true,
  "type": "CONFERENCE_PAPER"
 },
 {
  "id": "20090001284",
  "title": "Ares I-X Flight Test--The Future Begins Here",
  "date": "2007-05-14",
  "author": "Davis, Stephan R. · Tuma, Margaret L. · Heitzman, Keith",
  "code": "NTRS 20090001284",
  "pdf": true,
  "type": "CONFERENCE_PAPER"
 },
 {
  "id": "20090008542",
  "title": "Engineering America's Future in Space: Systems Engineering Innovations for Sustainable Exploration",
  "date": "2008-09-09",
  "author": "Dumbacher, Daniel L. · Jones, Carl P.",
  "code": "MSFC-2058",
  "pdf": true,
  "type": "EXTENDED_ABSTRACT"
 },
 {
  "id": "20090014081",
  "title": "Refining the Ares V Design to Carry Out NASA's Exploration Initiative",
  "date": "2008-09-29",
  "author": "Creech, Steve",
  "code": "MSFC-2065",
  "pdf": true,
  "type": "CONFERENCE_PAPER"
 },
 {
  "id": "20090028670",
  "title": "The First Year in Review: NASA's Ares I Crew Launch Vehicle and Ares V Cargo Launch Vehicle",
  "date": "2007-07-07",
  "author": "Dumbacher, Daniel L. · Reuter, James L.",
  "code": "MSFC-416",
  "pdf": true,
  "type": "CONFERENCE_PAPER"
 },
 {
  "id": "20100023397",
  "abstract": "… two scenarios from the NASA Ares I project",
  "funding": ["WBS 136905.02.07.04.03"],
  "title": "Probabilistic Design Analysis (PDA) Approach to Determine the Probability of Cross-System Failures for a Space Launch Vehicle",
  "date": "2010-06-07",
  "author": "Shih, Ann T. · Lo, Yunnhon · Ward, Natalie C.",
  "code": "NF1676L-9383",
  "pdf": true,
  "type": "CONFERENCE_PAPER"
 },
 {
  "id": "20100024112",
  "title": "Constellation's First Flight Test: Ares I-X",
  "date": "2010-05-03",
  "author": "Davis, Stephan R. · Askins, Bruce R.",
  "code": "M10-0071",
  "pdf": true,
  "type": "CONFERENCE_PAPER"
 },
 {
  "id": "20100032020",
  "title": "Ares I-X: First Flight of a New Era",
  "date": "2010-07-25",
  "author": "Davis, Stephen R. · Askins, Bruce R.",
  "code": "M10-0070",
  "pdf": true,
  "type": "EXTENDED_ABSTRACT"
 },
 {
  "id": "20110016430",
  "title": "ARES I Upper Stage Subsystems Design and Development",
  "date": "2011-10-03",
  "author": "Frate, David T. · Senick, Paul F. · Tolbert, Carol M.",
  "code": "IAC-11-D2.3.2",
  "pdf": true,
  "type": "CONFERENCE_PAPER"
 },
 {
  "id": "20120014522",
  "title": "Constellation Program Human-System Integration Requirements",
  "date": "2010-11-19",
  "author": "Dory, Jonathan",
  "code": "CxP 70024",
  "pdf": true,
  "type": "OTHER"
 },
 {
  "id": "20120015782",
  "title": "Best Practices from the Design and Development of the Ares I Launch Vehicle Roll and Reaction Control Systems",
  "date": "2012-07-30",
  "author": "Butt, Adam · Paseur, Lila F. · Pitts, Hank M.",
  "code": "M12-1979",
  "pdf": true,
  "type": "CONFERENCE_PAPER"
 }
];
function example(){
  const {record,blank,uid}=Model;
  const p=blank('Ares I');
  Object.assign(p,{org:'NASA',program:'Constellation Program',sample:true,summary:'유인 발사체의 시스템 요구사항과 설계 검토 이력을 추적합니다.'});
  const n=id=>'https://ntrs.nasa.gov/citations/'+id;
  const fy='https://www.nasa.gov/wp-content/uploads/2023/10/291255main-nasa-fy08-performance-and-accountability-report.pdf#page=218';
  const audit='https://oig.nasa.gov/wp-content/uploads/2024/06/ig-09-016.pdf#page=3';
  const ix='Ares I-X', a='Ares I';
  p.stages=[
    ['srr','SRR','시스템 요구사항 검토','2006-12-19',a,'검토 결과와 후속 계획을 관리위원회에서 수용한 날. 별도 회고 자료는 검토 문서 49건을 언급합니다. 전체 목록은 미확인입니다.',n(20070036792)],
    ['sdr','SDR','시스템 정의 검토','2007-10-30',a,'9월 검토를 거쳐 위원회에서 PDR 진행을 승인한 날. NASA FY 2008 성과보고서 7CS3 참조.',fy],
    ['cdr','CDR','상세설계 검토','2008-07-31',ix,'시험비행체 통합 CDR이 7월에 마무리되었습니다. Ares I 본체의 CDR과 구분합니다.',n(20090014081),true],
    ['pdr','PDR','예비설계 검토','2008-09-30',a,'NASA FY 2008 성과보고서 7CS3에서 9월 완료를 확인했습니다. 당시 발행판과 실제 적용판은 구분합니다.',fy,true],
    ['flight','FT','개발 비행시험','2009-10-28',ix,'시험비행일입니다. 결과 보고서는 이듬해 발행됐습니다.',n(20100024112)]
  ].map(([id,code,title,date,target,note,source,month=false])=>({id,code,title,date,target,note,source,month,state:'완료'}));
  function add(id,code,title,kind,date,label,source,basis,events,scope=a){
    const d=record(code,title,kind,id?n(id):'',date,label);
    Object.assign(d,{ntrs:id?String(id):'',scope,events:events.split(' ').map(x=>({id:x,version:'',role:'관련 자료',proof:''}))});
    Object.assign(d.versions[0],{source,basis});p.docs.push(d);return d;
  }
  const hs=add(20120014522,'CxP 70024','Constellation Program Human-Systems Integration Requirements','요구사항','2010-11-19','Rev. E',n(20120014522),'2쪽 개정 이력에서 구판의 발행일을 확인했습니다. 이 링크에서 제공하는 원문은 E판입니다.','srr sdr pdr','Constellation');
  hs.versions.unshift(...[['Baseline','2006-12-15'],['Rev. A','2007-09-26'],['Change 001','2007-10-30'],['Rev. B','2008-03-03'],['Rev. C','2009-03-06'],['Rev. D','2009-12-11']].map(([label,date])=>({id:uid(),label,date,url:'',source:n(20120014522),basis:'Rev. E 2쪽 개정 이력에 기재된 판본입니다. 구판 원문 및 실제 적용 여부는 확인하지 못했습니다.',body:'',file:'',filename:''})));
  const srd=add(null,'CxP 72034','Ares I System Requirements Document','요구사항','2008-12-08','Rev. D',audit,'NASA OIG IG-09-016 3쪽 및 NTRS 20100023397 참고문헌 [5]에서 문서번호와 판본을 확인했습니다. 9월 PDR 적용판은 미확인입니다.','srr sdr pdr');
  const se=add(20070002810,'NTRS 20070002810','Systems Integration Processes for NASA Ares I Crew Launch Vehicle','학회논문','2006-01-01','',n(20070002810),'NTRS에 등록된 발행일을 사용했습니다. Figure 4에서 당시 계획한 검토 일정을 볼 수 있습니다.','srr sdr pdr');
  const forward=add(20070036792,'NTRS 20070036792','Ares I Crew Launch Vehicle Project: Forward Plan to Preliminary Design Review','발표 초록','2007-09-18','',n(20070036792),'SRR 후속 계획과 PDR 준비 사항을 설명합니다. 검토 회의록과 구분합니다.','srr pdr');
  const overview=add(20090028670,'MSFC-416','The First Year in Review: NASA’s Ares I Crew Launch Vehicle and Ares V Cargo Launch Vehicle','학회논문','2007-07-07','',n(20090028670),'SRR 검토 문서 49건의 근거 자료입니다. 문서 전체의 목록이 수록된 것은 아닙니다.','srr sdr');
  const tree=add(20080037300,'NTRS 20080037300','Materials, Processes and Manufacturing in Ares 1 Upper Stage: Integration with Systems Design and Development','학회논문','2008-06-23','',n(20080037300),'Figure 3의 문서 계층도는 프로그램, 체계, 구성품 사이의 요구사항 할당 구조를 보여 줍니다.','sdr pdr','Upper Stage');
  const card=add(null,'CxP 70000','Constellation Architecture Requirements Document','요구사항','','',n(20080037300),'Figure 3 및 본문에 명시된 상위 요구사항 문서. 원문과 판본을 추가 조사합니다.','srr sdr','Constellation');
  const erd=add(null,'USO-CLV-SE-25710','Upper Stage Element Requirements Document','요구사항','','',n(20080037300),'문서 계층도와 본문에서 식별했습니다.','sdr pdr','Upper Stage');
  const plan=add(20090008542,'MSFC-2058','Engineering America’s Future in Space: Systems Engineering Innovations for Sustainable Exploration','발표 초록','2008-09-09','',n(20090008542),'기술 검토의 목적과 검증 계획에 관한 설명입니다.','sdr pdr');
  const review=add(20090014081,'MSFC-2065','Refining the Ares V Design to Carry Out NASA’s Exploration Initiative','학회논문','2008-09-29','',n(20090014081),'Our Achievements 슬라이드에서 I-X CDR 및 I PDR의 완료 시점을 확인합니다.','cdr pdr','Ares V');
  const test=add(20100024112,'M10-0071','Constellation’s First Flight Test: Ares I-X','학회논문','2010-05-03','',n(20100024112),'비행시험 결과를 정리한 사후 자료입니다.','cdr flight',ix);
  const lessons=add(20100032020,'M10-0070','Ares I-X: First Flight of a New Era','발표 초록','2010-07-25','',n(20100032020),'시험 목표와 교훈을 정리한 사후 자료입니다.','flight',ix);
  const pda=add(20100023397,'NF1676L-9383','Probabilistic Design Analysis (PDA) Approach to Determine the Probability of Cross-System Failures for a Space Launch Vehicle','학회논문','2010-06-07','',n(20100023397),'참고문헌 [5], [6], [9]의 원문을 추적합니다.','pdr');
  const fmea=add(null,'CxP 72074','Ares I Integrated Failure Modes and Effects Analysis and Critical Items List','분석 보고서','2007-09-10','',n(20100023397),'참고문헌 [6]에서 확인한 서지 정보입니다.','sdr pdr');
  const vsad=add(null,'CxP 72291','Ares I Program Vehicle Systems Analysis Document','분석 보고서','2008-06-16','',n(20100023397),'참고문헌 [9]에서 확인한 서지 정보입니다.','pdr');
  for(const d of [test,lessons,pda])for(const e of d.events)e.role='사후 분석';
  for(const [from,to,type,note,source] of [
    [card,srd,'요구사항 할당','NASA OIG IG-09-016, 3쪽의 문서 간 흐름도',audit],
    [hs,srd,'요구사항 할당','문서 단위의 요구사항 관계입니다. E판이 D판에 적용되었다는 의미는 없습니다.',audit],
    [srd,erd,'요구사항 할당','Figure 3에서 다른 입력 문서들과 함께 하위 요구사항으로 전개됩니다.',n(20080037300)],
    [tree,erd,'참조','상단부 요구사항 문서번호를 본문에서 확인했습니다.',n(20080037300)],
    [tree,card,'참조','Figure 3 및 본문에 기재된 상위 문서',n(20080037300)],
    [pda,srd,'참조','참고문헌 [5] • Rev. D',n(20100023397)],
    [pda,fmea,'참조','참고문헌 [6]',n(20100023397)],
    [pda,vsad,'참조','참고문헌 [9]',n(20100023397)]
  ])p.edges.push({id:uid(),from:from.id,to:to.id,type,note,source});
  return p;
}
