// buildPrompt(state) — a pure, deterministic function of the answers.
import { OPTIONS, BUILTIN_RULES, WORK_KINDS, DERIVED_RULES, PLUGINS, shellCommands, isTerminalOnly, ruleApplies, appTypesFor } from './catalog.js';
import { getModel } from './models.js';
import { defaultState } from './state.js';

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

const isExisting = state => state.project.kind === 'existing';
export const isGame = state => state.project.type === 'game';

// Which parts the prompt sets up. New projects get everything; an existing project only what was picked.
const ALL_PARTS = ['project', 'platform', 'ui', 'models'];
export const includesPart = (state, part) => (isExisting(state) ? state.project.parts : ALL_PARTS).includes(part);
const has = includesPart;

// The chosen app types; none when the "Where it runs" step is left out.
// Types the project kind does not offer (terminal ones for a game) are dropped.
export const offeredAppTypes = state => state.platform.appTypes.filter(t => appTypesFor(state.project.type).some(o => o.value === t));
const appTypesOf = state => (has(state, 'platform') ? offeredAppTypes(state) : []);
// Only terminal apps (CLI and/or terminal UI): no light or dark choice and no "who can reach it".
export const terminalOnly = state => isTerminalOnly(appTypesOf(state));
// Built-in UI rules that fit the chosen app types.
// For a game, each rule takes its game wording, and a rule with `game: null` is left out.
export const applicableRules = state => BUILTIN_RULES.filter(r => ruleApplies(r, appTypesOf(state)))
  .filter(r => !isGame(state) || r.game !== null)
  .map(r => (isGame(state) ? { ...r, ...r.game } : r));
const ruleOn = (state, id) => state.ui.builtins[id] && applicableRules(state).some(r => r.id === id);

// What "UI" means for a game or a terminal-only app, or null.
function uiNote(state) {
  if (isGame(state)) return DERIVED_RULES.game.note;
  if (!terminalOnly(state)) return null;
  const types = appTypesOf(state);
  return DERIVED_RULES.terminal[types.length > 1 ? 'both' : types[0]];
}

// How many languages a free-text answer names ("English, Spanish and French" → 3).
export function languageCount(text) {
  return (text ?? '').split(/[,;/\n]|\band\b/i).map(t => t.trim()).filter(Boolean).length;
}

// Rules implied by the answers. `ui` joins the UI rules, `data` goes into CLAUDE.md,
// and `review` adds checks to the reviewer agents.
export function derivedRules(state) {
  // Answers from a step left out of the setup imply nothing.
  const p = has(state, 'ui') ? state.ui : defaultState().ui;
  const f = has(state, 'platform') ? state.platform : defaultState().platform;
  const ui = [], data = [], review = { uiReview: [], codeQuality: [] };
  const add = (r, list, agent) => { list.push(r.rule); review[agent].push(r.review); };
  const terminal = terminalOnly(state);
  const game = isGame(state), G = DERIVED_RULES.game;
  if (p.accessibility === 'strict') add(game ? G.a11y : terminal ? DERIVED_RULES.a11yTerminal : DERIVED_RULES.a11y, ui, 'uiReview');
  if (terminal) add(DERIVED_RULES.termColors, ui, 'uiReview');
  else if (p.theme === 'both' && !game) add(DERIVED_RULES.themes, ui, 'uiReview');
  if (game && has(state, 'ui')) { add(G.tuning, ui, 'codeQuality'); add(G.assets, ui, 'uiReview'); }
  if (game && f.input.length) add(G.input(labelsOf('input', f.input)), ui, 'uiReview');
  if (f.screens.length) add(DERIVED_RULES.screens(labelsOf('screens', f.screens)), ui, 'uiReview');
  if (appTypesOf(state).includes('tui')) add(DERIVED_RULES.tui, ui, 'uiReview');
  if (languageCount(p.languages) >= 2) add(DERIVED_RULES.i18n, ui, 'uiReview');
  if (!game && f.data.includes('personal')) add(DERIVED_RULES.personal, data, 'codeQuality');
  if (!game && f.data.includes('payments')) add(DERIVED_RULES.payments, data, 'codeQuality');
  const kit = BUILTIN_RULES.find(r => r.id === 'uiKit');
  if (ruleOn(state, 'uiKit')) review.uiReview.unshift(kit.review);
  return { ui, data, review, note: uiNote(state) };
}

