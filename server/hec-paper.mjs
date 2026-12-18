import {questionStemKey} from './question-text.mjs';

// HEC NSCT 2027, §§2 and 3 and Appendices B–K. The paper reports
// separate sections; 75/25 targets are rounded to whole equal-mark items.
export const hecCore = [
  ['prog','Programming Fundamentals'], ['oop','Object Oriented Programming'],
  ['db','Database Systems'], ['ds','Data Structures'],
  ['cyber','Information Security'], ['ai','Artificial Intelligence'],
  ['net','Computer Networks'], ['se','Software Engineering'],
  ['os','Operating Systems'], ['algo','Analysis of Algorithms'],
].map(([id,name])=>({id,name}));

export const hecProgrammes = Object.fromEntries([
  ['CS','Computer Science', [['automata','Theory of Automata & Formal Languages'],['arch','Computer Architecture'],['pdc','Parallel & Distributed Computing']]],
  ['SE','Software Engineering', [['construction','Software Construction & Development'],['quality','Software Quality Engineering'],['requirements','Software Requirement Engineering']]],
  ['AI','Artificial Intelligence', [['ml','Machine Learning'],['deep','Artificial Neural Networks & Deep Learning'],['nlp','Natural Language Processing']]],
  ['DS','Data Science', [['mining','Data Mining'],['viz','Data Visualization'],['bigdata','Big Data Analytics']]],
  ['CY','Cyber Security', [['networksecurity','Network Security'],['securedev','Secure Software Design and Development'],['forensics','Digital Forensics']]],
  ['BI','Bioinformatics', [['evolution','Evolutionary Biology'],['bioinformatics','Intro to Bioinformatics & Computational Biology'],['genetics','Fundamentals of Genetics']]],
  ['ISY','Information Systems', [['sysanalysis','System Analysis'],['erp','Enterprise Resource Planning Systems'],['mis','Management of Information Systems']]],
  ['MG','Multimedia and Gaming', [['multimedia','Mobile Multimedia'],['games','Game Design and Development'],['videoproduction','Video Production Techniques']]],
  ['IT','Information Technology', [['webtech','Web Technologies'],['dba','DB Administration & Management'],['sysadmin','System & Network Administration']]],
  ['CE','Computer Engineering', [['logic','Digital Logic Design'],['arch','Computer Architecture'],['signals','Signals & Systems']]],
].map(([code,name,courses])=>[code,{code,name,courses:courses.map(([id,name])=>({id,name}))}]));

export const hecFormat = {minSize:50,maxSize:70,durationMinutes:120,writingMinutes:30};

export const practiceExtensions = [
  ...new Map([...hecCore,...Object.values(hecProgrammes).flatMap(p=>p.courses)]
    .map(s=>[s.id,{...s,weight:10}])).values(),
];

export function fairHecOptions(question) {
  if (!Array.isArray(question.options) || question.options.length!==4 ||
      question.options.some(o=>typeof o!=='string' || !o.trim())) return false;
  if (!Number.isInteger(question.correct) || question.correct<0 || question.correct>3) return false;
  const normalized = question.options.map(o=>o.trim().toLowerCase().replace(/\s+/g,' '));
  if (new Set(normalized).size!==4 || normalized.some(o=>/\b(?:all|none|both) (?:of )?(?:the )?above\b/.test(o))) return false;
  const lengths = normalized.map(o=>o.length);
  const correct = lengths[question.correct];
  const distractors = lengths.filter((_,i)=>i!==question.correct).sort((a,b)=>a-b);
  const longest = distractors[2], shortest = distractors[0];
  // Reject a correct answer that visibly sticks out at either extreme,
  // while allowing natural sentence/number variation among close choices.
  return !(correct>longest && correct-longest>=7 && correct>longest*1.25 ||
    correct<shortest && shortest-correct>=7 && correct<shortest*.8);
}

export function questionFamily(q) {
  return typeof q.family==='string' && q.family.trim() ? 'family:'+q.family.trim() : 'item:'+q.id;
}

export const independentCount = pool => new Set(pool.map(questionFamily)).size;

export function hecPools(bank) {
  const pools = new Map();
  const seen = new Map();
  const familyOwners = new Map();
  for (const q of bank) {
    if (!fairHecOptions(q) || typeof q.stem!=='string' ||
      !Array.isArray(q.explanations) || q.explanations.length!==4) continue;
    if (!pools.has(q.subject)) { pools.set(q.subject,[]); seen.set(q.subject,new Set()); }
    const stem = questionStemKey(q.stem);
    if (!stem || seen.get(q.subject).has(stem)) continue;
    const key=questionFamily(q);
    if (familyOwners.has(key) && familyOwners.get(key)!==q.subject) continue;
    familyOwners.set(key,q.subject);
    seen.get(q.subject).add(stem);
    pools.get(q.subject).push(q);
  }
  return pools;
}

function allocations(courses,n,offset) {
  return courses.map((c,i)=>({...c,count:Math.floor(n/courses.length)+
    ((i-offset+courses.length)%courses.length < n%courses.length ? 1:0)}));
}

export function hecPlan(size,programme,randomCoreOffset=0,randomDomainOffset=0) {
  const domain=Math.round(size*.25);
  let start=0;
  return [
    {id:'core',label:'Section I · Computing Core', entries:allocations(hecCore,size-domain,randomCoreOffset)},
    {id:'domain',label:'Section II · Programme Domain', entries:allocations(hecProgrammes[programme].courses,domain,randomDomainOffset)}
  ].map(({entries,...s})=>{
    const sectionStart=start;
    const courses=entries.map(c=>{
      const row={...c,start}; start+=c.count; return row;
    });
    return {...s,start:sectionStart,count:start-sectionStart,courses};
  });
}

export function hecMetadata(bank) {
  const pools = hecPools(bank);
  const availableCourse = c=>({...c,count:independentCount(pools.get(c.id) || [])});
  const core=hecCore.map(availableCourse);
  const coreCapacity=Math.min(...core.map(c=>c.count))*core.length;
  return {...hecFormat,core,programmes:Object.values(hecProgrammes).map(p=>{
    const courses=p.courses.map(availableCourse);
    const domainCapacity=Math.min(...courses.map(c=>c.count))*courses.length;
    let maxSupportedSize=null;
    for (let size=hecFormat.minSize;size<=hecFormat.maxSize;size++) {
      const domain=Math.round(size*.25);
      if (domain<=domainCapacity && size-domain<=coreCapacity) maxSupportedSize=size;
    }
    return {...p,courses,maxSupportedSize,available:maxSupportedSize===hecFormat.maxSize};
  })};
}
