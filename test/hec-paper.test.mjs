import test from 'node:test';
import assert from 'node:assert/strict';
import {generate,present,record} from '../server/papers.mjs';
import {fairHecOptions,hecCore,hecMetadata,hecProgrammes} from '../server/hec-paper.mjs';

const topics = [...new Set([...hecCore,...Object.values(hecProgrammes).flatMap(p=>p.courses)].map(x=>x.id))];
const options = ['Option A','Option B','Option C','Option D'];
const fixture = Object.fromEntries(topics.map(subject=>[subject,Array.from({length:12},(_,i)=>({
  id:subject+'-'+i,subject,stem:subject+' test question '+i,options,correct:i%4,
  explanations:['First','Second','Third','Fourth'],
}))]));
const bank = Object.values(fixture).flat();

test('HEC papers follow the 75/25 round-to-item split in ordered course blocks',()=> {
  for (const programme of Object.keys(hecProgrammes)) {
    for (let size=50;size<=70;size++) {
      const paper=generate({paperType:'hec',programme,size},bank,{});
      const {sections,questions}=present(paper);
      assert.equal(paper.mode,'exam');
      assert.equal(paper.programme,programme);
      assert.equal(Date.parse(paper.deadlineAt)-Date.parse(paper.createdAt),120*60_000);
      assert.equal(sections[1].count,Math.round(size/4));
      assert.equal(sections[0].count,size-sections[1].count);
      assert.equal(sections[0].start,0);
      assert.equal(sections[1].start,sections[0].count);
      assert.equal(sections[1].start+sections[1].count,size);
      assert.deepEqual(sections[0].courses.map(c=>c.id),hecCore.map(c=>c.id));
      assert.deepEqual(sections[1].courses.map(c=>c.id),hecProgrammes[programme].courses.map(c=>c.id));
      assert.equal(questions.length,size);
      assert.equal(new Set(paper.questions.map(q=>q.key)).size,size);
      for (const section of sections) {
        const courseCounts=section.courses.map(c=>c.count);
        assert(Math.max(...courseCounts)-Math.min(...courseCounts)<=1);
        for (const course of section.courses) {
          assert(questions.slice(course.start,course.start+course.count)
            .every(q=>q.subject===course.id && q.section===section.id && !('correct' in q)));
        }
      }
      for (const q of paper.questions) {
        const original=bank.find(x=>x.id===q.key);
        assert.equal(q.options[q.correct],original.options[original.correct]);
      }
    }
  }
});

test('HEC random length stays between 50 and 70; unsupported, shallow, and invalid requests fail',()=>{
  for(let i=0;i<15;i++) {
    const paper=generate({paperType:'hec',programme:'cs'},bank,{});
    assert(paper.size>=50 && paper.size<=70);
  }
  assert.throws(()=>generate({paperType:'hec',programme:'constructor'},bank,{}),e=>e.status===400);
  assert.throws(()=>generate({paperType:'hec',programme:'CS',size:75},bank,{}),e=>e.status===400);
  const shallow=bank.filter(q=>q.subject!=='pdc');
  const metadata=hecMetadata(shallow);
  assert.equal(metadata.programmes.find(p=>p.code==='CS').available,false);
  assert.equal(metadata.programmes.find(p=>p.code==='SE').available,true);
  const usage={};
  assert.throws(()=>generate({paperType:'hec',programme:'CS'},shallow,usage),e=>e.status===422);
  assert.deepEqual(usage,{});
});

test('HEC timed exam hides keys before submit, permits blanks, and splits the result',()=>{
  const paper=generate({paperType:'hec',programme:'CS',size:60},bank,{});
  record(paper,'answer',{index:0,choice:paper.questions[0].correct});
  assert.equal(present(paper).score,null);
  const i=paper.sections[1].start;
  record(paper,'answer',{index:i,choice:paper.questions[i].correct});
  paper.deadlineAt='2000-01-01T00:00:00.000Z';
  assert.throws(()=>record(paper,'answer',{index:1,choice:0}),e=>e.status===409);
  record(paper,'finish',{});
  const result=present(paper);
  assert.equal(result.score,2);
  assert.equal(result.answered,2);
  assert.equal(result.sections[0].score,1);
  assert.equal(result.sections[1].score,1);
  assert.equal(result.sections[0].courses[0].score,1);
  assert.equal(result.sections[1].courses[0].score,1);
  assert(result.questions.every(q=>Number.isInteger(q.correct)));
});

test('HEC answer-length filter rejects conspicuous correct choices and non-exclusive choices',()=>{
  assert(fairHecOptions({options:['Blue','Teal','Aqua','Pink'],correct:0}));
  assert(!fairHecOptions({options:['Blue','Teal','Aqua','Clearly a much longer correct option'],correct:3}));
  assert(!fairHecOptions({options:['Blue','Teal','All of the above','Pink'],correct:3}));
  assert(!fairHecOptions({options:['Blue',' blue ','Aqua','Pink'],correct:3}));
});

test('distinct HEC concepts determine capacity and same-family variants are not repeated',()=>{
  const tagged = bank.map(q=>q.subject==='pdc' ? {...q,
    family:'pdc-pair-'+Math.floor(Number(q.id.split('-').at(-1))/2)} : q);
  const available=hecMetadata(tagged).programmes.find(p=>p.code==='CS');
  assert.equal(available.courses.find(c=>c.id==='pdc').count,6);
  assert.equal(available.maxSupportedSize,70);
  const idMap=new Map(tagged.map(q=>[q.id,q]));
  const paper=generate({paperType:'hec',programme:'CS',size:70},tagged,{});
  const names=paper.questions.filter(q=>q.subject==='pdc').map(q=>idMap.get(q.key).family);
  assert.equal(new Set(names).size,6);
  const shallow=tagged.filter(q=>q.family!=='pdc-pair-0');
  const limited=hecMetadata(shallow).programmes.find(p=>p.code==='CS');
  assert.equal(limited.available,false);
  assert.equal(limited.maxSupportedSize,61);
  assert.throws(()=>generate({paperType:'hec',programme:'CS',size:70},shallow,{}),e=>e.status===422);
});
