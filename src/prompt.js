// buildPrompt(state) — a pure, deterministic function of the answers.
import { OPTIONS, BUILTIN_RULES, WORK_KINDS, DERIVED_RULES } from './catalog.js';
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

const isExisting = state => state.project.kind === 'existing';

// How many languages a free-text answer names ("English, Spanish and French" → 3).
export function languageCount(text) {
  return (text ?? '').split(/[,;/\n]|\band\b/i).map(t => t.trim()).filter(Boolean).length;
}

// Rules implied by the answers. `ui` joins the UI rules, `data` goes into CLAUDE.md,
// and `review` adds checks to the reviewer agents.
export function derivedRules(state) {
  const { project: p, platform: f } = state;
  const ui = [], data = [], review = { uiReview: [], codeQuality: [] };
  const add = (r, list, agent) => { list.push(r.rule); review[agent].push(r.review); };
  if (p.accessibility === 'strict') add(DERIVED_RULES.a11y, ui, 'uiReview');
  if (p.theme === 'both') add(DERIVED_RULES.themes, ui, 'uiReview');
  if (languageCount(p.languages) >= 2) add(DERIVED_RULES.i18n, ui, 'uiReview');
  if (f.data.includes('personal')) add(DERIVED_RULES.personal, data, 'codeQuality');
  if (f.data.includes('payments')) add(DERIVED_RULES.payments, data, 'codeQuality');
  const kit = BUILTIN_RULES.find(r => r.id === 'uiKit');
  if (state.ui.builtins.uiKit) review.uiReview.unshift(kit.review);
  const cliOnly = f.appTypes.length === 1 && f.appTypes[0] === 'cli';
  return { ui, data, review, cliOnly };
}

function header(state) {
  if (isExisting(state)) {
    return [
      '# Add the project setup to an existing codebase',
      '',
      'You are Claude Code, opening a project that already has code and that uses the superpowers plugin and its test-first workflow. ' +
        'Your job right now is to lay the foundations — the rules, agents and settings every later feature will follow — around the code that is already here, without changing product code.',
    ];
  }
  return [
    '# New project setup',
    '',
    'You are Claude Code, opening a brand-new project that uses the superpowers plugin and its test-first workflow. ' +
      'Your job right now is to lay the project\'s foundations — the rules, agents and settings every later feature will follow — not to build features.',
  ];
}

function aboutProject({ project: p }) {
  const lines = [];
  if (!trim(p.description)) {
    lines.push('No description was given. Before anything else, ask me for a one-sentence description of the project.');
  }
  const feel = p.feel === 'other' ? p.feelOther : p.feel && labelOf('feel', p.feel);
  lines.push(
    ...bullet('Description', p.description),
    ...bullet('Who uses it', p.audience && labelOf('audience', p.audience)),
    ...bullet('Day-one jobs', p.keyJobs),
    ...bullet('How it should feel', feel),
    ...bullet('Light or dark', p.theme && labelOf('theme', p.theme)),
    ...bullet('Interface languages', p.languages),
    ...bullet('Accessibility', p.accessibility && labelOf('accessibility', p.accessibility)),
  );
  return ['## About the project', '', ...lines];
}

function whereItRuns(state) {
  const p = state.platform;
  const one = key => p[key] && labelOf(key, p[key]);
  const lines = [
    ...bullet('App type', labelsOf('appTypes', p.appTypes)),
    ...bullet('Operating systems', labelsOf('os', p.os)),
    ...bullet('Who can reach it', one('reach')),
    ...bullet('Works offline', one('offline')),
    ...bullet('User accounts', one('accounts')),
    ...bullet('Data it keeps', labelsOf('data', p.data)),
    ...bullet('Expected size', one('scale')),
    ...bullet('Must connect to', p.integrations),
    ...(trim(p.preferences)
      ? bullet('Preferred languages or tools', p.preferences)
      : [isExisting(state)
        ? '- Preferred languages or tools: none given. Use the stack already in the code.'
        : '- Preferred languages or tools: none — suggest what fits best.']),
  ];
  return ['## Where it runs', '', ...lines];
}

function whatToDo(state) {
  if (isExisting(state)) {
    return [
      '## What to do',
      '',
      '1. Read the codebase first — README, package and manifest files, and any existing `CLAUDE.md` and `.claude/` — and summarize the stack actually in use, noting where the answers above disagree with the code. Wait for my approval before creating or changing any files.',
      '2. Create the files described below: `CLAUDE.md`, `.claude/settings.json`, one `.claude/agents/<name>.md` per agent, and the UI rules file. Where a file already exists, merge into it: keep the project-specific content of an existing `CLAUDE.md`, and merge `.claude/settings.json` keys instead of overwriting them. Never delete existing agents; if a name clashes, show me both versions and ask.',
      '3. Show me a short summary of what you created or changed.',
      '4. Stop.',
    ];
  }
  return [
    '## What to do',
    '',
    '1. Propose a tech stack with one short reason per choice, tied to the answers above. Wait for my approval before creating any files.',
    '2. Create the files described below: `CLAUDE.md`, `.claude/settings.json`, one `.claude/agents/<name>.md` per agent, and the UI rules file.',
    '3. Show me a short summary of what you created.',
    '4. Stop.',
  ];
}

const UI_RULES_FILE = 'docs/ui/ui-rules.md';
const uiReviewOn = state => state.ui.builtins.uiReview;
const agentKinds = state => WORK_KINDS.filter(k => k.agentName && (k.id !== 'uiReview' || uiReviewOn(state)));
const modelIdOf = id => getModel(id)?.modelId;

