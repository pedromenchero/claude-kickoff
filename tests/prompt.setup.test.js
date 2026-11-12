import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

const sections = p => [...p.matchAll(/^## (.+)$/gm)].map(m => m[1]);

test('sections in order', () => {
  expect(sections(buildPrompt(S.defaultState()))).toEqual(
    ['About the project', 'Where it runs', 'What to do', 'CLAUDE.md', 'UI rules', 'Models and agents', 'Enforcement', 'Do not build features']);
});

test('agents and settings use model ids and fallbacks', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).toContain('"model": "claude-opus-5-5"');
  expect(p).toMatch(/- `implementer-complex` — model `claude-fable-5-2`, fallback `claude-opus-5-5` — /);
  expect(p).toMatch(/- `git-chores` — model `claude-haiku-5-5`, fallback none — /);
  expect(p).toContain('Fable → Opus → Sonnet → Haiku');
  expect(p).toContain('never inline execution');
});

test('ui rules: disabled omitted, custom multi-line indented, blanks skipped', () => {
  let s = S.setBuiltinRule(S.defaultState(), 'sameFlow', false);
  s = S.addCustomRule(s, 'Destructive actions ask first\nand offer undo');
  s = S.addCustomRule(s, '   ');
  s = S.addCustomRule(s, 'Hidden'); s = S.updateCustomRule(s, 'r3', { enabled: false });
  const p = buildPrompt(s);
  expect(p).not.toContain('resembles an existing one');
  expect(p).toContain('- Destructive actions ask first\n  and offer undo');
  expect(p).not.toContain('Hidden');
  expect(p).not.toMatch(/^-\s*$/m);
});

test('no rules enabled still asks for the UI rules file', () => {
  let s = S.defaultState();
  for (const id of Object.keys(s.ui.builtins)) s = S.setBuiltinRule(s, id, false);
  const p = buildPrompt(s);
  expect(p).toContain('No UI rules were chosen');
  expect(p).not.toContain('ui-consistency-reviewer');
});

test('markup in custom rules is passed through literally', () => {
  const p = buildPrompt(S.addCustomRule(S.defaultState(), '<img src=x onerror=alert(1)>'));
  expect(p).toContain('- <img src=x onerror=alert(1)>');
});

test('fallback rule: listed fallback first, then the chain, recorded in CLAUDE.md', () => {
  let s = S.setModel(S.defaultState(), 'implementerComplex', 'fable');
  s = S.setFallback(s, 'implementerComplex', 'sonnet');
  const p = buildPrompt(s);
  expect(p).toMatch(/- `implementer-complex` — model `claude-fable-5-2`, fallback `claude-sonnet-5-5` — /);
  expect(p).toContain('use the fallback listed for it');
  expect(p).toContain('if none is listed, or that one is unavailable too, continue down the chain');
  expect(p).toContain("each agent's model and fallback");
});

test('hook sentence names settings.json and only mentions UI review when it is on', () => {
  const on = buildPrompt(S.defaultState());
  expect(on).toContain('add one light hook in `.claude/settings.json`');
  expect(on).toContain('or a UI review');
  const off = buildPrompt(S.setBuiltinRule(S.defaultState(), 'uiReview', false));
  expect(off).not.toContain('UI review');
});

test('agents get no voice skill', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).not.toMatch(/caveman|skills:/);
  expect(p).toContain('`description` (from the purpose given, written so Claude Code knows when to delegate to it) and `model`, and instructions');
});