function partsPhrase(state) {
  const names = [
    has(state, 'project') && 'the development workflow',
    has(state, 'platform') && 'what is known about where it runs',
    has(state, 'ui') && 'the UI rules',
    has(state, 'models') && 'the model and agent setup',
  ].filter(Boolean);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
}

function header(state) {
  if (isExisting(state)) {
    return [
      '# Add the project setup to an existing codebase',
      '',
      `You are Claude Code, opening a ${isGame(state) ? 'game ' : ''}project that already has code` +
        (has(state, 'project') ? ' and that follows a test-first workflow' : '') + '. ' +
        `Your job right now is to add ${partsPhrase(state)} around the code that is already here. Set up only what this prompt describes and leave everything else as it is. Work through the steps below in order.`,
    ];
  }
  return [
    '# New project setup',
    '',
    `You are Claude Code, opening a brand-new ${isGame(state) ? 'game ' : ''}project that follows a test-first workflow. ` +
      'Your job right now is to lay the project\'s foundations: the rules, agents and settings every later feature will follow. Work through the steps below in order.',
  ];
}

function aboutProject(state) {
  if (!has(state, 'project')) return [];
  const p = state.project;
  const lines = [];
  if (!trim(p.description) && !isExisting(state)) {
    lines.push('No description was given. Before anything else, ask the user for a one-sentence description of the project.');
  }
  lines.push(
    ...bullet('Description', p.description),
    ...bullet(isGame(state) ? 'Who plays it' : 'Who uses it', p.audience && labelOf('audience', p.audience)),
    ...bullet(isGame(state) ? 'Core loop' : 'Day-one jobs', p.keyJobs),
  );
  if (!lines.length) return [];
  return ['## About the project', '', ...lines];
}

function whereItRuns(state) {
  if (!has(state, 'platform')) return [];
  const p = state.platform;
  const one = key => p[key] && labelOf(key, p[key]);
  // A game is asked about dimensions, input and players instead of reach, accounts, size, offline and data.
  const game = isGame(state);
  const lines = [
    ...bullet(game ? 'Ships as' : 'App type', labelsOf('appTypes', offeredAppTypes(state))),
    ...bullet('Operating systems', labelsOf('os', p.os)),
    ...bullet('Screen sizes', labelsOf('screens', p.screens)),
    ...(game ? [
      ...bullet('2D or 3D', one('dimension')),
      ...bullet('Input', labelsOf('input', p.input)),
      ...bullet('Players', one('players')),
    ] : [
      ...bullet('Who can reach it', !terminalOnly(state) && one('reach')),
      ...bullet('User accounts', one('accounts')),
      ...bullet('Expected size', one('scale')),
      ...bullet('Works offline', one('offline')),
      ...bullet('Data it keeps', labelsOf('data', p.data)),
    ]),
    ...bullet('Must connect to', p.integrations),
    ...(trim(p.preferences) || isExisting(state)
      ? bullet('Preferred languages or tools', p.preferences)
      : ['- Preferred languages or tools: none — suggest what fits best.']),
  ];
  if (!lines.length) return [];
  return ['## Where it runs', '', ...lines];
}

// Plugins marked required are installed if missing and always used; the rest only if already installed.
const isRequired = (state, id) => Boolean(state.plugins?.[id]);
const requiredPlugins = state => PLUGINS.filter(p => isRequired(state, p.id));
const nameList = names => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);
const code = s => `\`${s}\``;

