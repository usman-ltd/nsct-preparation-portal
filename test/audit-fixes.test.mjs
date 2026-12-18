import assert from 'node:assert/strict';
import test from 'node:test';
import imported from '../data/bank.json' with {type:'json'};
import latest from '../data/hec-authored.json' with {type:'json'};
import audit from '../data/legacy-audit.json' with {type:'json'};
import {curateLegacyQuestions} from '../server/bank-curation.mjs';
import {generate, present, record} from '../server/papers.mjs';
import {fairHecOptions,hecCore,hecProgrammes} from '../server/hec-paper.mjs';
import {PROMPT_SCENARIOS,promptBlockFor} from '../public/prompt-studio.js';

test('audited legacy grading is applied without rewriting the import', () => {
  const byId = new Map(curateLegacyQuestions(imported).map(q=>[q.id,q]));
  for (const [id,answer] of Object.entries({
    'prog-029':'2.5', 'prog-133':'Child', 'ps-092':'2.0', 'ps-144':'16',
    'ps-180':'0.25%', 'prog-093':'Apple-Orange', 'dsa-014':'10 seconds',
    'dsa-145':'There is a cycle in the graph.',
  })) {
    const q = byId.get(id);
    assert.equal(q.options[q.correct],answer);
    assert(fairHecOptions(q));
    const syntheticPool=[q,...Array.from({length:19},(_,i)=>({...q,id:'audit-'+i,stem:'Synthetic distinct item '+i}))];
    const paper=generate({size:20,subjects:[q.subject],mode:'learn'},syntheticPool,{});
    const index=paper.questions.findIndex(item=>item.key===id);
    const choice=paper.questions[index].options.indexOf(answer);
    assert.equal(present(paper).questions[index].correct,undefined);
    record(paper,'answer',{index,choice});
    assert.equal(present(paper).questions[index].correct,choice);
  }
  for(const id of audit.removed)assert(!byId.has(id));
  assert(!byId.get('prog-029').options.includes('2.500000'));
});

test('Bioinformatics papers only sample the corrected evolutionary biology pool', () => {
  const bank = [...curateLegacyQuestions(imported),...latest];
  const biology = latest.filter(q=>q.subject==='evolution');
  assert.equal(biology.length,17);
  assert.equal(biology.filter(q=>q.id.startsWith('hec27-evolution-bio-')).length,7);
  assert(biology.every(q=>!/(?:software|codebase|runtime coupling|deployment|refactor|deprecated API)/i.test(q.stem)));
  for (const size of [50,60,70]) {
    const paper=generate({paperType:'hec',programme:'BI',size},bank,{});
    assert.deepEqual(new Set(paper.questions.filter(q=>q.section==='domain').map(q=>q.subject)), new Set(['evolution','bioinformatics','genetics']));
    assert(paper.questions.filter(q=>q.subject==='evolution').every(q=>biology.some(b=>b.id===q.key)));
  }
});

test('each writing case has a medium-length prompt and case-specific editable blocks', () => {
  for (const scenario of PROMPT_SCENARIOS) {
    const words=scenario.context.trim().split(/\s+/).length;
    assert(words>=100 && words<=160);
    assert.equal(scenario.cues.length,6);
    for (let i=0;i<6;i++) {
      const block=promptBlockFor(scenario,i);
      assert(block.tip.includes(scenario.cues[i]));
      assert(block.text.includes('[Adapt this to the case:'));
    }
  }
});

test('topic papers reject repeats identified by displayed wording or question family', () => {
  const base=latest.find(q=>q.subject==='prog');
  const variants=Array.from({length:21},(_,i)=>({...base,id:'variant-'+i,stem:'Distinct prompt '+i,family:undefined}));
  // Ignore case, the source format label, and the final punctuation in identifying repeat stems.
  variants[1].stem='(Conceptual) DISTINCT PROMPT 0?';
  variants[2].family=variants[3].family='same-concept';
  assert.throws(()=>generate({size:20,subjects:['prog'],mode:'exam'},variants,{}),/too few distinct/);
  variants.push({...base,id:'variant-21',stem:'Final distinct prompt',family:undefined});
  const paper=generate({size:20,subjects:['prog'],mode:'exam'},variants,{});
  assert.equal(paper.questions.length,20);
  assert(paper.questions.filter(q=>q.key==='variant-0'||q.key==='variant-1').length===1);
  assert(paper.questions.filter(q=>q.key==='variant-2'||q.key==='variant-3').length===1);
});


test('every blueprint course receives additional variety and supports a short topic drill', () => {
  const bank = [...curateLegacyQuestions(imported),...latest];
  const newRows=latest.filter(q=>q.id.startsWith('hec27-audit-')||q.id.startsWith('hec27-add-coreai-'));
  const programmes=new Set([...hecCore,...Object.values(hecProgrammes).flatMap(p=>p.courses)].map(c=>c.id));
  for(const subject of programmes){
    assert(newRows.filter(q=>q.subject===subject).length>=3,subject);
    const drill=generate({size:10,subjects:[subject],mode:'learn'},bank,{});
    assert.equal(drill.questions.length,10);
    assert(drill.questions.every(q=>q.subject===subject));
  }
});
