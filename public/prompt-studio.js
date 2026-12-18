export const PROMPT_MINUTES = 30;

const FRAMEWORK = 'https://www.hec.gov.pk/english/HECAnnouncements/Documents/NSCT/NSCT%202027%20-%20%20Framework%2C%20Design%20and%20Specification.pdf#page=7';

export const PROMPT_SCENARIOS = Object.freeze([
  Object.freeze({
    id: 'loan-desk',
    title: 'Campus laptop-loan desk',
    context: "A university lends 36 laptops from a small desk during assessments. Students reserve devices through a portal or by visiting in person. Last week three students arrived to collect a laptop already promised to someone else. Return records sometimes reach the desk late, and the same equipment appears available on one staff computer but unavailable on another. Wi‑Fi may fail for 20 minutes at busy times. Two staff members run the desk; they can send SMS, but not every borrower has a smartphone. The dean wants shorter queues and fewer duplicate promises without collecting unnecessary student information. Nobody has verified whether the failures came from overlapping reservations, delayed returns, or staff copying records between tools. The desk has four weeks to test any change before the next assessment period.",
    cues: Object.freeze(["students with and without smartphones; two desk staff","reservation, collection, return; disputed availability","duplicate promises; check reservation and return timestamps","queue speed, booking accuracy, access without a smartphone","Wi‑Fi drops; measure duplicate promises and reconciliation time","compare candidate workflows and separate evidence from assumptions"]),
    anchor: /\b(laptops?|loans?|borrowers?|desk|bookings?)\b/i,
  }),
  Object.freeze({
    id: 'bus-access',
    title: 'Reliable campus shuttle information',
    context: "Three campuses share six shuttle buses and one transport office. Students consult a website, printed signs, or the phone desk to learn about delays and temporary route changes. Last month two routes were diverted for roadworks. Some estimates jumped backwards or continued showing stops that were no longer served. Drivers report patches of poor connectivity, and the dispatcher sometimes learns about diversions only after a trip begins. It is not clear whether missing vehicle updates, outdated route plans, or inconsistent manual notes caused the misleading estimates. Some students have no mobile data, others rely on accessible vehicles, and the office cannot add staff this term. The transport director wants timely updates but does not want unstable estimates to make passengers miss buses.",
    cues: Object.freeze(["passengers with and without data; drivers and dispatcher","route diversion, vehicle update, passenger notice","jumping estimates; inspect route versions and timestamp gaps","estimate speed, stability, accessibility and staff effort","poor connectivity; measure update delay and missed stop notices","show how users know an estimate is stale or uncertain"]),
    anchor: /\b(shuttles?|buses?|drivers?|routes?|estimates?)\b/i,
  }),
  Object.freeze({
    id: 'water-reading',
    title: 'Water supply readings for a small town',
    context: "A small town monitors three water tanks with electronic gauges, staff readings, and calls from residents. The control room recently overlooked an unusually low reading while two neighborhoods reported weak supply. Several gauge messages arrived after the morning review, but nobody knows whether the event was caused by late readings, a measuring error, or a missed handover. Some residents can call but cannot easily submit a digital form. The council wants timely messages in plain language, a manual sign-off for serious alerts, and records staff can review after an incident. Two technicians have to maintain the system, and there is no budget for replacing all gauges this year. Faster alerts could improve service, but frequent false warnings could undermine trust or overwhelm staff.",
    cues: Object.freeze(["residents who use calls or digital reports; two technicians","tank reading, shift handover, public notification","missed low reading; check time records and shift handover notes","warning speed, false alerts and human sign-off","late readings; measure warning delay and false warnings","separate observed evidence from possible causes of the incident"]),
    anchor: /\b(water|gauges?|tanks?|readings?|neighbou?rhoods?)\b/i,
  }),
  Object.freeze({
    id: 'lab-scheduling',
    title: 'Shared computer lab scheduling',
    context: "Four departments share a 45-seat university computer lab with a small number of computers equipped for assistive software. Instructors reserve classes through an online list or by speaking to the single lab technician. Several bookings went unused last month while other classes were turned away. On two occasions an instructor's printed confirmation disagreed with the online list. Nobody has confirmed whether late cancellations, duplicate entries, or different interpretations of booking priority caused the conflict. A campus network outage must not leave instructors or students unable to confirm a scheduled session. The university wants to make unused capacity available without displacing classes that rely on specialist equipment. Each department wants predictable access, and the technician cannot spend more than 30 minutes a day reconciling records.",
    cues: Object.freeze(["instructors, assistive-equipment users and the lab technician","reservation, cancellation, release and check-in","unused bookings and conflicts; compare confirmations and changes","predictable access, released capacity and equipment needs","network outage; measure double bookings and minutes of staff work","specify a pilot and how exceptions would be recorded"]),
    anchor: /\b(labs?|bookings?|instructors?|departments?|technicians?)\b/i,
  }),
]);

