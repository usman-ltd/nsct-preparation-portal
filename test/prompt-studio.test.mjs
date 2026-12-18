import test from 'node:test';
import assert from 'node:assert/strict';
import { assessPrompt, pickPromptScenario, renderPromptAssessment } from '../public/prompt-studio.js';

test('prompt scenarios and practice marks are deterministic', () => {
  const scenario = pickPromptScenario('loan-desk');
  assert.equal(scenario.id, 'loan-desk');
  assert.equal(pickPromptScenario('same-attempt'), pickPromptScenario('same-attempt'));
  const result = assessPrompt(scenario.context, scenario);
  assert.equal(result.score, 0);
  assert.deepEqual(result.criteria.map((row) => row.max), [20, 25, 25, 20, 10]);
  assert.equal(result.maxScore, 100);
  assert.match(renderPromptAssessment(result), /Unofficial/);
});

test('a grounded structured prompt earns more than generic tool names', () => {
  const scenario = pickPromptScenario('loan-desk');
  const strongPrompt = [
    'Act as a systems designer for the laptop loan desk. Help staff improve access and reduce duplicate bookings.',
    '1. Draw a state machine and data-flow diagram for the whole workflow. Ask for measurable targets such as duplicate bookings and latency. Model concurrent updates.',
    '2. Separate facts, assumptions and unknowns. Propose root-cause hypotheses and list the logs and evidence to distinguish them. Compare trade-offs in convenience and privacy. Explain borrower needs and prioritize decisions by evidence.',
    '3. Compare two alternatives against cost and accessibility. Plan an offline fallback. Include human review and data protection. Define acceptance tests and a pilot.',
    '4. Justify the storage choice, explain limitations and adapt to missing data. Ask how the AI claims should undergo human verification.',
    '5. Return a test plan, diagram, and table. State assumptions and flag unresolved issues.',
  ].join('\n');
  const result = assessPrompt(strongPrompt, scenario);
  assert.ok(result.score >= 80 && result.score <= 100);
  assert.ok(assessPrompt('Use AI, blockchain, and cloud databases.', scenario).score < result.score);
});
