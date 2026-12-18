// Practice approximation of HEC's published 2027 format, not an HEC exam.
export const HEC_SOURCE = "https://www.hec.gov.pk/english/HECAnnouncements/Documents/NSCT/NSCT%202027%20-%20%20Framework%2C%20Design%20and%20Specification.pdf#page=6";
export const CORE_NAMES = {
  prog: "Programming Fundamentals", oop: "Object Oriented Programming", db: "Database Systems",
  ds: "Data Structures", cyber: "Information Security", ai: "Artificial Intelligence",
  net: "Computer Networks", se: "Software Engineering", os: "Operating Systems", algo: "Analysis of Algorithms",
};
export const PROGRAMMES = {
  CS: {name:"Computer Science", topics:{automata:"Theory of Automata & Formal Languages",arch:"Computer Architecture",pdc:"Parallel & Distributed Computing"}},
  SE: {name:"Software Engineering", topics:{construction:"Software Construction & Development",quality:"Software Quality Engineering",requirements:"Software Requirement Engineering"}},
};
export const ALL_NAMES = {...CORE_NAMES,...PROGRAMMES.CS.topics,...PROGRAMMES.SE.topics};
export const PART_A_MS=120*60_000;
export const PART_B_MS=30*60_000;
export const timeLeft = (deadline, now=Date.now()) => {
  const total = Math.max(0, Math.ceil((deadline - now) / 1000));
  return [Math.floor(total/3600), Math.floor(total/60)%60,total%60].map(x=>String(x).padStart(2,"0")).join(":");
};
const fallback = new Map();
export function readWriting(id) {
  try { return JSON.parse(sessionStorage.getItem("nsct-hec:" + id)) || fallback.get(id); }
  catch { return fallback.get(id); }
}
export function saveWriting(id, value) {
  fallback.set(id,value);
  try {sessionStorage.setItem("nsct-hec:" + id,JSON.stringify(value));} catch {}
}
