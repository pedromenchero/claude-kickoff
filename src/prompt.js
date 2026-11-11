// buildPrompt(state) — a pure, deterministic function of the answers.
import { OPTIONS } from './catalog.js';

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

function header() {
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

function whereItRuns({ platform: p }) {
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
      : ['- Preferred languages or tools: none — suggest what fits best.']),
  ];
  return ['## Where it runs', '', ...lines];
}

function whatToDo() {
  return [
    '## What to do',
    '',
    '1. Propose a tech stack with one short reason per choice, tied to the answers above. Wait for my approval before creating any files.',
    '2. Create the files described below: `CLAUDE.md`, `.claude/settings.json`, one `.claude/agents/<name>.md` per agent, and the UI rules file.',
    '3. Show me a short summary of what you created.',
    '4. Stop.',
  ];
}

export function buildPrompt(state) {
  const sections = [header(), aboutProject(state), whereItRuns(state), whatToDo(state)];
  return sections.map(lines => lines.join('\n')).join('\n\n') + '\n';
}
