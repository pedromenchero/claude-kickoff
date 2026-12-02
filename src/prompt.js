// buildPrompt(state) — a pure, deterministic function of the answers.
import { OPTIONS, BUILTIN_RULES, WORK_KINDS, DERIVED_RULES, isTerminalOnly, TERMINAL_TYPES, ruleApplies, appTypesFor, osFor, screensFor } from './catalog.js';
import { getModel } from './models.js';

const trim = v => (typeof v === 'string' ? v.trim() : v);

// A bullet with continuation lines indented two spaces. Empty value → no lines.
export function bullet(label, value) {
  const text = trim(value);
  if (!text) return [];
  const [first, ...rest] = text.split('\n').map(l => l.trimEnd());
  const head = label ? `- ${label}: ${first}` : `- ${first}`;
  return [head, ...rest.map(l => (l ? `  ${l}` : ''))].map(l => l.trimEnd());
}

const labelOf = (key, value) => OPTIONS[key].find(o => o.value === value)?.label ?? '';
const labelsOf = (key, values) => values.map(v => labelOf(key, v)).filter(Boolean).join(', ');

export const isGame = state => state.project.type === 'game';

// The chosen app types.
// Types the project kind does not offer (terminal ones for a game) are dropped.
export const offeredAppTypes = state => state.platform.appTypes.filter(t => appTypesFor(state.project.type).some(o => o.value === t));
const appTypesOf = offeredAppTypes;
// Systems and screen sizes the offered app types still call for: one left over from before a switch between app and game is dropped.
const offered = (picked, options) => picked.filter(v => options.some(o => o.value === v));
const osOf = state => offered(state.platform.os, osFor(appTypesOf(state)));
const screensOf = state => offered(state.ui.screens, screensFor(appTypesOf(state)));
// Only terminal apps (CLI and/or terminal UI): no light or dark choice and no "who can reach it".
export const terminalOnly = state => isTerminalOnly(appTypesOf(state));
// With "Mockup first" (a game's "Prototype first") off, nothing is approved up front, so the rules
// that leaned on the first approved mockup or prototype lean on the first feature instead.
const mockupFirstOn = state => state.ui.builtins.mockupFirst;
const noMockup = text => text
  .replace('Before the first mockup,', 'Before the first UI is built,')
  .replace('The first approved mockup', 'The first feature with a UI')
  .replace('Every later mockup and every feature is built', 'Every feature is built')
  .replace('The first approved prototype', 'The first playable feature')
  .replace('Once a prototype is approved, the feature gets', 'Once a feature is playable, it gets')
  .replace(/, departures from the approved (mockup|prototype) and/, ' and');
// Built-in UI rules that fit the chosen app types.
// For a game, each rule takes its game wording, and a rule with `game: null` is left out.
export const applicableRules = state => BUILTIN_RULES.filter(r => ruleApplies(r, appTypesOf(state)))
  .filter(r => !isGame(state) || r.game !== null)
  .map(r => (isGame(state) ? { ...r, ...r.game } : r))
  .map(r => (mockupFirstOn(state) ? r : { ...r, promptText: noMockup(r.promptText) }))
  // A terminal has no themes to show the UI kit in.
  .map(r => (terminalOnly(state) ? { ...r, promptText: r.promptText.replace(' in every theme', '') } : r));
const ruleOn = (state, id) => state.ui.builtins[id] && applicableRules(state).some(r => r.id === id);
const directionOn = state => ruleOn(state, 'directions');

const yagniOn = state => state.ui.yagni === 'yes';
const autoMergeOn = state => state.ui.autoMerge === 'yes';

// What "UI" means for a game or a terminal-only app, or null.
function uiNote(state) {
  if (isGame(state)) return DERIVED_RULES.game.note;
  if (!terminalOnly(state)) return null;
  const types = appTypesOf(state);
  return DERIVED_RULES.terminal[types.length > 1 ? 'both' : types[0]];
}

// How many languages a free-text answer names ("English, Spanish and French" → 3, "inglés y español" → 2).
export function languageCount(text) {
  return (text ?? '').split(/[,;/\n&+]|(?<!\p{L})(?:and|y|e)(?!\p{L})/iu).map(t => t.trim()).filter(Boolean).length;
}