export function pickPromptScenario(seed) {
  if (seed == null) return PROMPT_SCENARIOS[Math.floor(Math.random() * PROMPT_SCENARIOS.length)];
  const known = PROMPT_SCENARIOS.find((scenario) => scenario.id === seed);
  if (known) return known;
  let hash = 2166136261;
  for (const character of String(seed)) hash = Math.imul(hash ^ character.codePointAt(0), 16777619);
  return PROMPT_SCENARIOS[(hash >>> 0) % PROMPT_SCENARIOS.length];
}

const BLOCKS = [
  { title: 'Role and goal', tip: 'Name the technical role and the real outcome that matters to people.', text: 'Act as a systems designer. Help [stakeholders] achieve [measurable goal] for [scenario], within [operating constraints].' },
  { title: 'Model the system', tip: 'Ask for an abstraction and a measurable target, not a list of technologies.', text: 'Map the workflow from [start] to [finish] in a data-flow diagram. Model [critical state] and quantify [reliability or latency target].' },
  { title: 'Investigate uncertainty', tip: 'Separate known facts from assumptions. Ask which evidence would distinguish competing causes.', text: 'Separate confirmed facts, assumptions and unknowns. Propose competing root-cause hypotheses for [failure] and explain which logs or observations would distinguish them.' },
  { title: 'Compare designs', tip: 'Name trade-offs and include accessibility, human oversight, and failure recovery.', text: 'Compare at least two alternatives by [cost, accessibility and reliability]. Explain the trade-offs, offline fallback, human review, and how to include [affected group].' },
  { title: 'Choose and test tools', tip: 'Explain why a tool fits, how it might fail, and how you would evaluate it.', text: 'Justify each tool, state its limitations in [local context], and specify a pilot with measurable acceptance tests and failure cases.' },
  { title: 'Specify deliverables', tip: 'Ask for a concrete output and instructions for uncertainty.', text: 'Return a diagram, evidence table, comparison matrix, and ordered test plan. State assumptions, cite reliable sources, and flag facts that need human verification.' },
];

export function promptBlockFor(scenario, index) {
  const block = BLOCKS[index];
  if (!block) return undefined;
  const cue = scenario?.cues?.[index];
  return cue ? { ...block, tip: block.tip + ' Consider: ' + cue + '.', text: block.text + ' [Adapt this to the case: ' + cue + '.]' } : block;
}

const EXAMPLE = [
  'Act as a systems designer for the campus laptop-loan desk. Help staff reduce duplicate laptop bookings without excluding borrowers who lack a smartphone.',
  '1. Map the end-to-end workflow from booking to return. Draw a data-flow diagram and a state machine for each laptop. Define measurable targets for duplicate bookings, update latency, and borrower access.',
  '2. Separate facts, assumptions, and unknowns. Test root-cause hypotheses about delayed laptop returns and concurrent bookings. Explain which log entries, timestamps, and borrower interviews would distinguish them. Compare conflicts between speed, privacy, and accuracy.',
  '3. Compare two alternatives: a central booking service and an offline-first workflow. Explain trade-offs in reliability, staff effort, and cost. Design a fallback for Wi-Fi outages with human review for conflicting claims. Include accessibility and SMS for borrowers without smartphones, and explain how to protect their personal information.',
  '4. Justify the choice of storage and notification tools and explain their limitations, including delayed messages. Propose a short pilot with simulated network drops and acceptance tests for double booking, staff workload, and time to reconcile. Flag AI claims that require human verification.',
  '5. Return a workflow diagram, a table of alternatives, and a prioritized test plan. State assumptions, cite sources for unfamiliar claims, and flag unresolved questions.',
].join('\n\n');

