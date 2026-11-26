import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

// One prompt for both starting points: it finds out whether the folder has code and adapts.
const p = buildPrompt(S.defaultState());

test('the prompt never asks which it is: the first step looks at the folder', () => {
  expect(p.startsWith('# Project setup')).toBe(true);
  expect(p).toContain('The folder may be empty or may already hold code, and the first step finds out which.');
  expect(p).toContain('Look at the folder first and tell the user what you found: code already there, or none.');
  expect(p).toContain('- With code: read it (README, package and manifest files, and any existing `CLAUDE.md` and `.claude/`) and summarize the stack actually in use');
  expect(p).toContain('- With no code: propose a tech stack with one short reason per choice');
  expect(p).toContain("Either way, wait for the user's approval before creating or changing any files.");
  expect(S.defaultState().project).not.toHaveProperty('kind');
});

test('files already there are merged, never overwritten, and product code is left alone', () => {
  expect(p).toContain('- Where a file already exists, merge into it instead of overwriting it: keep the project-specific content of `CLAUDE.md`, and merge `.claude/settings.json` keys.');
  expect(p).toContain('Never delete existing agents');
  expect(p).toContain('Keep any deny rules already there.');
  expect(p).toContain('- Stop. Do not implement any product feature or change product code.');
});

test('DESIGN.md is a skeleton with no UI yet and an inventory where one exists', () => {
  expect(p).toContain('At the project root. With no UI built yet, it is a skeleton; where one exists, it is an inventory of it: fill it in from the code and leave out a section that does not apply.');
  expect(p).toContain('Where a UI already exists, `DESIGN.md` records it instead');
  expect(p).toContain('Where a UI already exists, build the UI kit from it now.');
});

test('a blank description or stack falls back to the code, then to asking or proposing', () => {
  expect(p).toContain('No description was given. If the folder already has code, take the description from the code and its README. If it has none, ask the user for a one-sentence description of the project before anything else.');
  expect(p).toContain('- Preferred languages or tools: none — keep the stack the code already uses; with no code, suggest what fits best.');
  expect(buildPrompt(S.setAnswer(S.defaultState(), 'platform', 'preferences', 'TypeScript'))).toContain('- Preferred languages or tools: TypeScript');
});

test('git: a repository or remote already there is kept', () => {
  expect(p).toContain('If the project is already a git repository with a remote, skip this question. Otherwise, ask the user for the URL of a remote git repository');
  expect(p).toContain('- If the user declines or provides none, run `git init`');
  const withRemote = buildPrompt(S.setAnswer(S.defaultState(), 'project', 'remote', 'git@example.com:a/b.git'));
  expect(withRemote).toContain('unless the repository already has an `origin`: then leave it and tell the user.');
});
