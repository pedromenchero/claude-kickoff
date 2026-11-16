// buildPrompt(state) — a pure, deterministic function of the answers.
import { OPTIONS, BUILTIN_RULES, WORK_KINDS, DERIVED_RULES, PLUGINS, shellCommands, isTerminalOnly, ruleApplies } from './catalog.js';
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

// Which parts the prompt sets up. New projects get everything; an existing project only what was picked.
const ALL_PARTS = ['project', 'platform', 'ui', 'models'];
export const includesPart = (state, part) => (isExisting(state) ? state.project.parts : ALL_PARTS).includes(part);
const has = includesPart;

// The chosen app types; none when the "Where it runs" step is left out.
const appTypesOf = state => (has(state, 'platform') ? state.platform.appTypes : []);
// Only terminal apps (CLI and/or terminal UI): no light or dark choice and no "who can reach it".
export const terminalOnly = state => isTerminalOnly(appTypesOf(state));
// Built-in UI rules that fit the chosen app types.
export const applicableRules = state => BUILTIN_RULES.filter(r => ruleApplies(r, appTypesOf(state)));
const ruleOn = (state, id) => state.ui.builtins[id] && applicableRules(state).some(r => r.id === id);

// What "UI" means for a terminal-only app, or null.
function terminalNote(state) {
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
  if (p.accessibility === 'strict') add(terminal ? DERIVED_RULES.a11yTerminal : DERIVED_RULES.a11y, ui, 'uiReview');
  if (terminal) add(DERIVED_RULES.termColors, ui, 'uiReview');
  else if (p.theme === 'both') add(DERIVED_RULES.themes, ui, 'uiReview');
  if (f.appTypes.includes('tui')) add(DERIVED_RULES.tui, ui, 'uiReview');
  if (languageCount(p.languages) >= 2) add(DERIVED_RULES.i18n, ui, 'uiReview');
  if (f.data.includes('personal')) add(DERIVED_RULES.personal, data, 'codeQuality');
  if (f.data.includes('payments')) add(DERIVED_RULES.payments, data, 'codeQuality');
  const kit = BUILTIN_RULES.find(r => r.id === 'uiKit');
  if (ruleOn(state, 'uiKit')) review.uiReview.unshift(kit.review);
  return { ui, data, review, terminal: terminalNote(state) };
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
      'You are Claude Code, opening a project that already has code' +
        (has(state, 'project') ? ' and that follows a test-first workflow' : '') + '. ' +
        `Your job right now is to add ${partsPhrase(state)} around the code that is already here, without changing product code. Set up only what this prompt describes and leave everything else as it is.`,
    ];
  }
  return [
    '# New project setup',
    '',
    'You are Claude Code, opening a brand-new project that follows a test-first workflow. ' +
      'Your job right now is to lay the project\'s foundations — the rules, agents and settings every later feature will follow — not to build features.',
  ];
}

function aboutProject(state) {
  if (!has(state, 'project')) return [];
  const p = state.project;
  const lines = [];
  if (!trim(p.description) && !isExisting(state)) {
    lines.push('No description was given. Before anything else, ask me for a one-sentence description of the project.');
  }
  lines.push(
    ...bullet('Description', p.description),
    ...bullet('Who uses it', p.audience && labelOf('audience', p.audience)),
    ...bullet('Day-one jobs', p.keyJobs),
  );
  if (!lines.length) return [];
  return ['## About the project', '', ...lines];
}