const CHECKS = [
  { title: 'Knowledge application and abstraction', max: 20, high: 4, mid: 3, mustHigh: [1,2], mustMid: [1], checks: [
    ['Map the end-to-end workflow or its components.', /\b(workflow|components?|subsystems?|end.to.end)\b/i],
    ['Ask for a specific model, diagram, or state representation.', /\b(diagram|state machine|architecture|data.flow|network graph|data model)\b/i],
    ['Ask for a measurable target or quantitative basis.', /\b(quantif\w*|measurable|latency|threshold|uncertainty bands?|reliability figures?)\b/i],
    ['Apply domain knowledge to this case.', /\b(concurren\w*|atomic\w*|time.series|forecast\w*|conflict resolution|data integrity|reconcil\w*|capacity)\b/i],
    ['Translate a stakeholder need into a testable system measure.', /\b(targets?|thresholds?|budget|rates?)\b.*\b(duplicate|delivery|access|cost|time|accuracy|availability)\b/i],
  ]},
  { title: 'Problem identification and formulation', max: 25, high: 5, mid: 4, mustHigh: [1,2], mustMidAny: [1,2], checks: [
    ['Name the real outcome, not just an app or tool.', /\b(outcome|avoid|prevent|reduce|improve|goal|effective\w*)\b/i],
    ['Ask which evidence would distinguish possible causes.', /\b(root.causes?|hypothes\w*|possible causes?)\b.*\b(logs?|records?|evidence|timestamp\w*|observations?|interviews?)\b|\b(logs?|evidence|interviews?)\b.*\b(causes?|hypothes\w*)\b/i],
    ['Explain conflicting needs or trade-offs.', /\b(trade.offs?|conflict\w*|versus|competing requirements?)\b/i],
    ['Identify affected people and their differing needs.', /\b(stakeholders?|borrowers?|drivers?|residents?|students?|staff|operators?|users?)\b.*\b(needs?|interviews?|access\w*|without|exclude\w*)\b/i],
    ['Separate facts, assumptions and unknowns, and ask for reliable prior evidence.', /\b(facts?|knowns?)\b.*\b(assumptions?|unknowns?|research|sources?)\b/i],
    ['Explain which evidence should guide decisions.', /\b(decision rules?|prioriti\w*|evidence.backed|rank\w*|weigh\w*|criteria)\b/i],
  ]},
  { title: 'Design and evaluation', max: 25, high: 6, mid: 4, mustHigh: [2,3,4], mustMid: [2], mustMidAny: [3,4], checks: [
    ['Ask for a design and a fallback when a component fails.', /\b(offline|fallback|degraded|failover|outages?|recover\w*)\b/i],
    ['Compare at least two alternatives against clear criteria.', /\b(compare|contrast|compare\w*)\b.*\b(two|alternatives?|options?|against)\b/i],
    ['Specify measurable tests or success criteria.', /\b(acceptance tests?|test plan|metrics?|failure cases?|testable|simulate\w*)\b/i],
    ['Address safety, privacy, or human oversight.', /\b(fail.safe|safety|privacy|human review|human oversight|authoriz\w*|authoris\w*)\b/i],
    ['Address accessibility, inclusion or fairness.', /\b(accessibil\w*|inclusive|fairness|language|assistive|low literacy|without smart\w*|without phones?)\b/i],
    ['Where relevant, consider environment or rules.', /\b(e.waste|data protection|regulat\w*|off.grid|energy|legal|environment\w*)\b/i],
    ['Respect limits on staff, cost, time, or maintenance.', /\b(staff effort|staff workload|maintain\w*|budget|cost|time limit|deadline)\b/i],
  ]},
  { title: 'Tools, techniques and limitations', max: 20, high: 5, mid: 4, mustHigh: [2], mustMid: [2], checks: [
    ['Identify fitting tools for specific parts of the system.', /\b(storage|notification|database|spreadsheets?|queue|SMS|simulat\w*|forecast\w*|telemetry|automated tests?)\b/i],
    ['Justify each tool against alternatives or constraints.', /\b(justif\w*|explain the choice|explain why|suitab\w*|compare)\b/i],
    ['Explain how a tool or technique could fail in this setting.', /\b(limitations?|failure mode|might fail|could fail|won.t work|weakness|risks?)\b/i],
    ['Adapt techniques to missing data, poor connectivity, or manual fallback.', /\b(adapt\w*|offline|missing data|manual fallback|network drops?|reconcil\w*)\b/i],
    ['Ask for a pilot, simulation, or validation plan.', /\b(pilot|validat\w*|simulat\w*|dry run|field test)\b/i],
    ['Ask humans to verify uncertain AI outputs.', /\b(AI|assistant)\b.*\b(human verification|human review|verify|verif\w*|invent\w*)\b/i],
  ]},
  { title: 'Prompt craft and verifiability', max: 10, high: 5, mid: 4, checks: [
    ['Give the assistant a role, context, and goal.', /\b(act as|you are|your role)\b.*\b(help|goal|design|advise|plan)\b/i],
    ['Use clear sections or numbered tasks.', null],
    ['Specify what the final output should contain.', /\b(return|deliver|produce|format|output|provide)\b.*\b(table|diagram|plan|list|matrix|format|summary)\b/i],
    ['Require assumptions or uncertainties to be stated.', /\b(assumptions?|uncertain\w*|clarif\w*|unresolved|unknowns?)\b/i],
    ['Ground the prompt in this specific scenario.', null],
  ]},
];