// Rules implied by the answers. `ui` joins the UI rules, `data` goes into CLAUDE.md,
// and `review` adds checks to the reviewer agents.
export function derivedRules(state) {
  const p = state.ui, f = state.platform;
  const ui = [], data = [], review = { uiReview: [], review: [] };
  // With the UI reviewer switched off, its checks go to the code reviewer instead of to nobody.
  const uiAgent = uiReviewOn(state) ? 'uiReview' : 'review';
  const add = (r, list, agent) => { list.push(r.rule); review[agent === 'uiReview' ? uiAgent : agent].push(r.review); };
  const terminal = terminalOnly(state);
  const game = isGame(state), G = DERIVED_RULES.game;
  if (p.accessibility === 'strict') add(game ? G.a11y : terminal ? DERIVED_RULES.a11yTerminal : DERIVED_RULES.a11y, ui, 'uiReview');
  if (terminal) add(DERIVED_RULES.termColors, ui, 'uiReview');
  else if (appTypesOf(state).some(t => TERMINAL_TYPES.includes(t))) add({ ...DERIVED_RULES.termColors, rule: DERIVED_RULES.termColors.rule.replace('Colors follow', 'In the terminal part, colors follow') }, ui, 'uiReview');
  if (!terminal && p.theme === 'both' && !game) add(DERIVED_RULES.themes, ui, 'uiReview');
  if (game) { add(G.tuning, ui, 'review'); add(mockupFirstOn(state) ? G.feel : { ...G.feel, rule: noMockup(G.feel.rule) }, ui, 'uiReview'); add(G.assets, ui, 'uiReview'); }
  if (game && f.input.length) add(G.input(labelsOf('input', f.input)), ui, 'uiReview');
  if (screensOf(state).length) add(DERIVED_RULES.screens(labelsOf('screens', screensOf(state))), ui, 'uiReview');
  if (appTypesOf(state).includes('tui')) add(DERIVED_RULES.tui, ui, 'uiReview');
  if (languageCount(p.languages) >= 2) add(DERIVED_RULES.i18n, ui, 'uiReview');
  if (f.data.includes('personal')) add(DERIVED_RULES.personal, data, 'review');
  if (f.data.includes('payments')) add(DERIVED_RULES.payments, data, 'review');
  if (yagniOn(state)) review.review.push(YAGNI_CHECK);
  // Built-in rules that come with a reviewer check, ahead of the derived ones.
  review[uiAgent].unshift(...BUILTIN_RULES.filter(r => r.review && ruleOn(state, r.id) && (uiReviewOn(state) || !r.reviewNeedsApp)).map(r => r.review));
  return { ui, data, review, note: uiNote(state) };
}

function header(state) {
  return [
    '# Project setup',
    '',
    `You are Claude Code, setting up a ${isGame(state) ? 'game ' : ''}project that follows a test-first workflow. ` +
      'Your job right now is to lay its foundations: the development workflow, what is known about where it runs, the UI rules and the model and agent setup. ' +
      'The folder may be empty or may already hold code, and the first step finds out which. Where there is code, build around it: set up only what this prompt describes and leave everything else as it is. Work through the steps below in order.',
  ];
}

function aboutProject(state) {
  const p = state.project;
  const lines = [];
  if (!trim(p.description)) {
    lines.push('No description was given. If the folder already has code, take the description from the code and its README. If it has none, ask the user for a one-sentence description of the project before anything else.');
  }
  lines.push(
    ...bullet('Description', p.description),
    ...bullet(isGame(state) ? 'Who plays it' : 'Who uses it', p.audience && labelOf('audience', p.audience)),
    // A game is asked how many play, on the next step, instead of how many use it.
    ...bullet('Expected size', !isGame(state) && p.scale && labelOf('scale', p.scale)),
    ...bullet(isGame(state) ? 'Core loop' : 'Day-one jobs', p.keyJobs),
  );
  return ['## About the project', '', ...lines];
}

function whereItRuns(state) {
  const p = state.platform;
  const one = key => p[key] && labelOf(key, p[key]);
  // A game is asked about dimensions, input and players instead of reach.
  const game = isGame(state);
  const lines = [
    ...bullet(game ? 'Ships as' : 'App type', labelsOf('appTypes', offeredAppTypes(state))),
    ...bullet('Operating systems', labelsOf('os', osOf(state))),
    ...(game ? [
      ...bullet('2D or 3D', one('dimension')),
      ...bullet('Input', labelsOf('input', p.input)),
      ...bullet('Players', one('players')),
    ] : [
      ...bullet('Who can reach it', !terminalOnly(state) && one('reach')),
    ]),
    ...bullet('User accounts', one('accounts')),
    ...bullet('Works offline', one('offline')),
    ...bullet('Data it keeps', labelsOf('data', p.data)),
    ...bullet('Must connect to', p.integrations),
    ...(trim(p.preferences)
      ? bullet('Preferred languages or tools', p.preferences)
      : ['- Preferred languages or tools: none — keep the stack the code already uses; with no code, suggest what fits best.']),
  ];
  return ['## Where it runs', '', ...lines];
}

