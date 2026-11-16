import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

const sections = p => [...p.matchAll(/^## (.+)$/gm)].map(m => m[1]);

test('sections in order', () => {
  expect(sections(buildPrompt(S.defaultState()))).toEqual(
    ['About the project', 'Where it runs', 'What to do', 'CLAUDE.md', 'GLOSSARY.md', 'UI rules', 'Models and agents', 'Enforcement', 'Do not build features']);
});

test('agents and settings use model ids, one model each', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).toContain('Main conversation (brainstorming, planning, debugging): write `{ "model": "claude-opus-5-5" }` into `.claude/settings.json`.');
  expect(p).toMatch(/- `implementer-complex` — model `claude-opus-5-5` — /);
  expect(p).toMatch(/- `git-chores` — model `claude-haiku-5-5` — /);
  expect(p).not.toMatch(/fallback|fable|Fable/);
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

test('no rules enabled still asks for DESIGN.md', () => {
  let s = S.defaultState();
  for (const id of Object.keys(s.ui.builtins)) s = S.setBuiltinRule(s, id, false);
  const p = buildPrompt(s);
  expect(p).toContain('No UI rules were chosen; still create `DESIGN.md`.');
  expect(p).not.toContain('ui-consistency-reviewer');
});

test('markup in custom rules is passed through literally', () => {
  const p = buildPrompt(S.addCustomRule(S.defaultState(), '<img src=x onerror=alert(1)>'));
  expect(p).toContain('- <img src=x onerror=alert(1)>');
});

test('a model picked by hand reaches the prompt', () => {
  const p = buildPrompt(S.setModel(S.defaultState(), 'main', 'fable'));
  expect(p).toContain('"model": "claude-fable-5-2"');
  expect(p).not.toContain('fallback');
});

test('design rules live in a root DESIGN.md in the DESIGN.md format', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).not.toMatch(/ui-rules\.md|UI rules file/);
  expect(p).toContain('`.claude/agents/<name>.md` per agent, `DESIGN.md` and `GLOSSARY.md`.');
  expect(p).toContain('Create `DESIGN.md` at the project root');
  expect(p).toContain('YAML frontmatter');
  expect(p).toContain("Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Components, Do's and Don'ts");
  expect(p).toContain('`## Flows`');
  expect(p).toContain("Write the rules above under \"Do's and Don'ts\"");
  expect(p).toContain('impeccable');
  const claudeMd = p.split('## CLAUDE.md')[1].split('\n## ')[0];
  expect(claudeMd).toContain('- UI rules: they live in `DESIGN.md`');
  expect(p).toContain('without a `DESIGN.md` update');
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
  expect(p).not.toMatch(/skills:/);
  expect(p).toContain('`description` (from the purpose given, written so Claude Code knows when to delegate to it) and `model`, and instructions');
});