const actionable = /\b(act as|you are|help|model|map|draw|defin\w*|describ\w*|explain|compar\w*|test|assess|identify|specif\w*|evaluat\w*|requir\w*|state|propos\w*|distinguish|list|design|show|provide|return|justif\w*|include|account for|ask|plan|recommend|separate|flag|prioriti\w*|measure|quantif\w*|prevent|address|adapt|validat\w*|cite)\b/i;
const normalize = (value) => String(value ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const countPromptWords = (value) => String(value ?? '').trim().split(/\s+/u).filter(Boolean).length;
const contains = (list, indexes = []) => indexes.every((i) => list[i]);
const containsAny = (list, indexes) => !indexes || indexes.some((i) => list[i]);

export function assessPrompt(text, scenario = PROMPT_SCENARIOS[0]) {
  text = String(text ?? '').slice(0, 12000);
  const context = normalize(typeof scenario === 'string' ? scenario : scenario?.context);
  // Check only the student's actionable requests, not copied scenario statements or unfilled template slots.
  const segments = text.replace(/\[[^\]\n]{1,160}\]/gu, ' ').split(/(?<=[.!?])\s+|\n+/u)
    .map((line) => line.trim()).filter((line) => line && actionable.test(line) && !context.includes(normalize(line)));
  const scenarioSignal = scenario?.anchor?.test(segments.join(' ')) ?? false;
  const criteria = CHECKS.map((criterion, index) => {
    const findings = criterion.checks.map(([tip, pattern], number) => ({
      tip, present: pattern ? segments.some((line) => pattern.test(line))
        : index === 4 && number === 1 ? segments.length >= 3 && /(?:^|\n)\s*(?:\d+[.)]|[-•]|[A-Z][\w /&-]{2,38}:)/m.test(text) : scenarioSignal,
    }));
    const flags = findings.map(({ present }) => present);
    const hits = flags.filter(Boolean).length;
    let level = 0;
    if (hits >= criterion.high && contains(flags, criterion.mustHigh)) level = 4;
    else if (hits >= criterion.mid && contains(flags, criterion.mustMid) && containsAny(flags, criterion.mustMidAny)) level = 3;
    else if (hits >= (index === 4 ? 3 : 2)) level = 2;
    else if (hits) level = 1;
    if (!scenarioSignal) level = Math.min(level, 2);
    return { title: criterion.title, max: criterion.max, score: criterion.max * level / 4, level, findings };
  });
  const score = criteria.reduce((total, row) => total + row.score, 0);
  const band = score >= 80 ? 'Distinguished' : score >= 65 ? 'Proficient' : score >= 50 ? 'Competent' : 'Not yet competent';
  return { score, maxScore: 100, band, wordCount: countPromptWords(text), criteria };
}

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => (
  { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[character]
));
const points = (value) => Number(value).toLocaleString('en', { maximumFractionDigits: 2 });