const nameList = names => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);
const code = s => `\`${s}\``;

// The project's own terms, kept at the root. A feature's terms are approved with its plan, never asked about on their own.
const GLOSSARY_FILE = 'GLOSSARY.md';
// Root DESIGN.md in the DESIGN.md format, so tools like Impeccable read and update the same file.
const UI_RULES_FILE = 'DESIGN.md';
const uiReviewOn = state => state.ui.builtins.uiReview;
// Agents to create. Two are optional: the UI reviewer (a rule the user can switch off) and the
// design approver (only when the user handed design approval to an agent).
const approverOn = state => state.designApprover === 'agent';
const agentKinds = state => WORK_KINDS.filter(k => k.agentName && (k.id === 'uiReview' ? uiReviewOn(state) : !k.optional || approverOn(state)));
// The UI reviewer looks at the real thing, never only at the code. A browser unless the app cannot run in one.
const inBrowser = state => !appTypesOf(state).length || appTypesOf(state).includes('web');
// No app type picked: a browser is a guess, so everything that needs one says what to do without it.
const typeUnknown = state => !appTypesOf(state).length;
// End-to-end tests are for apps that run in a browser. A game's feel is played and approved, not scripted.
const e2eOn = state => inBrowser(state) && !terminalOnly(state) && !isGame(state);
// Findings only: what the reviewer saw stays in files, out of the main conversation.
const reviewReport = (what, shot) => `Reports only what is wrong: each finding with its ${what}${shot ? ', and the path of its screenshot where the look is the problem' : ''}. Never snapshots, logs or a list of what passed.`;
function liveReview(state) {
  if (terminalOnly(state)) return 'Reviews everything in a real terminal session, never from the code alone: runs each changed command or screen and reads the actual output. ' + reviewReport('command or screen', false);
  const where = inBrowser(state)
    ? 'in a real browser, never from the code alone: runs the app and opens each changed screen through a browser tool (the Playwright CLI, `playwright-cli`, or a similar one)'
    : 'in the running app, never from the code alone: starts it (emulator, simulator or desktop build) and opens each changed screen';
  // The CLI saves snapshots and screenshots to files, so the reviewer pays only for the ones it opens.
  const cheap = inBrowser(state)
    ? ' Starts the app once, with the command recorded in `CLAUDE.md`, and keeps one named browser session for the whole review, closed at the end.' +
      ' Takes a snapshot to check structure and behaviour and a screenshot only to judge the look, one per changed screen at each ' + (isGame(state) ? 'screen size' : 'size and theme') + '; both are saved to files, and it reads only the ones it needs. Reads the browser console once per screen.'
    : '';
  // A game has screen sizes but no themes, and its canvas shows nothing in a snapshot.
  const game = isGame(state);
  const canvas = game && inBrowser(state) ? ' A game drawn on a canvas shows nothing in a snapshot: there it plays with the keyboard and mouse and judges from screenshots.' : '';
  const other = typeUnknown(state) ? ' If the approved stack does not run in a browser, it reviews the running app the way that stack allows (terminal session, emulator, simulator or desktop build) and the browser steps do not apply.' : '';
  return `Reviews everything ${where}, at every ${game ? 'screen size' : 'size and theme'} the project supports, and uses it as a user would${game ? ', playing the changed feature' : ''}. If it cannot run the app, it stops and says so instead of reviewing the code.${cheap}${canvas}${other} ${reviewReport(game ? 'screen and size' : 'screen, size and theme', true)}`;
}
// The plan's approval covers its terms, so the agent writes them as the plan gives them and no others.
const GLOSSARY_DOCS = `Writes into \`${GLOSSARY_FILE}\` the terms the approved plan lists, with the group and description given there, and no other term.`;
const YAGNI_CHECK = 'code, options or abstractions that no plan task asked for (YAGNI)';
const alsoChecks = (state, id) => {
  const checks = derivedRules(state).review[id] ?? [];
  return checks.length ? [`- Also checks: ${checks.join('; ')}.`] : [];
};

