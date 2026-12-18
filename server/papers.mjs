import { randomInt, randomUUID } from 'node:crypto';
import {hecFormat,hecCore,hecProgrammes,hecPlan,hecPools,practiceExtensions,fairHecOptions,questionFamily,independentCount} from './hec-paper.mjs';

export const subjects = [
  ['ps','Problem Solving & Analytical Skills',20], ['prog','Programming',10],
  ['dsa','Data Structures & Algorithms',10], ['db','Databases',10],
  ['se','Software Engineering',10], ['web','Web Development',10],
  ['net','Computer Networks & Cloud Computing',10], ['ai','AI, ML & Data Analytics',10],
  ['os','Operating Systems',5], ['cyber','Cyber Security',5]
].map(([id,name,weight]) => ({id,name,weight}));

export class RequestError extends Error {
  constructor(status,message) { super(message); this.status = status; }
}

export function shuffle(values) {
  const copy = [...values];
  for (let end = copy.length - 1; end > 0; end--) {
    const next = randomInt(end + 1);
    [copy[end],copy[next]] = [copy[next],copy[end]];
  }
  return copy;
}

export function quota(size, selected) {
  const total = selected.reduce((sum,s) => sum + s.weight,0);
  const rows = selected.map(s => ({id:s.id, count:Math.floor(size*s.weight/total), remainder:(size*s.weight)%total}));
  const left = size - rows.reduce((sum,s) => sum+s.count,0);
  for (const row of [...rows].sort((a,b) => b.remainder-a.remainder).slice(0,left)) row.count++;
  return rows;
}

export function balancedOptions(question) {
  const lengths=question.options.map(option=>option.trim().length);
  return Math.max(...lengths)-Math.min(...lengths)<=6;
}

const practiceSubjects = [...subjects,...practiceExtensions.filter(s=>!subjects.some(q=>q.id===s.id))];

const makeQuestion = (q,subject,section) => {
  const order = shuffle(q.options.map((_,i) => i));
  return {key:q.id,subject,stem:q.stem,options:order.map(i=>q.options[i]),correct:order.indexOf(q.correct),
    explanations:order.map(i=>q.explanations[i]),choice:null,...(section ? {section} : {})};
};

function uniqueFirst(pool,count,usage,{fallback=false,seen=new Set()}={}) {
  const ranked=shuffle(pool).sort((a,b)=>(usage[a.id] || 0)-(usage[b.id] || 0));
  const selected=[],dropped=[];
  for (const q of ranked) {
    const key=questionFamily(q);
    if (seen.has(key)) { dropped.push(q); continue; }
    selected.push(q);
    seen.add(key);
    if (selected.length===count) return selected;
  }
  return fallback ? [...selected,...dropped.slice(0,count-selected.length)] : selected;
}

function generateHec(body,bank,usage) {
  const programme=typeof body.programme==='string' ? body.programme.trim().toUpperCase() : '';
  if (body.includeWriting!==undefined && typeof body.includeWriting!=='boolean') throw new RequestError(400,'Choose Part A only or the full mock.');
  if (!Object.hasOwn(hecProgrammes,programme)) throw new RequestError(400,'Choose an HEC degree programme.');
  const {minSize,maxSize,durationMinutes}=hecFormat;
  const size=body.size ?? randomInt(minSize,maxSize+1);
  if (!Number.isInteger(size) || size<minSize || size>maxSize) throw new RequestError(400,'HEC-length papers must contain 50–70 questions.');
  const programmeCourses=hecProgrammes[programme].courses;
  const sections=hecPlan(size,programme,randomInt(hecCore.length),randomInt(programmeCourses.length));
  const pools=hecPools(bank);
  const courses=sections.flatMap(s=>s.courses);
  const shortage=courses.find(c=>independentCount(pools.get(c.id) || [])<c.count);
  if (shortage) throw new RequestError(422,`The HEC ${programme} mock is not yet available at this length. More suitable questions are needed for ${shortage.name}.`);
  const questions=[];
  const seen=new Set();
  for (const section of sections) for (const {id,count} of section.courses) {
    for (const q of uniqueFirst(pools.get(id),count,usage,{seen})) {
      questions.push(makeQuestion(q,id,section.id));
      usage[q.id]=(usage[q.id] || 0)+1;
    }
  }
  const now=Date.now();
  return {id:randomUUID(),createdAt:new Date(now).toISOString(),completedAt:null,subjects:courses.map(c=>c.id),
    size,mode:'exam',difficulty:'moderate',completed:false,questions,paperType:'hec',programme,sections,includeWriting:body.includeWriting!==false,
    deadlineAt:new Date(now+durationMinutes*60_000).toISOString()};
}