export function renderPromptAssessment(result) {
  return '<section class="ps-feedback" aria-label="Practice feedback"><h3>Practice coverage estimate: ' + points(result.score) + ' / 100</h3>'
    + '<p><strong>' + esc(result.band) + '</strong> · ' + Number(result.wordCount) + ' words</p>'
    + '<p class="ps-muted">Unofficial feedback based on detectable coverage. It may miss good wording or credit weak wording; it does not verify technical accuracy or predict your HEC result.</p>'
    + '<ul class="ps-rubric">' + result.criteria.map((row) => (
      '<li><strong>' + esc(row.title) + '</strong> <span>' + points(row.score) + ' / ' + Number(row.max) + '</span>'
      + (row.findings.some((finding) => !finding.present)
        ? '<small>Try next: ' + esc(row.findings.find((finding) => !finding.present).tip) + '</small>'
        : '<small>Checklist signals found. Check their accuracy and relevance yourself.</small>') + '</li>'
    )).join('') + '</ul></section>';
}

export function mountPromptStudio(container, { mode = 'train', scenario, onSubmit } = {}) {
  const practice = mode === 'practice';
  let current = scenario ?? (practice ? pickPromptScenario() : PROMPT_SCENARIOS[0]);
  let deadline = null, ticker = null, locked = false;
  const abort = new AbortController();
  const listen = { signal: abort.signal };
  container.innerHTML = '<section class="ps-studio">'
    + '<div class="ps-hero"><div><p class="ps-kicker">NSCT 2027 · Part B</p><h1>' + (practice ? 'Timed prompt practice' : 'Prompt writing studio') + '</h1>'
    + '<p>' + (practice ? 'Read the scenario, then write one plain-text prompt in 30 minutes. No blocks or example are shown during practice.' : 'Turn a complex scenario into clear instructions for an AI assistant. Build with blocks or write from scratch.') + '</p></div>'
    + '<p class="ps-badge">' + (practice ? '30 minutes' : 'Guided training') + '</p></div>'
    + '<section class="ps-scenario" aria-label="Practice scenario"><h2 data-ps-title></h2><p data-ps-context></p>'
    + '<button type="button" class="ps-secondary" data-ps-next>Change scenario</button></section>'
    + (practice
      ? '<div class="ps-actions"><button type="button" data-ps-start>Start 30-minute timer</button><span class="ps-timer" role="timer" aria-live="off" data-ps-timer>30:00</span></div>'
      : '<section><h2>Building blocks</h2><p>Choose a block to add an editable instruction for your AI partner. Use the scenario cues to replace the brackets with your own decisions; ask the AI to investigate or compare, rather than writing the solution yourself.</p><div class="ps-blocks">'
        + BLOCKS.map(({ title, tip }, i) => '<button type="button" class="ps-block" data-ps-block="' + i + '"><strong>+ ' + esc(title) + '</strong><small>' + esc(tip) + '</small></button>').join('')
        + '</div><details class="ps-example"><summary>See a worked example for the laptop scenario</summary><p>Notice how it asks for evidence, compares designs, and specifies outputs instead of simply asking for an answer.</p><pre>' + esc(EXAMPLE)
        + '</pre><button type="button" class="ps-secondary" data-ps-example>Use example as a starting point</button></details></section>')
    + '<section><div class="ps-draft-heading"><label for="nsct-prompt-draft">Your prompt</label><span data-ps-count>0 words</span></div>'
    + '<textarea id="nsct-prompt-draft" rows="13" maxlength="12000" placeholder="Write instructions for your AI technical partner, not the solution itself."'
    + (practice ? ' disabled' : '') + '></textarea>'
    + '<p class="ps-muted">HEC suggests 300–600 words, but coverage matters more than length. Your text is assessed in this browser and is not sent anywhere by this feature.</p>'
    + '<div class="ps-actions"><button type="button" data-ps-score' + (practice ? ' disabled' : '') + '>'
    + (practice ? 'Submit for practice feedback' : 'Assess my prompt') + '</button>'
    + (!practice ? '<button type="button" class="ps-secondary" data-ps-clear>Clear draft</button>' : '') + '</div></section>'
    + '<div data-ps-feedback tabindex="-1"></div><p class="ps-muted"><a href="' + FRAMEWORK + '" target="_blank" rel="noopener noreferrer">Read HEC’s official Part B format</a></p></section>';
  const query = (selector) => container.querySelector(selector);
  const input = query('textarea'), scoreButton = query('[data-ps-score]'), feedback = query('[data-ps-feedback]');
  const nextButton = query('[data-ps-next]'), startButton = query('[data-ps-start]'), timer = query('[data-ps-timer]');
  function displayScenario() {
    query('[data-ps-title]').textContent = current.title;
    query('[data-ps-context]').textContent = current.context;
    if (!practice) container.querySelectorAll('[data-ps-block]').forEach((button) => {
      button.querySelector('small').textContent = promptBlockFor(current, Number(button.dataset.psBlock)).tip;
    });
  }
  function refreshCount() {
    const count = countPromptWords(input.value);
    query('[data-ps-count]').textContent = count + (count === 1 ? ' word' : ' words');
  }
  function submit(expired = false) {
    if (locked || (!expired && !input.value.trim())) { if (!locked) input.focus(); return; }
    const result = assessPrompt(input.value, current);
    feedback.innerHTML = renderPromptAssessment(result);
    if (practice) {
      locked = true;
      clearInterval(ticker);
      input.readOnly = true;
      scoreButton.disabled = true;
      timer.textContent = expired ? 'Time’s up' : 'Submitted';
      nextButton.disabled = false;
      nextButton.textContent = 'Try another scenario';
    }
    feedback.focus();
    if (typeof onSubmit === 'function') onSubmit(result, current);
  }
  function tick() {
    const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    timer.textContent = String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0');
    if (seconds === 0) submit(true);
  }
  input.addEventListener('input', () => { refreshCount(); if (!practice) feedback.replaceChildren(); }, listen);
  nextButton.addEventListener('click', () => {
    if (input.value.trim() && !locked && !practice && !window.confirm('Change the scenario and clear this draft?')) return;
    current = PROMPT_SCENARIOS[(PROMPT_SCENARIOS.findIndex((item) => item.id === current.id) + 1) % PROMPT_SCENARIOS.length];
    input.value = '';
    feedback.replaceChildren();
    if (practice) {
      locked = false;
      scoreButton.disabled = true;
      input.disabled = true;
      input.readOnly = false;
      startButton.disabled = false;
      timer.textContent = '30:00';
      nextButton.textContent = 'Change scenario';
      deadline = null;
    }
    displayScenario();
    refreshCount();
  }, listen);
  scoreButton.addEventListener('click', () => submit(), listen);
  if (practice) {
    startButton.addEventListener('click', () => {
      deadline = Date.now() + PROMPT_MINUTES * 60 * 1000;
      startButton.disabled = true;
      nextButton.disabled = true;
      input.disabled = false;
      scoreButton.disabled = false;
      tick();
      ticker = setInterval(tick, 250);
      input.focus();
    }, listen);
  } else {
    function insert(value, replace = false) {
      if (replace && input.value.trim() && !window.confirm('Replace your current draft with the example?')) return;
      if (replace) { current = PROMPT_SCENARIOS[0]; displayScenario(); input.value = ''; }
      const prefix = input.value.trimEnd() ? '\n\n' : '';
      if (input.value.length + prefix.length + value.length <= input.maxLength) input.value += prefix + value;
      refreshCount();
      feedback.replaceChildren();
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
    container.querySelectorAll('[data-ps-block]').forEach((button) => button.addEventListener('click', () => insert(promptBlockFor(current, Number(button.dataset.psBlock)).text), listen));
    query('[data-ps-example]').addEventListener('click', () => insert(EXAMPLE, true), listen);
    query('[data-ps-clear]').addEventListener('click', () => {
      if (input.value.trim() && !window.confirm('Clear your prompt draft?')) return;
      input.value = '';
      feedback.replaceChildren();
      refreshCount();
      input.focus();
    }, listen);
  }
  displayScenario();
  return () => { abort.abort(); clearInterval(ticker); };
}