// The rules each agent file carries: how that agent does its own work, and nothing the main
// conversation needs. `CLAUDE.md` keeps the orchestration and the facts every agent reads.
// Both implementers take the same rules, so they are written once.
function implementerRules(state) {
  const e2e = e2eOn(state)
    ? " The one exception is the feature's end-to-end task, its last one: walk each flow once with `playwright-cli` and write its test from the code it prints for each action, never from guessed selectors. Everything else stays in the fast tests." +
      (typeUnknown(state) ? ' If the approved stack does not run in a browser, leave this exception out.' : '')
    : '';
  return [
    "- Test first: write all of the task's tests in one pass (happy path, edge cases, error states), run them once to see them fail, then write the code until they all pass. Never cycle one test at a time; this overrides any skill or plugin that says to.",
    '- Interfaces: write tests and code against the function signatures, the input and output types and the cases the plan gives the task, never against guesses.',
    "- Scope: run only the task's own test files, with the test runner's quietest output; the command is in `CLAUDE.md`. Never run the full suite, lint, type checks or the build.",
    '- Test pattern: new tests copy the setup, mocks and fixtures of the canonical test file named in `CLAUDE.md`; do not read other test files for reference.',
    `- The app: what a ${terminalOnly(state) ? 'command' : 'click'}, a key or an input does is covered by the fast tests, never by opening the app. Never open the app to check a change.${e2e}`,
    '- Fixes: a behaviour problem that a review or the user reports gets a test before its fix.',
    ...(isGame(state) ? [`- ${DERIVED_RULES.game.logic}`] : []),
    ...(yagniOn(state) ? ['- YAGNI: implement only what the task asks for. No options, abstractions, layers, settings or code kept for later that the task does not need; when in doubt, leave it out.'] : []),
    '- Report: a short summary of what changed, then pass, or only the failing tests with their errors. Never test output or a full log.',
  ];
}

const AGENT_RULES = {
  designApproval: state => [
    "- Checks each design, plan and mockup against the project description, the project's rules and docs, and the features already built, then replies approved, or lists the changes needed.",
    '- Passes on to the user any decision that changes what the project is for, its scope or its cost.',
    ...(yagniOn(state) ? ['- YAGNI: asks for the removal of any feature, option or task in a design or plan that nothing needs yet.'] : []),
  ],
  review: state => [
    '- Runs once per feature, on the whole feature, never per task, and reports in two parts.',
    '- Spec: the feature against its plan and the design, nothing missing, nothing extra.',
    '- Code: the whole diff for correctness, clarity, test quality and maintainability.',
    ...alsoChecks(state, 'review'),
  ],
  uiReview: (state, k) => [
    `- ${(mockupFirstOn(state) ? x => x : noMockup)((isGame(state) && k.gameScope) || k.scope)}`,
    `- ${liveReview(state)}`,
    ...alsoChecks(state, 'uiReview'),
  ],
  finish: state => [
    "- Order: the checks, then the docs, then the commit. Runs once per feature, when its reviews pass.",
    `- Checks: runs the full test suite${e2eOn(state) ? ', the end-to-end tests included,' : ''} and the project's other checks (lint, types, build) once; if any fails, reports only the failures with their errors and stops there.`,
    '- Docs: updates the README and the changelog. Writes only what the code cannot show: why a decision was made, how the parts fit together, and how to install, run and use the project. Never restates what the code, its names, its types or its tests already explain.',
    `- Glossary: ${GLOSSARY_DOCS[0].toLowerCase()}${GLOSSARY_DOCS.slice(1)}`,
    '- Never edits `CLAUDE.md` or an agent file: proposes changes to them in its report.',
    "- Commit: reads the diff, writes the commit message and commits on the feature's branch, never on the main branch.",
    "- Merge: merges a feature's branch into the main branch only when asked to, after the user validated the feature, and then deletes the branch.",
    '- Git identity: commits, merges and pushes as the user, with the `user.name` and `user.email` git already has and the credentials already set up for the remote. Never sets or changes them, never passes `--author` or `-c user.name=...`, never sets `GIT_AUTHOR_*` or `GIT_COMMITTER_*`, and never names a model or an agent as author or co-author. If `git config user.name` or `git config user.email` is empty, stops and says so.',
  ],
};

// One `#### agent` block per set of rules; the two implementers share theirs.
function agentRules(state) {
  const kinds = agentKinds(state);
  const implementers = kinds.filter(k => k.id.startsWith('implementer'));
  return [
    [implementers, ['Both files get the same rules:', '', ...implementerRules(state)]],
    ...kinds.filter(k => AGENT_RULES[k.id]).map(k => [[k], AGENT_RULES[k.id](state, k)]),
  ].flatMap(([ks, lines]) => ['', `#### ${nameList(ks.map(k => code(k.agentName)))}`, '', ...lines]);
}
const modelIdOf = id => getModel(id)?.modelId;

// Steps, in the order Claude works through them. Each is a `## Step n: Title` section.

