import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

test('empty state is valid and asks for a description', () => {
  const p = buildPrompt(S.defaultState());
  expect(p.startsWith('# New project setup')).toBe(true);
  expect(p).toContain('ask me for a one-sentence description');
  expect(p).toContain('Wait for my approval before creating any files');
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
  expect(p).toContain('none — suggest what fits best');
});

test('feel other uses free text', () => {
  let s = S.setAnswer(S.defaultState(), 'ui', 'feel', 'other');
  s = S.setAnswer(s, 'ui', 'feelOther', 'retro terminal');
  const p = buildPrompt(s);
  expect(p).toContain('- How it should feel: retro terminal');
  // Look and feel belongs with the UI rules, not with what the project is.
  expect(p.split('## UI rules')[1]).toContain('- How it should feel: retro terminal');
  expect(p.split('## UI rules')[0]).not.toContain('How it should feel');
});

test('deterministic', () => {
  const s = S.setAnswer(S.defaultState(), 'project', 'keyJobs', 'add items\ntick items');
  expect(buildPrompt(s)).toBe(buildPrompt(structuredClone(s)));
  expect(buildPrompt(s)).toContain('- Day-one jobs: add items\n  tick items');
});

test('new project asks for a remote git repository, falling back to a local one', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).toContain('Ask me for the URL of a remote git repository');
  expect(p).toContain('run `git init` for a local repository');
  expect(p.indexOf('remote git repository')).toBeLessThan(p.indexOf('Create the files described below'));
});

test('the prompt creates GLOSSARY.md and asks before any term is added', () => {
  const section = (p, title) => p.split(/\n(?=## )/).find(x => x.startsWith(`## ${title}`)) ?? '';
  const p = buildPrompt(S.defaultState());
  const g = section(p, 'GLOSSARY.md');
  expect(g).toContain('Create `GLOSSARY.md` at the project root');
  expect(g).toContain('add the ones I confirm');
  expect(section(p, 'CLAUDE.md')).toMatch(/- Glossary: `GLOSSARY.md`.*Never add or change a term without the user's approval/);
  // The approval rule is stated once, in CLAUDE.md, where later sessions read it.
  expect(p.match(/Never add or change a term/g)).toHaveLength(1);
  // The docs agent cannot ask the user, so it proposes glossary changes instead of writing them.
  expect(p).toMatch(/`docs-updater`[^\n]*never edits `GLOSSARY.md` itself: it lists new or changed terms/);
});

test('an existing project fills the glossary from the code, only when the project part is picked', () => {
  const existing = S.setAnswer(S.defaultState(), 'project', 'kind', 'existing');
  const p = buildPrompt(existing);
  expect(p).toContain('Propose the terms the code and docs already use, and add the ones I confirm.');
  expect(p).toMatch(/3\. Create the files described below: .*`GLOSSARY.md`/);
  const noProject = buildPrompt(S.setAnswer(existing, 'project', 'parts', ['models']));
  expect(noProject).not.toContain('GLOSSARY.md');
});