// The project's own terms, kept at the root. No term goes in without the user's approval.
const GLOSSARY_FILE = 'GLOSSARY.md';
// Root DESIGN.md in the DESIGN.md format, so tools like Impeccable read and update the same file.
const UI_RULES_FILE = 'DESIGN.md';
const uiReviewOn = state => has(state, 'ui') && state.ui.builtins.uiReview;
// Agents to create: all of them with the models part; otherwise only the UI reviewer, if UI rules want one.
const agentKinds = state => WORK_KINDS.filter(k => k.agentName && (k.id === 'uiReview'
  ? uiReviewOn(state)
  : has(state, 'models')));
// Glossary changes need the user's approval, which an agent cannot ask for: it proposes them instead.
const GLOSSARY_DOCS = `Never edits \`${GLOSSARY_FILE}\`: lists new or changed terms, each with a proposed description, in its report, so the main conversation can ask the user.`;
function agentPurpose(state, k) {
  const checks = derivedRules(state).review[k.id] ?? [];
  return [
    k.purpose,
    ...(k.id === 'docs' && has(state, 'project') ? [GLOSSARY_DOCS] : []),
    ...(checks.length ? [`Also checks: ${checks.join('; ')}.`] : []),
  ].join(' ');
}
const modelIdOf = id => getModel(id)?.modelId;

// Steps, in the order Claude works through them. Each is a `## Step n: Title` section.

function techStackStep(state) {
  if (isExisting(state)) {
    const answered = aboutProject(state).length || whereItRuns(state).length;
    return ['Tech stack', [
      'Read the codebase first — README, package and manifest files, and any existing `CLAUDE.md` and `.claude/` — and summarize the stack actually in use' +
        (answered ? ', noting where the answers above disagree with the code' : '') + '. Wait for the user\'s approval before creating or changing any files.',
    ]];
  }
  return ['Tech stack', [`Propose a tech stack${isGame(state) ? ', game engine or framework included,' : ''} with one short reason per choice, tied to the answers above. Wait for the user's approval before going on.`]];
}

// Every project needs a git repository: a remote if the user has one, a local one at least.
function gitStep(state) {
  return ['Git', [
    (isExisting(state) ? 'If the project is already a git repository with a remote, skip this step. Otherwise, ask' : 'Ask') +
      ' the user for the URL of a remote git repository (for example on GitHub).',
    '- If the user provides a URL, run `git init` if the folder is not a repository yet, then connect the URL as `origin`.',
    '- If the user declines or provides none, run `git init` and tell the user the repository is local only.',
    '- Never create a remote repository.',
  ]];
}

function pluginStep(state) {
  const req = requiredPlugins(state);
  if (!req.length) return null;
  return ['Plugins', [
    `Required: ${nameList(req.map(p => p.name))}. Run \`claude plugin list\`, then install each missing one with its commands:`,
    ...req.map(p => `- ${p.name}: ${shellCommands(p).map(code).join(', then ')}`),
    '',
    'If a command fails, give the user the `/plugin` commands to run instead.',
  ]];
}

// One Plugins line states which plugins are required and which optional; under it, how to use each.
// Optional plugins come with the workflow; a required one is listed even without it.
function plugins(state) {
  const workflow = has(state, 'project');
  const listed = PLUGINS.filter(p => workflow || isRequired(state, p.id));
  if (!listed.length) return [];
  const req = listed.filter(p => isRequired(state, p.id)), opt = listed.filter(p => !isRequired(state, p.id));
  const use = {
    caveman: 'Use for replies to the user, agent start prompts and all agent-to-agent messages, reports included. Never for code, comments, commits, docs, plans or agent files.',
    ponytail: 'Apply when writing code: no extra layers, helpers or options nobody asked for. Never overrides tests, reviews or approved designs.',
  };
  return [
    '- Plugins: ' + [
      req.length && `Required: ${nameList(req.map(p => p.name))} (install if missing, before any other work; always use).`,
      opt.length && `Optional: ${nameList(opt.map(p => p.name))} (use only if already installed; never install).`,
    ].filter(Boolean).join(' '),
    ...listed.map(p => `  - ${p.name}: ${use[p.id]}`),
  ];
}

// The files, each a `### file` section within the Files step, in the order they are created.

