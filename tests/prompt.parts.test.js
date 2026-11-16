import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

// Step titles (without "Step n: ") and the file sections within the Files step, in order.
const sections = p => [...p.matchAll(/^##+ (?:Step \d+: )?(.+)$/gm)].map(m => m[1]);
const existing = () => S.setAnswer(S.defaultState(), 'project', 'kind', 'existing');
// An existing project that sets up only the given parts.
const only = (...parts) => S.setAnswer(existing(), 'project', 'parts', parts);

test('all parts are chosen by default', () => {
  expect(S.defaultState().project.parts).toEqual(['project', 'platform', 'ui', 'models']);
});

test('existing project: unanswered questions leave nothing behind', () => {
  const p = buildPrompt(existing());
  expect(sections(p)).not.toContain('About the project');
  expect(sections(p)).not.toContain('Where it runs');
  expect(p).not.toContain('one-sentence description');
  expect(p).not.toContain('Preferred languages or tools');
  expect(p).not.toMatch(/undefined|null|\[object/);
});

test('existing project: answered questions still appear', () => {
  let s = S.setAnswer(existing(), 'project', 'description', 'A recipe box');
  s = S.toggleMulti(s, 'platform', 'appTypes', 'web');
  const p = buildPrompt(s);
  expect(p).toContain('- Description: A recipe box');
  expect(p).toContain('- App type: Web');
  expect(p).not.toContain('Operating systems');
});

test('only UI rules: no models, agents routing or workflow', () => {
  const p = buildPrompt(only('ui'));
  expect(sections(p)).toEqual(['Tech stack', 'Git', 'Files', 'CLAUDE.md', 'DESIGN.md', '.claude/settings.json', '.claude/agents/', 'Finish']);
  expect(p).toContain('`DESIGN.md`');
  expect(p).not.toContain('"model"');
  expect(p).not.toContain('implementer-complex');
  expect(p).not.toMatch(/caveman|ponytail|superpowers/i);
  expect(p).not.toContain('Fable → Opus');
  expect(p).not.toContain('brainstorming');
  // The UI reviewer is still created, on the session model.
  expect(p).toContain('| Agent | Purpose |');
  expect(p).toMatch(/^\| `ui-consistency-reviewer` \| /m);
  expect(p).toContain('; no `model`, so it uses the session model.');
});

test('only UI rules, reviewer off: no agents at all', () => {
  const p = buildPrompt(S.setBuiltinRule(only('ui'), 'uiReview', false));
  expect(p).not.toContain('.claude/agents');
  expect(p).not.toContain('ui-consistency-reviewer');
});

test('only models: no DESIGN.md, UI reviewer or workflow', () => {
  const p = buildPrompt(only('models'));
  expect(sections(p)).toEqual(['Tech stack', 'Git', 'Files', 'CLAUDE.md', '.claude/settings.json', '.claude/agents/', 'Finish']);
  expect(p).toContain('"model": "claude-opus-5-5"');
  expect(p).toContain('`implementer-complex`');
  expect(p).not.toContain('### DESIGN.md');
  expect(p).not.toContain('ui-consistency-reviewer');
  expect(p).not.toContain('UI kit');
  expect(p).not.toContain('Workflow: brainstorm');
  expect(p).not.toMatch(/caveman|ponytail|superpowers/i);
  expect(p).not.toContain('reminds when UI files change');
});

test('only Project: CLAUDE.md with the process and the glossary, nothing else', () => {
  const p = buildPrompt(only('project'));
  expect(sections(p)).toEqual(['Tech stack', 'Git', 'Files', 'CLAUDE.md', 'GLOSSARY.md', 'Finish']);
  expect(p).toContain('Workflow: brainstorm');
  expect(p).toContain('- Plugins: Optional: Superpowers, Caveman and Ponytail (use only if already installed; never install).');
  expect(p).toContain('  - Superpowers: Use its skills for brainstorming');
  expect(p).toContain('  - Caveman: Use for replies to the user, agent start prompts and all agent-to-agent messages, reports included.');
  expect(p).toContain('Never for code, comments, commits, docs, plans or agent files.');
  expect(p).toContain('  - Ponytail: Apply when writing code');
  expect(p).not.toContain('.claude/settings.json');
  expect(p).not.toContain('.claude/agents');
  expect(p).not.toContain('DESIGN.md');
});

test('Project without Models: no named-agent integration', () => {
  const p = buildPrompt(only('project', 'ui'));
  expect(p).toContain('Workflow: brainstorm');
  expect(p).not.toContain('implementer-complex');
  expect(p).not.toContain('Planning: the planner labels');
  expect(p).toContain('  - Superpowers: Use its skills');
  expect(p).not.toContain('subagent-driven flow');
  expect(p).toContain('  - Caveman:');
  expect(p).toContain('  - Ponytail:');
});

test('answer-based review checks reach the UI reviewer even without the models part', () => {
  const p = buildPrompt(S.setAnswer(only('ui'), 'ui', 'accessibility', 'strict'));
  expect(p).toMatch(/`ui-consistency-reviewer`[^\n]*keyboard-only and screen-reader/);
});

test('no parts chosen: no prompt', () => {
  expect(buildPrompt(only())).toBe('');
});

test('new projects ignore the parts answer', () => {
  const s = S.setAnswer(S.defaultState(), 'project', 'kind', 'new');
  expect(buildPrompt(S.setAnswer(s, 'project', 'parts', []))).toBe(buildPrompt(s));
});

// A step that is greyed out keeps its answers out of the prompt, even ones filled in earlier.
test('Project left out: its answers stay out', () => {
  const p = buildPrompt(S.setAnswer(only('ui'), 'project', 'description', 'A recipe box'));
  expect(p).not.toContain('A recipe box');
});

test('only UI rules: look-and-feel answers still shape the rules', () => {
  let s = S.setAnswer(only('ui'), 'ui', 'accessibility', 'strict');
  s = S.setAnswer(s, 'ui', 'theme', 'both');
  s = S.setAnswer(s, 'ui', 'languages', 'English, Spanish');
  const p = buildPrompt(s);
  expect(p).toContain('keyboard-only');
  expect(p).toContain('light and dark mode');
  expect(p).toContain('- Interface languages: English, Spanish');
});

test('UI left out: look-and-feel answers and the rules they imply stay out', () => {
  let s = S.setAnswer(only('project', 'models'), 'ui', 'accessibility', 'strict');
  s = S.setAnswer(s, 'ui', 'feel', 'playful');
  const p = buildPrompt(s);
  expect(p).not.toContain('keyboard-only');
  expect(p).not.toContain('Playful');
});

test('Where it runs left out: its answers and the rules they imply stay out', () => {
  let s = S.toggleMulti(only('project', 'models'), 'platform', 'data', 'payments');
  s = S.toggleMulti(s, 'platform', 'appTypes', 'web');
  const p = buildPrompt(s);
  expect(p).not.toContain('Where it runs');
  expect(p).not.toContain('payment provider');
  expect(buildPrompt(S.setAnswer(s, 'project', 'parts', ['platform', 'models']))).toContain('payment provider');
});

test('only Where it runs: its answers and a CLAUDE.md summary, no workflow', () => {
  const p = buildPrompt(S.toggleMulti(only('platform'), 'platform', 'appTypes', 'web'));
  expect(sections(p)).toEqual(['Where it runs', 'Tech stack', 'Git', 'Files', 'CLAUDE.md', 'Finish']);
  expect(p).toContain('- Project summary and the stack in use.');
  expect(p).not.toMatch(/caveman|ponytail|superpowers/i);
});
