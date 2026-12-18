import audit from '../data/legacy-audit.json' with {type:'json'};

const removed = new Set(audit.removed);

export function curateLegacyQuestions(questions) {
  return questions.flatMap((question) => {
    if (removed.has(question.id)) return [];
    if (!Object.hasOwn(audit.corrections, question.id)) return [question];
    return [{...question, ...audit.corrections[question.id]}];
  });
}