// Test first, but cheap: one red-green cycle per plan task, narrow quiet runs, and no test logs in the main conversation.
function testingRules(state) {
  const models = has(state, 'models');
  return [
    '- Testing: test first, in one cycle per plan task.',
    "  - Batch: write all of a task's tests in one pass (happy path, edge cases, error states), run them once to see them fail, then write the code until they all pass. Never cycle one test at a time; this overrides any skill or plugin that says to.",
    '  - Interfaces: the plan gives each task its exact function signatures, input and output types, and the cases to test. Tests and code are written against them, never against guesses.',
    "  - Scope: during a task, run only the task's own test files, with the test runner's quietest output. Never run the full suite, lint, type checks or the build then.",
    '  - Full suite: once per feature, with lint, type checks and the build, when all its tasks are done' + (models ? ', by `verifier`.' : '.') + ' Never once per task.',
    models
      ? '  - Output: tests run in the agents. An agent reports pass, or only the failing tests with their errors; never a full log. Debugging in the main conversation filters test output the same way.'
      : '  - Output: run tests in a subagent, or filter the output, so that only pass, or the failing tests with their errors, reaches the main conversation; never a full log.',
    ...(isGame(state) ? [DERIVED_RULES.game.testing] : []),
    '  - Commands: record here the exact command for one test file with minimal output, and the one for the full suite.',
    '  - Test pattern: ' + (isExisting(state)
      ? 'name here one existing test file that shows the setup, mocks and fixtures as the canonical one; with no tests yet, the first one written.'
      : 'once the first test file exists, name it here as the canonical one.') +
      ' New tests copy its setup, mocks and fixtures; do not read other test files for reference.',
  ];
}

function claudeMd(state) {
  const workflow = has(state, 'project'), ui = has(state, 'ui'), models = has(state, 'models');
  const data = derivedRules(state).data;
  return ['CLAUDE.md', [
    'At the project root. Every later session follows it. Keep it concise and under 200 lines: short rules, no long explanations. Detail that outgrows it goes into its own file, linked from here. It contains:',
    '',
    ...(workflow || has(state, 'platform')
      ? [isExisting(state) ? '- Project summary and the stack in use.' : '- Project summary and the approved tech stack.']
      : []),
    ...(workflow ? [
      '- Workflow: brainstorm, design, plan, test-first implementation, review. Nothing is implemented before its design and plan are approved. The approved design and plan are saved under `docs/`, where the agents read them.',
      ...testingRules(state),
    ] : []),
    ...(ui ? [isGame(state)
      ? `- Game design rules: they live in \`${UI_RULES_FILE}\`, not here. Read it before any work that touches gameplay, art, sound or the UI and follow its rules.`
      : `- UI rules: they live in \`${UI_RULES_FILE}\`, not here. Read it before any work that touches the UI and follow its rules.`] : []),
    ...(workflow ? [`- Glossary: \`${GLOSSARY_FILE}\` holds the project's own terms. Use them consistently in code, docs and conversation, and keep the glossary up to date as terms appear or change. Never add or change a term without the user's approval: show the term and its description first, and write it only once they confirm it (they may reword it).`] : []),
    ...(models ? ['- Model routing: a table of every agent in `.claude/agents/` with its model and the work it takes. Delegate each kind of work to its agent instead of doing it in the main conversation; this is a rule, not a suggestion. Brainstorming, planning and debugging stay in the main conversation because they need the user.'] : []),
    ...(workflow && models ? [
      '- Planning: the plan labels every task `complex` or `routine`; complex tasks go to `implementer-complex`, routine ones to `implementer-routine`.',
      "- Execution: run an approved plan through the agents, never inline. Each task goes to its implementer only. When all the feature's tasks are done, each check runs once, on the whole feature: `spec-checker`, `code-quality-reviewer`" +
        (uiReviewOn(state) ? ', `ui-consistency-reviewer` if the feature touches the UI' : '') +
        ', then `verifier`. Never review per task. Fixes go back to an implementer, and only the checks that failed run again. When all pass, `docs-updater` updates the docs and `git-chores` commits.',
    ] : []),
    ...plugins(state),
    ...(data.length ? [`- Sensitive data: ${data.join(' ')}`] : []),
    ...(models ? ['- Session model: set in `.claude/settings.json`; `/model` overrides it for one session.'] : []),
  ]];
}