function claudeMd(state) {
  const lines = [
    '## CLAUDE.md',
    '',
    'Write a `CLAUDE.md` at the project root that every later session follows. It must contain these parts.',
    '',
    '- Project summary and the approved tech stack.',
    '- Workflow: follow the superpowers process (brainstorm, design, plan, test-first implementation, review). Write the failing test before the code. Nothing is implemented before its design and plan are approved.',
    `- UI rules: the rules listed under "UI rules" below, with a pointer to the UI rules file (\`${UI_RULES_FILE}\`).`,
    '- Model routing: the table of agents and models from "Models and agents" below. Delegate each kind of work to its agent instead of doing it in the main conversation. Brainstorming, planning and debugging stay in the main conversation because they need to talk with me.',
    '- Planning: the planner labels every task `complex` or `routine`; complex tasks go to `implementer-complex`, routine ones to `implementer-routine`.',
    '- Superpowers integration: when executing a plan, always use superpowers\' subagent-driven flow, never inline execution. ' +
      'Use the named agents instead of superpowers\' default implementer and reviewer subagents (implementer, spec check, code quality review)' +
      (uiReviewOn(state) ? ', and add `ui-consistency-reviewer` for UI-affecting tasks' : '') +
      '. Verification goes to `verifier` and git chores to `git-chores` rather than being repeated by implementers. The named agents replace the superpowers defaults; no review runs twice.',
    ...(derivedRules(state).data.length
      ? [`- Sensitive data: ${derivedRules(state).data.join(' ')}`]
      : []),
    '- Fallback: the fallback rule from "Models and agents" below.',
    '- Session model: the main conversation model is set in `.claude/settings.json`; `/model` overrides it for one session.',
  ];
  return lines;
}

function uiRules(state) {
  const existing = isExisting(state);
  const derived = derivedRules(state);
  const rules = [
    ...BUILTIN_RULES.filter(r => state.ui.builtins[r.id])
      .flatMap(r => bullet('', existing && r.existingPromptText ? r.existingPromptText : r.promptText)),
    ...state.ui.custom.filter(r => r.enabled).flatMap(r => bullet('', r.text)),
    ...derived.ui.flatMap(r => bullet('', r)),
  ];
  const file = existing
    ? `Create the UI rules file at \`${UI_RULES_FILE}\` as an inventory of the existing UI, in three sections — Visual tokens, Components, Flows — ` +
      'filled in from the code. The existing UI is the baseline; later features add to it instead of inventing their own.'
    : `Create the UI rules file at \`${UI_RULES_FILE}\` as a skeleton with three sections — Visual tokens, Components, Flows — ` +
      'and a note that the first approved mockup fills them in. Later features add to it instead of inventing their own.';
  return [
    '## UI rules',
    '',
    ...(derived.cliOnly ? [DERIVED_RULES.cliOnly, ''] : []),
    ...(rules.length ? ['Every feature must follow these rules.', '', ...rules] : ['No UI rules were chosen; still create the UI rules file.']),
    '',
    file,
  ];
}

function modelsAndAgents(state) {
  const main = state.models.main;
  const { review } = derivedRules(state);
  const agents = agentKinds(state).map(k => {
    const m = state.models[k.id];
    const fb = m.fallback ? `\`${modelIdOf(m.fallback)}\`` : 'none';
    const purpose = [k.purpose, ...(review[k.id] ?? [])].join(' ');
    return `- \`${k.agentName}\` — model \`${modelIdOf(m.primary)}\`, fallback ${fb} — ${purpose}`;
  });
  return [
    '## Models and agents',
    '',
    `Main conversation (brainstorming, planning, debugging): write \`{ "model": "${modelIdOf(main.primary)}" }\` into \`.claude/settings.json\`` +
      (main.fallback ? `; its fallback is \`${modelIdOf(main.fallback)}\`.` : '.'),
    '',
    'Create one agent file per line below at `.claude/agents/<name>.md`, with frontmatter `name`, `description` (from the purpose given, written so Claude Code knows when to delegate to it) and `model`, and instructions limited to that kind of work.',
    '',
    ...agents,
    '',
    'Fallback rule: if an agent\'s model is unavailable (for example, out of quota), use the fallback listed for it; if none is listed, or that one is unavailable too, continue down the chain Fable → Opus → Sonnet → Haiku. Keep working and tell me in one line that it happened. Never downgrade silently; stop and ask only when no model below is available.',
    '',
    'Record each agent\'s model and fallback in the routing table in `CLAUDE.md`, since agent files only hold the model.',
  ];
}

function enforcement(state) {
  return [
    '## Enforcement',
    '',
    ...(uiReviewOn(state)
      ? ['`ui-consistency-reviewer` runs before any UI-affecting feature counts as done. Its scope is only the feature currently being built — the files it changed plus the shared components and flows those files touch — never the whole app.', '']
      : []),
    'Routing is a rule, not a suggestion: each kind of work goes to its agent and model.',
    '',
    `Then add one light hook in \`.claude/settings.json\` (next to the \`model\` key) that reminds when UI files change without a UI rules update${uiReviewOn(state) ? ' or a UI review' : ''}; if it can't be done reliably, skip it and say so.`,
  ];
}

function doNotBuild(state) {
  return [
    '## Do not build features',
    '',
    'Do not implement any product feature. The setup ends here; the first feature starts with brainstorming.' +
      (isExisting(state) ? ' Do not change product code.' : ''),
  ];
}

export function buildPrompt(state) {
  const sections = [
    header(state), aboutProject(state), whereItRuns(state), whatToDo(state),
    claudeMd(state), uiRules(state), modelsAndAgents(state), enforcement(state), doNotBuild(state),
  ];
  return sections.map(lines => lines.join('\n')).join('\n\n') + '\n';
}