// One step for both starting points: read the stack from the code if there is any, propose one if not.
function techStackStep(state) {
  return ['Tech stack', [
    'Look at the folder first and tell the user what you found: code already there, or none.',
    '- With code: read it (README, package and manifest files, and any existing `CLAUDE.md` and `.claude/`) and summarize the stack actually in use, noting where the answers above disagree with the code.',
    `- With no code: propose a tech stack${isGame(state) ? ', an established game engine or framework included, never a hand-rolled one unless the preferences above ask for none,' : ''} with one short reason per choice, tied to the answers above.`,
    '- Either way, point out any answers above that contradict each other, and ask the user which one holds.',
    '',
    "Either way, wait for the user's approval before creating or changing any files.",
  ]];
}

// Every project needs a git repository: a remote if the user has one, a local one at least.
function gitStep(state) {
  const remote = trim(state.project.remote);
  return ['Git', [
    ...(remote ? [
      `Run \`git init\` if the folder is not a repository yet, then connect \`${remote}\` as \`origin\`` +
        ', unless the repository already has an `origin`: then leave it and tell the user.',
      '- Never create a remote repository. If the URL cannot be reached, tell the user and go on with the local repository.',
    ] : [
      'If the project is already a git repository with a remote, skip this question. Otherwise, ask' +
        ' the user for the URL of a remote git repository (for example on GitHub).',
      '- If the user provides a URL, run `git init` if the folder is not a repository yet, then connect the URL as `origin`.',
      '- If the user declines or provides none, run `git init` and tell the user the repository is local only.',
      '- Never create a remote repository.',
    ]),
    '',
    'Then check who git commits as: run `git config user.name` and `git config user.email`. If both are set, keep them. Never invent a name or an email, and never use the name of a model or an agent.',
    // The GitHub CLI already knows who the user is, so a missing identity is proposed from it instead of asked from scratch.
    '- If either is empty and `gh auth status` shows a logged-in account, propose that account\'s name and its GitHub no-reply email (both from `gh api user`), and set them for this repository only once the user confirms.',
    '- If either is empty and there is no such account, ask the user for it and set it for this repository only.',
    '- For a GitHub remote, a push goes out as the account `gh auth status` shows: tell the user which one. If there is more than one account, ask which to use; never switch accounts or log in on your own.',
  ]];
}

// The files, each a `### file` section within the Files step, in the order they are created.

// Test first, but cheap: one red-green cycle per plan task, narrow quiet runs, and no test logs in the main conversation.
// How a task is tested lives in the implementers' files; this is what the main conversation and every agent need.
function testingRules(state) {
  return [
    '- Testing: test first, in one cycle per plan task. The implementers hold how; the full suite runs once per feature, by `finisher`.',
    '  - Output: tests run in the agents, which report pass, or only the failing tests with their errors; never a full log. Debugging in the main conversation filters test output the same way.',
    '  - The app: never opened during a task.' +
      (uiReviewOn(state) ? ' It is opened once per feature, by `ui-consistency-reviewer`, for what tests cannot see: ' + (terminalOnly(state) ? 'how the output looks in a real terminal' : isGame(state) ? 'layout, look and screen sizes' : 'layout, look, sizes and themes') + '.'
        : ' No agent opens the app to judge the look: the user does, when they validate the feature.'),
    ...(e2eOn(state) ? [
      '  - End-to-end: a failing end-to-end test is debugged by attaching to it (`npx playwright test <file> --debug=cli`, then `playwright-cli attach <name>`), never by rerunning it and reading logs.' +
        (typeUnknown(state) ? ' If the approved stack does not run in a browser, leave this rule out of `CLAUDE.md`.' : ''),
    ] : []),
    '  - Commands: record here the exact command for one test file with minimal output, the one for the full suite, and the one that starts the app, with its local address if it has one. With no code yet, they are recorded once the first feature sets them up.',
    '  - Test pattern: name here one test file that shows the setup, mocks and fixtures as the canonical one: an existing one if the project has tests, otherwise the first one written.',
  ];
}

// What a plan must hold, so the implementers never have to guess.
function planningRule(state) {
  return '- Planning: the plan labels every task `complex` or `routine`; complex tasks go to `implementer-complex`, routine ones to `implementer-routine`.' +
    ' It gives each task its exact function signatures, input and output types, and the cases to test.' +
    (e2eOn(state) ? " Its last task is the feature's end-to-end tests: one Playwright test per main user flow the plan names, never one per screen or per case" + (typeUnknown(state) ? ' (none if the approved stack does not run in a browser).' : '.') : '');
}

