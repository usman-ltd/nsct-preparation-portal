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

export function displayQuestionStem(stem) {
  return stem.replace(/^\s*\(([^)]+)\)\s*/, (prefix,label) =>
    formatLabels.has(label.trim().toLowerCase()) ? '' : prefix);
}

export function questionStemKey(stem) {
  return displayQuestionStem(stem).normalize('NFKC').toLowerCase()
    .replace(/[“”]/g,'"').replace(/[‘’]/g,"'")
    .replace(/\s+/g,' ').trim().replace(/[?.!]+$/,'');
}