function glossary(state) {
  if (!has(state, 'project')) return null;
  return [GLOSSARY_FILE, [
    'At the project root: the terms that name parts or aspects of this project (its features, concepts, roles and the like), each with a one- or two-sentence description, in alphabetical order. ' +
      (isExisting(state)
        ? 'Propose the terms the code and docs already use, and add the ones the user confirms. If the file already exists, keep its terms and only add to it.'
        : 'Propose the terms the answers above already establish, and add the ones the user confirms; with none yet, create it with a short intro and no terms.'),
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
    ...bullet('Interface languages', u.languages),
    ...bullet('Accessibility', u.accessibility && labelOf('accessibility', u.accessibility)),
  ];
  return lines.length ? [`Look and feel — \`${UI_RULES_FILE}\` and the first ${game ? 'prototype' : 'mockup'} start from these:`, '', ...lines, ''] : [];
}

function designMd(state) {
  if (!has(state, 'ui')) return null;
  const existing = isExisting(state);
  const derived = derivedRules(state);
  const rules = [
    ...applicableRules(state).filter(r => state.ui.builtins[r.id])
      .flatMap(r => bullet('', existing && r.existingPromptText ? r.existingPromptText : r.promptText)),
    ...state.ui.custom.filter(r => r.enabled).flatMap(r => bullet('', r.text)),
    ...derived.ui.flatMap(r => bullet('', r)),
  ];
  const game = isGame(state);
  const format = game
    ? "Lay it out as a game design document, with these sections in this order — Pillars (the three or four things the game must always be), Core Loop, Mechanics, Controls, Art Style, Audio, Menus & HUD, Tuning (where the values live), Assets (folder and naming scheme), Do's and Don'ts."
    : 'Use the DESIGN.md format: YAML frontmatter holding the design tokens (colors, typography, rounded, spacing, components), ' +
    "then these sections in this order — Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Components, Do's and Don'ts — " +
    'and a last `## Flows` section for how common tasks work.' +
    (derived.note ? ' For this terminal app, leave out what a terminal cannot show (typography, rounded corners, elevation, shapes) and describe output formats, key bindings and messages under Components and Flows.' : '');
  return [UI_RULES_FILE, [
    (existing
      ? `At the project root: an inventory of the existing ${game ? 'game' : 'UI'}. Fill it in from the code and leave out a section that does not apply.`
      : 'At the project root: a skeleton.') + ' ' + format +
      (rules.length ? ' Write the rules below under "Do\'s and Don\'ts".' : '') +
      ' This is the one design document' + (game ? '.' : `: if the impeccable plugin is installed, it reads and updates this same \`${UI_RULES_FILE}\`.`),
    '',
    ...lookAndFeel(state),
    ...(derived.note ? [derived.note, ''] : []),
    ...(rules.length ? ['Every feature must follow these rules:', '', ...rules] : ['No UI rules were chosen; still create the file.']),
  ]];
}

function settingsJson(state) {
  const models = has(state, 'models'), ui = has(state, 'ui'), workflow = has(state, 'project');
  if (!models && !ui && !workflow) return null;
  return ['.claude/settings.json', [
    ...(models ? [`- \`"model": "${modelIdOf(state.models.main)}"\` — the main conversation (brainstorming, planning, debugging).`] : []),
    ...(ui ? [`- One light hook that reminds when UI files change without a \`${UI_RULES_FILE}\` update${uiReviewOn(state) ? ' or a UI review' : ''}. If it can't be done reliably, skip it and say so.`] : []),
    // Read deny rules are what Claude Code honors for keeping files out of reach.
    ...(workflow ? [
      '- `permissions.deny`: `Read(...)` rules that keep generated and bulky files from being read by accident: dependency folders, build output, caches, coverage reports, lock files, minified bundles, and large data or media files. ' +
        `Write the rules for the ${isExisting(state) ? 'stack in use' : 'approved stack'} (for example \`Read(node_modules/**)\`, \`Read(dist/**)\`, \`Read(package-lock.json)\`), and add one whenever a new generated folder appears.` +
        (isExisting(state) ? ' Keep the deny rules already there.' : ''),
    ] : []),
  ]];
}

// Agents inherit no skills, so a required plugin's skills are preloaded into the agents it is for.
function agentSkills(state, kinds) {
  const lines = requiredPlugins(state).flatMap(p => {
    if (p.skillsFor === 'all') return [`- ${p.name}: every agent.`];
    const names = kinds.filter(k => p.skillsFor.includes(k.id)).map(k => code(k.agentName));
    return names.length ? [`- ${p.name}: ${nameList(names)}.`] : [];
  });
  if (!lines.length) return [];
  return [
    '',
    "Skills: an agent does not inherit skills from the main conversation, so preload each required plugin's skills with the `skills` frontmatter field. Find the exact skill names (`<plugin>:<skill>`) in each plugin's installed files, since a plugin installed in this session is not loaded yet, and list them in these agents:",
    '',
    ...lines,
    '',
    'If a plugin has no skill to preload, write its rule from `CLAUDE.md` into the body of those agents instead.',
  ];
}

function agentsDir(state) {
  const kinds = agentKinds(state);
  if (!kinds.length) return null;
  const models = has(state, 'models');
  return ['.claude/agents/', [
    `One file per agent: \`.claude/agents/<name>.md\`. Frontmatter: \`name\`, \`description\` (written from the purpose, so Claude Code knows when to delegate)` +
      (models ? ', `model`.' : '; no `model`, so it uses the session model.') + ' Body: instructions for that kind of work only.',
    '',
    models ? '| Agent | Model | Purpose |' : '| Agent | Purpose |',
    models ? '|---|---|---|' : '|---|---|',
    ...kinds.map(k => models
      ? `| \`${k.agentName}\` | \`${modelIdOf(state.models[k.id])}\` | ${agentPurpose(state, k)} |`
      : `| \`${k.agentName}\` | ${agentPurpose(state, k)} |`),
    ...agentSkills(state, kinds),
  ]];
}

function filesStep(state) {
  const files = [claudeMd(state), glossary(state), designMd(state), settingsJson(state), agentsDir(state)].filter(Boolean);
  const existing = isExisting(state);
  return ['Files', [
    `Create these files, in this order: ${nameList(files.map(([name]) => code(name)))}.`,
    ...(existing ? [
      '',
      '- Where a file already exists, merge into it instead of overwriting it: keep the project-specific content of `CLAUDE.md`' +
        (settingsJson(state) ? ', and merge `.claude/settings.json` keys.' : '.'),
      ...(agentsDir(state) ? ['- Never delete existing agents. If a name clashes, show the user both versions and ask.'] : []),
    ] : []),
    ...files.flatMap(([name, body]) => ['', `### ${name}`, '', ...body]),
  ]];
}

function finishStep(state) {
  return ['Finish', [
    `- Show the user a short summary of what you ${isExisting(state) ? 'created or changed' : 'created'}.`,
    ...(requiredPlugins(state).length ? ['- If you installed a plugin, tell the user to restart Claude Code (`claude --continue` keeps this conversation) so it loads.'] : []),
    '- Stop. Do not implement any product feature' + (isExisting(state) ? ' or change product code' : '') + '.' +
      (has(state, 'project') ? ' The first feature starts with brainstorming.' : ''),
  ]];
}

export function buildPrompt(state) {
  if (!ALL_PARTS.some(part => has(state, part))) return '';
  const steps = [techStackStep(state), gitStep(state), pluginStep(state), filesStep(state), finishStep(state)]
    .filter(Boolean)
    .map(([title, body], i) => [`## Step ${i + 1}: ${title}`, '', ...body]);
  const sections = [header(state), aboutProject(state), whereItRuns(state), ...steps];
  return sections.filter(lines => lines.length).map(lines => lines.join('\n')).join('\n\n') + '\n';
}