// One branch per feature, validated by the user away from production, then merged.
function gitFlowRules(state) {
  const where = terminalOnly(state) ? "run the feature's branch as a test build"
    : inBrowser(state) ? "start the feature's branch on a test server (the app run locally, or a test deployment)"
    : "run the feature's branch as a test build (emulator, simulator or desktop build)";
  const what = terminalOnly(state) ? 'which commands or screens changed' : isGame(state) ? 'what to play' : `${inBrowser(state) ? 'its address and ' : ''}which screens changed`;
  return [
    "- Branches: every feature is implemented on its own branch, created from the main branch before its first task. Never implement or commit a feature on the main branch.",
    `- Validation: a feature counts as done only when the user validates it. Once its checks pass, ${where}, tell the user ${what}, and wait for their answer. ` +
      'Never ask the user to validate in production or on a released version, and never deploy or release a feature before they validate it. What they report goes back to an implementer, on the same branch.' +
      (uiReviewOn(state) ? '' : ' The look is theirs to judge here, never an agent\'s: no agent takes screenshots or opens the app to review it.') +
      (approverOn(state) ? " `design-approver` never validates in the user's place." : ''),
    autoMergeOn(state)
      ? "- Merging: as soon as the user validates a feature, `finisher` commits anything left and merges its branch into the main branch, without asking again, then deletes the branch. Never merge a feature the user has not validated."
      : '- Merging: a validated feature stays on its branch. Merge it into the main branch only when the user asks; never merge a feature the user has not validated.',
  ];
}

function claudeMd(state) {
  const data = derivedRules(state).data;
  return ['CLAUDE.md', [
    'At the project root. Every later session follows it. Keep it concise and under 200 lines: short rules, no long explanations. Detail that outgrows it goes into its own file, linked from here. It contains:',
    '',
    '- Project summary and the approved tech stack.',
    '- Workflow: brainstorm, design, plan, test-first implementation, review. Nothing is implemented before its design and plan are approved. The approved design and plan are saved under `docs/`, where the agents read them.',
    '- Feedback: once brainstorming ends, keep messages to the user minimal: one short line when a stage finishes (plan ready, feature done), plus any question or approval only they can give. No step-by-step narration, no summaries of agent reports and no code walkthroughs unless they ask.',
    ...testingRules(state),
    isGame(state)
      ? `- Game design rules: they live in \`${UI_RULES_FILE}\`, not here. Read it before any work that touches gameplay, art, sound or the UI and follow its rules. A feature that changes what it describes updates it as part of its tasks.`
      : `- UI rules: they live in \`${UI_RULES_FILE}\`, not here. Read it before any work that touches the UI and follow its rules. A feature that changes what it describes updates it as part of its tasks.`,
    `- Glossary: \`${GLOSSARY_FILE}\` holds the project's own terms. Use them consistently in code, docs and conversation, and keep the glossary up to date as terms appear or change. A feature's plan lists every term it adds or changes, each with its group and description; approving the plan approves them, and \`finisher\` writes them to the glossary. Never ask the user about a term on its own, and never add a term that no approved plan lists.`,
    ...(yagniOn(state) ? ['- YAGNI: a design or a plan holds nothing speculative: no feature, option or task kept for later. The implementers follow YAGNI in the code, and `reviewer` rejects code that no task asked for.'] : []),
    '- Model routing: a table of every agent in `.claude/agents/` with its model and the work it takes. Delegate each kind of work to its agent instead of doing it in the main conversation; this is a rule, not a suggestion. Brainstorming, planning and debugging stay in the main conversation because they need the user.',
    planningRule(state),
    "- Execution: run an approved plan through the agents, never inline. Each task goes to its implementer only. When all the feature's tasks are done, each check runs once, on the whole feature: `reviewer`" +
      (uiReviewOn(state) ? ', `ui-consistency-reviewer` if the feature touches the UI' : '') +
      ', then `finisher`, which runs the full suite and, only if it passes, updates the docs and commits on its branch. Never review per task. Fixes go back to an implementer, and only the checks that failed run again.',
    ...(approverOn(state) ? ["- Design approval: `design-approver` approves feature designs, plans and mockups in the user's place. Wherever these rules or `" + UI_RULES_FILE + "` ask for the user's approval of one, ask the agent instead and go on once it approves; what it passes on goes to the user. The user still approves the tech stack and changes to `CLAUDE.md` and the agent files" +
      (directionOn(state) ? `${isGame(state) ? ', picks the art direction' : ' and picks the visual direction'}` : '') +
      (isGame(state) ? `, and plays and approves every ${mockupFirstOn(state) ? 'prototype' : 'feature'}.` : '.')] : []),
    ...gitFlowRules(state),
    '- Git identity: commits, merges and pushes are made by `finisher`, as the user. Never set or change the git author, and never name a model or an agent as author or co-author.',
    "- This file and the agents: never change `CLAUDE.md` or a file in `.claude/agents/` without the user's approval. Show the exact change first, and write it only once they confirm it.",
    ...(data.length ? [`- Sensitive data: ${data.join(' ')}`] : []),
    '- Session model: set in `.claude/settings.json`; `/model` overrides it for one session.',
  ]];
}

