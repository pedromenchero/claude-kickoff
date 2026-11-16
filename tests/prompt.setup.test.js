import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

// Step titles (without "Step n: ") and the file sections within the Files step, in order.
const sections = p => [...p.matchAll(/^##+ (?:Step \d+: )?(.+)$/gm)].map(m => m[1]);

test('sections in order: answers, then the steps, with the files in the order they are created', () => {
  const p = buildPrompt(S.defaultState());
  expect(sections(p)).toEqual(
    ['About the project', 'Where it runs', 'Tech stack', 'Git', 'Files', 'CLAUDE.md', 'GLOSSARY.md', 'DESIGN.md', '.claude/settings.json', '.claude/agents/', 'Finish']);
  expect(p).toMatch(/^## Step 1: Tech stack$/m);
  expect(p).toMatch(/^## Step 4: Finish$/m);
  expect(p).toContain('Create these files, in this order: `CLAUDE.md`, `GLOSSARY.md`, `DESIGN.md`, `.claude/settings.json` and `.claude/agents/`.');
});

test('a required plugin adds a Plugins step between Git and Files', () => {
  const p = buildPrompt(S.setPluginRequired(S.defaultState(), 'caveman', true));
  expect(sections(p).slice(2, 5)).toEqual(['Tech stack', 'Git', 'Plugins']);
  expect(p).toMatch(/^## Step 3: Plugins$/m);
  expect(p).toMatch(/^## Step 5: Finish$/m);
});

test('git is a command per case: URL given, or declined', () => {
  const git = buildPrompt(S.defaultState()).split('## Step 2: Git')[1].split('\n## ')[0];
  expect(git).toContain('Ask the user for the URL of a remote git repository');
  expect(git).toContain('- If the user provides a URL, run `git init` if the folder is not a repository yet, then connect the URL as `origin`.');
  expect(git).toContain('- If the user declines or provides none, run `git init` and tell the user the repository is local only.');
  expect(git).toContain('- Never create a remote repository.');
});

test('instructions speak of "the user", never "me"', () => {
  const p = buildPrompt(S.setPluginRequired(S.setAnswer(S.defaultState(), 'project', 'kind', 'existing'), 'caveman', true));
  expect(p).not.toMatch(/\b(me|my|I)\b/);
  expect(buildPrompt(S.setPluginRequired(S.defaultState(), 'caveman', true))).not.toMatch(/\b(me|my|I)\b/);
});

test('agents and settings use model ids, one model each', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).toContain('- `"model": "claude-opus-5-5"` — the main conversation (brainstorming, planning, debugging).');
  expect(p).toContain('| Agent | Model | Purpose |');
  expect(p).toMatch(/^\| `implementer-complex` \| `claude-opus-5-5` \| /m);
  expect(p).toMatch(/^\| `git-chores` \| `claude-haiku-5-5` \| /m);
  expect(p).not.toMatch(/fallback|fable|Fable/);
  expect(p).toContain('run an approved plan through the agents, never inline');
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
  expect(p).toContain('No UI rules were chosen; still create the file.');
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
  expect(p).toContain('### DESIGN.md\n\nAt the project root: a skeleton. Use the DESIGN.md format');
  expect(p).toContain('YAML frontmatter');
  expect(p).toContain("Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Components, Do's and Don'ts");
  expect(p).toContain('`## Flows`');
  expect(p).toContain("Write the rules below under \"Do's and Don'ts\"");
  expect(p).toContain('impeccable');
  const claudeMd = p.split('### CLAUDE.md')[1].split('\n### ')[0];
  expect(claudeMd).toContain('- UI rules: they live in `DESIGN.md`');
  expect(p).toContain('without a `DESIGN.md` update');
});

test('hook sentence names settings.json and only mentions UI review when it is on', () => {
  const on = buildPrompt(S.defaultState());
  expect(on.split('### .claude/settings.json')[1]).toMatch(/^- One light hook that reminds when UI files change/m);
  expect(on).toContain('or a UI review');
  const off = buildPrompt(S.setBuiltinRule(S.defaultState(), 'uiReview', false));
  expect(off).not.toContain('UI review');
});

test('agents get no voice skill', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).not.toMatch(/skills:/);
  expect(p).toContain('Frontmatter: `name`, `description` (written from the purpose, so Claude Code knows when to delegate), `model`. Body: instructions for that kind of work only.');
});
