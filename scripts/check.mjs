import assert from 'node:assert/strict';
import legacy from '../data/bank.json' with {type:'json'};
import authored from '../data/hec-authored.json' with {type:'json'};
import {subjects,generate,quota,topicQuestionPool} from '../server/papers.mjs';
import {fairHecOptions,hecMetadata,practiceExtensions,questionFamily} from '../server/hec-paper.mjs';
import {readFile,access} from 'node:fs/promises';

import {curateLegacyQuestions} from '../server/bank-curation.mjs';

const bank=[...curateLegacyQuestions(legacy),...authored];
const ids=new Set(), authoredStems=new Set(), familySubjects=new Map();
const courseIds=new Set([...subjects,...practiceExtensions].map(s=>s.id));
for (const q of bank) {
  assert(typeof q.id==='string' && q.id.trim() && !ids.has(q.id),'Duplicate or invalid id '+q.id);
  ids.add(q.id);
  assert(courseIds.has(q.subject) && q.stem?.trim() && q.source?.trim(),q.id);
  assert.equal(q.options.length,4,q.id);
  assert.equal(q.explanations.length,4,q.id);
  assert([...q.options,...q.explanations].every(s=>typeof s==='string' && s.trim()),q.id);
  assert(Number.isInteger(q.correct) && q.correct>=0 && q.correct<4,q.id);
}
for (const q of authored) {
  const stem=q.stem.trim().toLowerCase().replace(/\s+/g,' ');
  assert(!authoredStems.has(stem),'Duplicate authored stem: '+q.id);
  authoredStems.add(stem);
  assert(fairHecOptions(q),'Invalid or conspicuous authored answer options: '+q.id);
  if (q.family) {
    const k=questionFamily(q);
    assert(!familySubjects.has(k) || familySubjects.get(k)===q.subject,'Question family spans courses: '+k);
    familySubjects.set(k,q.subject);
  }
}
let topicPapers=0, limitedTopicPapers=0, hecPapers=0;
for (const size of [10,20,50,100]) {
  for (const scope of [subjects,...[...new Map([...practiceExtensions,...subjects].map(s=>[s.id,s])).values()].map(s=>[s]),subjects.filter(s=>['db','ai','dsa'].includes(s.id))]) {
    const plan=quota(size,scope);
    const create=()=>generate({size,mode:'exam',subjects:scope.map(s=>s.id)},bank,{});
    if (plan.some(({id,count})=>topicQuestionPool(bank,id).length<count)) {
      assert.throws(create,e=>e.status===422);
      limitedTopicPapers++;
      continue;
    }
    const attempt=create();
    assert.equal(new Set(attempt.questions.map(q=>q.key)).size,size);
    for (const {id,count} of plan) assert.equal(attempt.questions.filter(q=>q.subject===id).length,count);
    topicPapers++;
  }
}
const metadata=hecMetadata(bank), index=new Map(bank.map(q=>[q.id,q]));
for (const code of ['CS','SE']) assert(metadata.programmes.find(p=>p.code===code)?.available,code+' must support the full HEC size range');
for (const {code,available} of metadata.programmes) {
  assert(available,code+' must support the full HEC size range');
  for (const size of Array.from({length:21},(_,i)=>50+i)) {
    const paper=generate({paperType:'hec',programme:code,size},bank,{});
    assert.equal(paper.questions.length,size);
    assert.equal(new Set(paper.questions.map(q=>questionFamily(index.get(q.key)))).size,size);
    assert.equal(paper.sections[1].count,Math.round(size*.25));
    for (const section of paper.sections) for (const course of section.courses) {
      const items=paper.questions.slice(course.start,course.start+course.count);
      assert(items.every(q=>q.subject===course.id && q.section===section.id));
    }
    hecPapers++;
  }
}
for (const file of ['../public/index.html','../public/app.js','../public/riphah.jpg','../public/portal.css','../db.sql']) await access(new URL(file,import.meta.url));
const client=await readFile(new URL('../public/app.js',import.meta.url),'utf8');
assert(!/DATABASE_URL|RESEND_API_KEY|AUTH_SECRET/.test(client));
console.log(bank.length+' bank entries ('+authored.length+' current HEC additions), '+topicPapers+' available topic configurations, '+limitedTopicPapers+' checked capacity limits, and '+hecPapers+' HEC configurations checked.');