function glossary(state) {
  return [GLOSSARY_FILE, [
    "At the project root: the project's own vocabulary, in groups, never one flat list. Each group has a heading for one area of the project (for example its domain concepts, user roles, features or data) and a line saying what it covers. " +
      'Each term says in one or two sentences what it means in this project, and how it relates to other terms where that matters (part of, a kind of, not to be confused with). Leave out any term that means only what a dictionary or any programmer would expect. ' +
      'Add the terms the answers above already establish and, where there is code, the ones the code and docs already use, without asking the user about them. If the file already exists, keep its terms and only add to it; with no terms yet, create it with a short intro and no groups.',
  ]];
}

function lookAndFeel(state) {
  const u = state.ui;
  const game = isGame(state);
  const feel = u.feel === 'other' ? u.feelOther : u.feel && labelOf('feel', u.feel);
  const lines = [
    ...(game ? [
      ...bullet('Art style', u.artStyle),
      ...bullet('Games it should feel like (for mood and pacing only; never copy their names, characters, art, music or levels)', u.references),
    ] : [
      ...bullet('How it should feel', feel),
      ...bullet('Light or dark', !terminalOnly(state) && u.theme && labelOf('theme', u.theme)),
    ]),
    ...bullet('Screen sizes', labelsOf('screens', screensOf(state))),
    ...bullet('Interface languages', u.languages),
    ...bullet('Accessibility', u.accessibility && labelOf(game ? 'accessibilityGame' : 'accessibility', u.accessibility)),
  ];
  return lines.length ? [`Look and feel — \`${UI_RULES_FILE}\` and the first ${game ? 'prototype' : 'mockup'} start from these:`, '', ...lines, ''] : [];
}

function designMd(state) {
  const derived = derivedRules(state);
  const rules = [
    ...applicableRules(state).filter(r => state.ui.builtins[r.id])
      .flatMap(r => bullet('', r.promptText)),
    ...state.ui.custom.filter(r => r.enabled).flatMap(r => bullet('', r.text)),
    ...derived.ui.flatMap(r => bullet('', r)),
  ];
  const game = isGame(state);
  const format = game
    ? "Lay it out as a game design document, with these sections in this order — Pillars (the three or four things the game must always be), Core Loop, Mechanics, Controls, Game Feel (the feedback every action and event gets), Art Style, Audio, Menus & HUD, Tuning (where the values live), Assets (folder and naming scheme), Do's and Don'ts."
    : 'Use the DESIGN.md format: YAML frontmatter holding the design tokens (colors, typography, rounded, spacing, components), ' +
    "then these sections in this order — Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Components, Do's and Don'ts — " +
    'and a last `## Flows` section for how common tasks work.' +
    (derived.note ? ' For this terminal app, leave out what a terminal cannot show (typography, rounded corners, elevation, shapes) and describe output formats, key bindings and messages under Components and Flows.' : '');
  return [UI_RULES_FILE, [
    `At the project root. With no ${game ? 'game' : 'UI'} built yet, it is a skeleton; where one exists, it is an inventory of it: fill it in from the code and leave out a section that does not apply. ` + format +
      (rules.length ? ' Write the rules below under "Do\'s and Don\'ts".' : '') +
      ' This is the one design document' + (game ? '.' : `: if the impeccable plugin is installed, it reads and updates this same \`${UI_RULES_FILE}\`.`),
    '',
    ...lookAndFeel(state),
    ...(derived.note ? [derived.note, ''] : []),
    ...(rules.length ? ['Every feature must follow these rules:', '', ...rules] : ['No UI rules were chosen; still create the file.']),
  ]];
}

