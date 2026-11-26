import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

test('empty state is valid and asks for a description', () => {
  const p = buildPrompt(S.defaultState());
  expect(p.startsWith('# Project setup')).toBe(true);
  expect(p).toContain('ask the user for a one-sentence description');
  expect(p).toContain("Either way, wait for the user's approval before creating or changing any files.");
  expect(p).not.toMatch(/undefined|null|\[\]|\[object/);
  expect(p).not.toMatch(/^- [^:]+:\s*$/m);
});

test('answers appear with labels; blanks omitted', () => {
  let s = S.setAnswer(S.defaultState(), 'project', 'description', '  A family shopping list  ');
  s = S.setAnswer(s, 'project', 'audience', 'group');
  s = S.toggleMulti(s, 'platform', 'appTypes', 'web');
  s = S.toggleMulti(s, 'platform', 'appTypes', 'mobile');
  const p = buildPrompt(s);
  expect(p).toContain('- Description: A family shopping list\n');
  expect(p).toContain('- Who uses it: A small group I know');
  expect(p).toContain('- App type: Web, Mobile');
  expect(p).not.toContain('Operating systems');
  expect(p).toContain('none — keep the stack the code already uses; with no code, suggest what fits best');
});

test('feel other uses free text', () => {
  let s = S.setAnswer(S.defaultState(), 'ui', 'feel', 'other');
  s = S.setAnswer(s, 'ui', 'feelOther', 'retro terminal');
  const p = buildPrompt(s);
  expect(p).toContain('- How it should feel: retro terminal');
  // Look and feel belongs with the UI rules, not with what the project is.
  expect(p.split('### DESIGN.md')[1]).toContain('- How it should feel: retro terminal');
  expect(p.split('### DESIGN.md')[0]).not.toContain('How it should feel');
});

test('deterministic', () => {
  const s = S.setAnswer(S.defaultState(), 'project', 'keyJobs', 'add items\ntick items');
  expect(buildPrompt(s)).toBe(buildPrompt(structuredClone(s)));
  expect(buildPrompt(s)).toContain('- Day-one jobs: add items\n  tick items');
});

test('the prompt asks for a remote git repository, falling back to a local one', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).toContain('Otherwise, ask the user for the URL of a remote git repository');
  expect(p).toContain('run `git init` and tell the user the repository is local only');
  expect(p.indexOf('remote git repository')).toBeLessThan(p.indexOf('Create these files'));
});

test('the prompt creates GLOSSARY.md, and terms are approved with the plan, never asked about on their own', () => {
  const section = (p, title) => p.split(/\n(?=##+ )/).find(s => s.replace(/^##+ (Step \d+: )?/, '').startsWith(title)) ?? '';
  const p = buildPrompt(S.defaultState());
  const g = section(p, 'GLOSSARY.md');
  expect(g).toContain("At the project root: the project's own vocabulary, in groups, never one flat list.");
  expect(g).toContain('Leave out any term that means only what a dictionary or any programmer would expect.');
  expect(g).toContain('Add the terms the answers above already establish and, where there is code, the ones the code and docs already use, without asking the user about them.');
  expect(section(p, 'CLAUDE.md')).toMatch(/- Glossary: `GLOSSARY.md`.*approving the plan approves them, and they are written to the glossary when the feature is finished\. Never ask the user about a term on its own/);
  expect(g).not.toContain('user confirms');
  expect(p).not.toContain('glossary terms');
  // The plan's approval covers its terms, so the finisher writes exactly those.
  expect(p).toMatch(/`finisher`[^\n]*Writes into `GLOSSARY.md` the terms the approved plan lists/);
});

test('the glossary keeps the terms already there, and exists only when the project part is picked', () => {
  const existing = S.defaultState();
  const p = buildPrompt(existing);
  expect(p).toContain('If the file already exists, keep its terms and only add to it');
  expect(p).toContain('Create these files, in this order: `CLAUDE.md`, `GLOSSARY.md`,');
  const noProject = buildPrompt(S.setAnswer(existing, 'project', 'parts', ['models']));
  expect(noProject).not.toContain('GLOSSARY.md');
});