export function generate(body,bank,usage) {
  if (body.paperType==='hec') return generateHec(body,bank,usage);
  if (body.paperType!==undefined && body.paperType!=='practice') throw new RequestError(400,'Choose an available paper format.');
  const {mode,size} = body;
  const difficulty=body.difficulty || 'moderate';
  if (!['exam','learn'].includes(mode) || ![20,50,100].includes(size)) throw new RequestError(400,'Choose an available paper length and feedback mode.');
  if (!['moderate','hard'].includes(difficulty)) throw new RequestError(400,'Choose a difficulty.');
  if (!Array.isArray(body.subjects) || !body.subjects.length || body.subjects.some(id => !practiceSubjects.some(s => s.id===id))) throw new RequestError(400,'Choose at least one available subject.');
  const selected = practiceSubjects.filter(s => body.subjects.includes(s.id));
  const questions = [];
  const seen = new Set();
  const plan=quota(size,selected).map(s=>({...s,pool:bank.filter(q=>q.subject===s.id &&
    fairHecOptions(q) && (difficulty==='moderate' || balancedOptions(q)))}));
  if (plan.some(({count,pool})=>pool.length<count)) throw new RequestError(422,'The selected subjects have too few available questions for that length.');
  for (const {id,count,pool} of plan) {
    if (!count) continue;
    for (const q of uniqueFirst(pool,count,usage,{fallback:true,seen})) {
      questions.push(makeQuestion(q,id));
      usage[q.id] = (usage[q.id] || 0)+1;
    }
  }
  return {id:randomUUID(),createdAt:new Date().toISOString(),completedAt:null,subjects:selected.map(s=>s.id),size,mode,difficulty,completed:false,questions:shuffle(questions)};
}

export function summary(a) {
  const answered = a.questions.filter(q=>q.choice!==null).length;
  const score = a.completed ? a.questions.filter(q=>q.choice===q.correct).length : null;
  const sectionScore = ({start,count}) => a.completed ?
    a.questions.slice(start,start+count).filter(q=>q.choice===q.correct).length : null;
  const details = a.paperType==='hec' ? {
    paperType:'hec',programme:a.programme,deadlineAt:a.deadlineAt,includeWriting:a.includeWriting!==false,
    sections:a.sections.map(s=>({...s,score:sectionScore(s),
      courses:s.courses.map(c=>({...c,score:sectionScore(c)}))})),
  } : {};
  return {id:a.id,mode:a.mode,difficulty:a.difficulty || 'moderate',size:a.size,answered,score,completed:a.completed,createdAt:a.createdAt,updatedAt:a.updatedAt || a.createdAt,completedAt:a.completedAt || null,subjects:a.subjects,...details};
}

const formatLabels = new Set([
  "calculation", "calculation / logic", "calculation / stats", "calculation/comparison",
  "calculation/logic", "calculation/math", "code error / debugging", "code error / logic",
  "code output", "code output / bitwise", "code output / logic", "code output / regex",
  "code-analysis", "code-logic / data", "code-logic / markdown", "code-logic / sql", "code-math",
  "code-tracing", "code-tracing / c++", "code-tracing / calculation", "code-tracing / java",
  "code-tracing / java logic", "code-tracing / logic", "code/console logic", "code/data tracing",
  "code/logic", "code/logic tracing", "comparison", "conceptual", "debugging",
  "debugging / casting", "debugging / error analysis", "debugging / logic", "debugging / regex",
  "debugging / scenario", "debugging/analysis", "diagram/visual interpretation",
  "logic/calculation", "logic/schema", "mathematical", "notation-tracing", "scenario based",
  "scenario-based", "technique",
]);

export function present(a) {
  return {...summary(a),questions:a.questions.map(({subject,stem,options,choice,correct,explanations,section}) => {
    // The imported bank labels question formats before the actual prompt.
    const prompt = stem.replace(/^\s*\(([^)]+)\)\s*/, (prefix, label) =>
      formatLabels.has(label.trim().toLowerCase()) ? '' : prefix);
    const row = {subject,stem:prompt,options,choice,...(section ? {section} : {})};
    return a.completed || (a.mode==='learn' && choice!==null) ? {...row,correct,explanations} : row;
  })};
}

export function record(a,action,{index,choice}) {
  if (action==='finish' && a.completed) return;
  if (a.completed) throw new RequestError(409,'This paper has already been submitted.');
  if (action==='finish') {
    if (a.paperType!=='hec' && a.questions.some(q=>q.choice===null)) throw new RequestError(409,'Answer each question before submitting.');
    a.completed=true;
    a.completedAt=a.updatedAt=new Date().toISOString();
    return;
  }
  if (a.paperType==='hec' && Date.now()>=Date.parse(a.deadlineAt)) throw new RequestError(409,'Time is up. Submit Part A to continue.');
  if (!Number.isInteger(index) || !a.questions[index] || !Number.isInteger(choice) || choice<0 || choice>=a.questions[index].options.length) throw new RequestError(400,'Choose a valid answer.');
  const q=a.questions[index];
  if (a.mode==='learn' && q.choice!==null && q.choice!==choice) throw new RequestError(409,'This answer is locked.');
  q.choice=choice;
  a.updatedAt=new Date().toISOString();
}