function whereItRuns(state) {
  if (!has(state, 'platform')) return [];
  const p = state.platform;
  const one = key => p[key] && labelOf(key, p[key]);
  const lines = [
    ...bullet('App type', labelsOf('appTypes', p.appTypes)),
    ...bullet('Operating systems', labelsOf('os', p.os)),
    ...bullet('Who can reach it', !terminalOnly(state) && one('reach')),
    ...bullet('User accounts', one('accounts')),
    ...bullet('Expected size', one('scale')),
    ...bullet('Works offline', one('offline')),
    ...bullet('Data it keeps', labelsOf('data', p.data)),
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
const ifInstalled = (state, id) => (isRequired(state, id) ? `the ${id} plugin is required: ` : `if the ${id} plugin is installed, `);
const nameList = names => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);

function installStep(state) {
  const req = requiredPlugins(state);
  if (!req.length) return [];
  return [
    `Make sure the required plugins are installed: ${nameList(req.map(p => p.name))}. Check with \`claude plugin list\`, and install each missing one by running its commands in the shell:`,
    ...req.map(p => `   - ${p.name}: ${shellCommands(p).map(c => `\`${c}\``).join(', then ')}`),
    '   If a command fails, give me the `/plugin` commands to run instead.',
  ];
}

// Numbers the steps; a step may be several lines, whose first line gets the number.
const numbered = steps => steps.filter(s => s.length).map((s, i) => [`${i + 1}. ${s[0]}`, ...s.slice(1)]).flat();

function summaryStep(state, text) {
  return requiredPlugins(state).length
    ? `${text} If you installed a plugin, tell me to restart Claude Code (\`claude --continue\` keeps this conversation) so it loads.`
    : text;
}

// Every project needs a git repository: a remote if I have one, a local one at least.
const GIT_STEP = 'Ask me for the URL of a remote git repository (for example on GitHub). If I give one, connect it as `origin`. ' +
  'If I have none, run `git init` for a local repository and tell me it is local only. Never create a remote repository yourself.';

function whatToDo(state) {
  if (isExisting(state)) {
    const files = [
      '`CLAUDE.md`',
      (has(state, 'models') || has(state, 'ui')) && '`.claude/settings.json`',
      agentKinds(state).length && (has(state, 'models') ? 'one `.claude/agents/<name>.md` per agent' : 'the agent file'),
      has(state, 'ui') && `\`${UI_RULES_FILE}\``,
      has(state, 'project') && `\`${GLOSSARY_FILE}\``,
    ].filter(Boolean);
    const list = files.length > 1 ? `${files.slice(0, -1).join(', ')} and ${files.at(-1)}` : files[0];
    const answered = aboutProject(state).length || whereItRuns(state).length;
    return [
      '## What to do',
      '',
      ...numbered([
        ['Read the codebase first — README, package and manifest files, and any existing `CLAUDE.md` and `.claude/` — and summarize the stack actually in use' +
          (answered ? ', noting where the answers above disagree with the code' : '') + '. Wait for my approval before creating or changing any files.'],
        [`If the project is not a git repository yet, or has no remote: ${GIT_STEP.replace(/^Ask/, 'ask')}`],
        installStep(state),
        [`Create the files described below: ${list}. Where a file already exists, merge into it: keep the project-specific content of an existing \`CLAUDE.md\`` +
          (files.includes('`.claude/settings.json`') ? ', and merge `.claude/settings.json` keys instead of overwriting them' : '') + '.' +
          (agentKinds(state).length ? ' Never delete existing agents; if a name clashes, show me both versions and ask.' : '')],
        [summaryStep(state, 'Show me a short summary of what you created or changed.')],
        ['Stop.'],
      ]),
    ];
  }
  return [
    '## What to do',
    '',
    ...numbered([
      ['Propose a tech stack with one short reason per choice, tied to the answers above. Wait for my approval before creating any files.'],
      [GIT_STEP],
      installStep(state),
      [`Create the files described below: \`CLAUDE.md\`, \`.claude/settings.json\`, one \`.claude/agents/<name>.md\` per agent, \`DESIGN.md\` and \`${GLOSSARY_FILE}\`.`],
      [summaryStep(state, 'Show me a short summary of what you created.')],
      ['Stop.'],
    ]),
  ];
}

// The project's own terms, kept at the root. No term goes in without the user's approval.
const GLOSSARY_FILE = 'GLOSSARY.md';
const GLOSSARY_ASK = 'Never add or change a term without asking me first: show me the term and its description, and write it only after I confirm it (I may reword it).';

// Root DESIGN.md in the DESIGN.md format, so tools like Impeccable read and update the same file.
const UI_RULES_FILE = 'DESIGN.md';
const uiReviewOn = state => has(state, 'ui') && state.ui.builtins.uiReview;
// Agents to create: all of them with the models part; otherwise only the UI reviewer, if UI rules want one.
const agentKinds = state => WORK_KINDS.filter(k => k.agentName && (k.id === 'uiReview'
  ? uiReviewOn(state)
  : has(state, 'models')));
const agentPurpose = (state, k) => [k.purpose, ...(derivedRules(state).review[k.id] ?? [])].join(' ');
const modelIdOf = id => getModel(id)?.modelId;

function claudeMd(state) {
  const workflow = has(state, 'project'), ui = has(state, 'ui'), models = has(state, 'models');
  const data = derivedRules(state).data;
  const req = requiredPlugins(state), opt = PLUGINS.filter(p => !isRequired(state, p.id));
  // Caveman and Ponytail lines belong to the workflow, or come along when the plugin is required.
  const integration = id => workflow || isRequired(state, id);
  return [
    '## CLAUDE.md',
    '',
    'Write a `CLAUDE.md` at the project root that every later session follows. It must contain these parts.',
    '',
    ...(workflow || has(state, 'platform')
      ? [isExisting(state) ? '- Project summary and the stack in use.' : '- Project summary and the approved tech stack.']
      : []),
    ...(workflow ? [
      '- Workflow: brainstorm, design, plan, test-first implementation, review. Write the failing test before the code. Nothing is implemented before its design and plan are approved. ' +
        (isRequired(state, 'superpowers') ? 'The superpowers plugin is required: use its skills for each of these steps.' : 'If the superpowers plugin is installed, use its skills for each of these steps.'),
    ] : []),
    ...(workflow || req.length ? [
      '- Plugins: ' + [
        req.length && `${nameList(req.map(p => p.name))} ${req.length > 1 ? 'are' : 'is'} required: ${req.length > 1 ? 'they' : 'it'} must be installed and used as described here; if ${req.length > 1 ? 'one' : 'it'} is missing, install it before any other work.`,
        opt.length && `${nameList(opt.map(p => p.name))} ${opt.length > 1 ? 'are' : 'is'} optional: use ${opt.length > 1 ? 'them' : 'it'} only if already installed, and never install ${opt.length > 1 ? 'them' : 'it'} yourself.`,
      ].filter(Boolean).join(' '),
    ] : []),
    ...(ui ? [`- UI rules: they live in \`${UI_RULES_FILE}\` at the project root, not here. Read it before any work that touches the UI and follow its rules.`] : []),
    ...(workflow ? [`- Glossary: \`${GLOSSARY_FILE}\` at the project root holds the terms that name parts or aspects of this project. Use them consistently in code, docs and conversation. When a new term comes up or a term's meaning changes, keep the glossary up to date. ${GLOSSARY_ASK}`] : []),
    ...(models ? ['- Model routing: the table of agents and models from "Models and agents" below. Delegate each kind of work to its agent instead of doing it in the main conversation. Brainstorming, planning and debugging stay in the main conversation because they need to talk with me.'] : []),
    ...(workflow && models ? [
      '- Planning: the planner labels every task `complex` or `routine`; complex tasks go to `implementer-complex`, routine ones to `implementer-routine`.',
      `- Superpowers integration: ${ifInstalled(state, 'superpowers')}when executing a plan, always use superpowers' subagent-driven flow, never inline execution. ` +
        'Use the named agents instead of superpowers\' default implementer and reviewer subagents (implementer, spec check, code quality review)' +
        (uiReviewOn(state) ? ', and add `ui-consistency-reviewer` for UI-affecting tasks' : '') +
        '. Verification goes to `verifier` and git chores to `git-chores` rather than being repeated by implementers. The named agents replace the superpowers defaults; no review runs twice.',
    ] : []),
    ...(integration('caveman') ? [
      `- Caveman integration: ${ifInstalled(state, 'caveman')}use it for chat replies to me, for the prompt you give an agent when you start it, and for every message between agents, including their reports back. Code, comments, commits, docs, plans and agent definition files stay in normal prose.`,
    ] : []),
    ...(integration('ponytail') ? [
      `- Ponytail integration: ${ifInstalled(state, 'ponytail')}follow it when writing code: no extra layers, helpers or options nobody asked for. It never overrides the workflow: tests, reviews and approved designs still come first.`,
    ] : []),
    ...(data.length ? [`- Sensitive data: ${data.join(' ')}`] : []),
    ...(models ? [
      '- Session model: the main conversation model is set in `.claude/settings.json`; `/model` overrides it for one session.',
    ] : []),
  ];
}

function glossary(state) {
  if (!has(state, 'project')) return [];
  return [
    `## ${GLOSSARY_FILE}`,
    '',
    `Create \`${GLOSSARY_FILE}\` at the project root: the terms that name parts or aspects of this project (its features, concepts, roles and the like), each with a one- or two-sentence description, in alphabetical order.` +
      (isExisting(state)
        ? ' Fill it from the terms the code and docs already use. If it already exists, keep its terms and only add to it.'
        : ' Start it with the terms the answers above already establish; if there are none yet, create it with a short intro and no terms.'),
    '',
    GLOSSARY_ASK,
  ];
}

function lookAndFeel(state) {
  const u = state.ui;
  const feel = u.feel === 'other' ? u.feelOther : u.feel && labelOf('feel', u.feel);
  const lines = [
    ...bullet('How it should feel', feel),
    ...bullet('Light or dark', !terminalOnly(state) && u.theme && labelOf('theme', u.theme)),
    ...bullet('Interface languages', u.languages),
    ...bullet('Accessibility', u.accessibility && labelOf('accessibility', u.accessibility)),
  ];
  return lines.length ? [`Look and feel — \`${UI_RULES_FILE}\` and the first mockup start from these:`, '', ...lines, ''] : [];
}

function uiRules(state) {
  if (!has(state, 'ui')) return [];
  const existing = isExisting(state);
  const derived = derivedRules(state);
  const rules = [
    ...applicableRules(state).filter(r => state.ui.builtins[r.id])
      .flatMap(r => bullet('', existing && r.existingPromptText ? r.existingPromptText : r.promptText)),
    ...state.ui.custom.filter(r => r.enabled).flatMap(r => bullet('', r.text)),
    ...derived.ui.flatMap(r => bullet('', r)),
  ];
  const format = 'in the DESIGN.md format: YAML frontmatter holding the design tokens (colors, typography, rounded, spacing, components), ' +
    "then these sections in this order — Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Components, Do's and Don'ts — " +
    'and a last `## Flows` section for how common tasks work.' +
    (derived.terminal ? ' For this terminal app, leave out what a terminal cannot show (typography, rounded corners, elevation, shapes) and describe output formats, key bindings and messages under Components and Flows.' : '');
  const file = [
    existing
      ? `Create \`${UI_RULES_FILE}\` at the project root as an inventory of the existing UI, ${format} Fill it in from the code and leave out a section that does not apply. ` +
        `The existing UI is the baseline; later features add to it instead of inventing their own. If a \`${UI_RULES_FILE}\` already exists, merge into it instead of overwriting it.`
      : `Create \`${UI_RULES_FILE}\` at the project root as a skeleton, ${format} Note in it that the first approved mockup fills it in. Later features add to it instead of inventing their own.`,
    ...(rules.length ? ['Write the rules above under "Do\'s and Don\'ts".'] : []),
    `This is the one design document: if the impeccable plugin is installed, it reads and updates this same \`${UI_RULES_FILE}\`.`,
  ].join(' ');
  return [
    '## UI rules',
    '',
    ...lookAndFeel(state),
    ...(derived.terminal ? [derived.terminal, ''] : []),
    ...(rules.length ? ['Every feature must follow these rules.', '', ...rules] : [`No UI rules were chosen; still create \`${UI_RULES_FILE}\`.`]),
    '',
    file,
    ...(uiReviewOn(state) && !has(state, 'models')
      ? ['', `Create one agent, \`ui-consistency-reviewer\`, at \`.claude/agents/ui-consistency-reviewer.md\`, with frontmatter \`name\` and \`description\`, and no \`model\`, so it uses the session model. Its purpose: ${agentPurpose(state, WORK_KINDS.find(k => k.id === 'uiReview'))}`]
      : []),
  ];
}

function modelsAndAgents(state) {
  if (!has(state, 'models')) return [];
  const agents = agentKinds(state).map(k => {
    return `- \`${k.agentName}\` — model \`${modelIdOf(state.models[k.id])}\` — ${agentPurpose(state, k)}`;
  });
  return [
    '## Models and agents',
    '',
    `Main conversation (brainstorming, planning, debugging): write \`{ "model": "${modelIdOf(state.models.main)}" }\` into \`.claude/settings.json\`.`,
    '',
    'Create one agent file per line below at `.claude/agents/<name>.md`, with frontmatter `name`, `description` (from the purpose given, written so Claude Code knows when to delegate to it) and `model`, and instructions limited to that kind of work.',
    '',
    ...agents,
  ];
}

function enforcement(state) {
  const ui = has(state, 'ui'), models = has(state, 'models');
  if (!ui && !models) return [];
  return [
    '## Enforcement',
    '',
    ...(uiReviewOn(state)
      ? ['`ui-consistency-reviewer` runs before any UI-affecting feature counts as done. Its scope is only the feature currently being built — the files it changed plus the shared components and flows those files touch — never the whole app.', '']
      : []),
    ...(models ? ['Routing is a rule, not a suggestion: each kind of work goes to its agent and model.', ''] : []),
    ...(ui
      ? [`${models ? 'Then add' : 'Add'} one light hook in \`.claude/settings.json\`${models ? ' (next to the `model` key)' : ''} that reminds when UI files change without a \`${UI_RULES_FILE}\` update${uiReviewOn(state) ? ' or a UI review' : ''}; if it can't be done reliably, skip it and say so.`]
      : []),
  ].filter((l, i, a) => !(l === '' && i === a.length - 1));
}

function doNotBuild(state) {
  return [
    '## Do not build features',
    '',
    'Do not implement any product feature. The setup ends here' +
      (has(state, 'project') ? '; the first feature starts with brainstorming.' : '.') +
      (isExisting(state) ? ' Do not change product code.' : ''),
  ];
}

export function buildPrompt(state) {
  if (!ALL_PARTS.some(part => has(state, part))) return '';
  const sections = [
    header(state), aboutProject(state), whereItRuns(state), whatToDo(state),
    claudeMd(state), glossary(state), uiRules(state), modelsAndAgents(state), enforcement(state), doNotBuild(state),
  ];
  return sections.filter(lines => lines.length).map(lines => lines.join('\n')).join('\n\n') + '\n';
}