function settingsJson(state) {
  return ['.claude/settings.json', [
    `- \`"model": "${modelIdOf(state.models.main)}"\` — the main conversation (brainstorming, planning, debugging).`,
    `- One light hook that reminds when UI files change without a \`${UI_RULES_FILE}\` update${uiReviewOn(state) ? ' or a UI review' : ''}. If it can't be done reliably, skip it and say so.`,
    '- `"autoCompactWindow": 500000` — the conversation compacts itself at about 500,000 tokens.',
    // Without the trailer, a commit shows only the user: no "Claude Haiku" co-author on the remote.
    '- `"attribution": { "commit": "", "pr": "" }` — commits and pull requests carry no Claude co-author line, so the user is their only author.',
    // Read deny rules are what Claude Code honors for keeping files out of reach. Kept narrow: a broad
    // rule also hides what tools write for Claude to read, such as the Playwright CLI's snapshots.
    '- `permissions.deny`: a few narrow `Read(...)` rules for files that are never worth reading: dependency folders, build output, lock files and minified bundles. ' +
      `Write them for the approved stack (for example \`Read(node_modules/**)\`, \`Read(dist/**)\`, \`Read(package-lock.json)\`) and nothing broader. ` +
      'Never deny a whole file type, a hidden folder, caches, logs, test results, screenshots or coverage reports, nor any folder a tool writes for Claude to read (for example `.playwright-cli/`). If a deny rule blocks a file the work needs, tell the user and propose removing it.' +
      ' Keep any deny rules already there.',
  ]];
}

function agentsDir(state) {
  const kinds = agentKinds(state);
  // Who drives a browser: the UI reviewer, and whoever writes and debugs the end-to-end tests.
  const needs = [
    ...(uiReviewOn(state) && inBrowser(state) && !terminalOnly(state) ? ['the UI review'] : []),
    ...(e2eOn(state) ? ['the end-to-end tests'] : []),
  ];
  // Without the CLI the end-to-end tests stay (the test runner is a project dependency); only the CLI steps change.
  const declined = ' If they decline, nothing installs it and the rules that name it change: ' + [
    ...(e2eOn(state) ? ['the end-to-end tests are still written, from the roles and labels in the code, and a failing one is debugged from its Playwright trace'] : []),
    ...(needs.includes('the UI review') ? ['`ui-consistency-reviewer` uses another browser tool if one is available, and otherwise stops and says it cannot run the app'] : []),
  ].join('; ') + '.';
  return ['.claude/agents/', [
    'One file per agent: `.claude/agents/<name>.md`. Frontmatter: `name`, `description` (written from the purpose, so Claude Code knows when to delegate), `model`. ' +
      "Body: the agent's rules below, written as its instructions, and nothing about any other kind of work. These rules live only in the agent files: do not repeat them in `CLAUDE.md`.",
    '',
    '| Agent | Model | Purpose |',
    '|---|---|---|',
    ...kinds.map(k => `| \`${k.agentName}\` | \`${modelIdOf(state.models[k.id])}\` | ${k.purpose} |`),
    ...(needs.length ? [
      '',
      `Browser tool, for ${needs.join(' and ')}. Run \`playwright-cli --version\`; if it is missing, ask the user whether to install the Playwright CLI (\`npm install -g @playwright/cli@latest\`) and its skill for this project (\`playwright-cli install --skills\`), and do so only if they agree. Settle this before writing \`CLAUDE.md\` and the agent files, so their rules are written once. Add \`.playwright-cli/\` to \`.gitignore\`.${declined}${typeUnknown(state) ? ' Skip all of this if the approved stack does not run in a browser.' : ''}`,
    ] : []),
    ...agentRules(state),
  ]];
}

function filesStep(state) {
  const files = [claudeMd(state), glossary(state), designMd(state), settingsJson(state), agentsDir(state)];
  return ['Files', [
    `Create these files, in this order: ${nameList(files.map(([name]) => code(name)))}.`,
    '',
    '- Where a file already exists, merge into it instead of overwriting it: keep the project-specific content of `CLAUDE.md`, and merge `.claude/settings.json` keys. Show the user the merged `CLAUDE.md` and wait for their approval before writing it.',
    '- Never delete existing agents. If a name clashes, show the user both versions and ask.',
    ...files.flatMap(([name, body]) => ['', `### ${name}`, '', ...body]),
  ]];
}

function finishStep(state) {
  return ['Finish', [
    '- Show the user a short summary of what you created or changed.',
    '- Stop. Do not implement any product feature or change product code. The first feature starts with brainstorming.',
  ]];
}

export function buildPrompt(state) {
  const steps = [techStackStep(state), gitStep(state), filesStep(state), finishStep(state)]
    .map(([title, body], i) => [`## Step ${i + 1}: ${title}`, '', ...body]);
  const sections = [header(state), aboutProject(state), whereItRuns(state), ...steps];
  return sections.filter(lines => lines.length).map(lines => lines.join('\n')).join('\n\n') + '\n';
}
