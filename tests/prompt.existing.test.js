import { buildPrompt } from '../src/prompt.js';
import { BUILTIN_RULES } from '../src/catalog.js';
import * as S from '../src/state.js';

const existing = () => S.setAnswer(S.defaultState(), 'project', 'kind', 'existing');
const rule = BUILTIN_RULES.find(r => r.id === 'firstMockupSetsRules');

test('kind "new" gives exactly the same prompt as unanswered', () => {
  const s = S.setAnswer(S.defaultState(), 'project', 'description', 'A todo app');
  expect(buildPrompt(S.setAnswer(s, 'project', 'kind', 'new'))).toBe(buildPrompt(s));
});

test('existing project: header, stack line, read-first and merge steps', () => {
  const p = buildPrompt(existing());
  expect(p.startsWith('# Add the project setup to an existing codebase')).toBe(true);
  expect(p).not.toContain('brand-new project');
  expect(p).not.toContain('Preferred languages or tools');
  expect(p).toContain('summarize the stack actually in use');
  expect(p).toContain("Wait for the user's approval before creating or changing any files");
  expect(p).toContain('- Where a file already exists, merge into it instead of overwriting it: keep the project-specific content of `CLAUDE.md`, and merge `.claude/settings.json` keys.');
  expect(p).toContain('Never delete existing agents');
  expect(p).not.toContain('Propose a tech stack');
});

test('existing project: DESIGN.md is an inventory of the existing UI', () => {
  const p = buildPrompt(existing());
  expect(p).toContain('inventory');
  expect(p).toContain(rule.existingPromptText);
  expect(p).not.toContain(rule.promptText);
  expect(p).not.toContain('the first approved mockup fills it in');
  expect(p).toContain('At the project root: an inventory of the existing UI.');
});

test('existing project: never changes product code', () => {
  expect(buildPrompt(existing())).toContain('- Stop. Do not implement any product feature or change product code.');
});

test('existing project: given preferences still appear', () => {
  const p = buildPrompt(S.setAnswer(existing(), 'platform', 'preferences', 'TypeScript'));
  expect(p).toContain('- Preferred languages or tools: TypeScript');
});

test('existing project asks for a remote only if there is no git repository or remote yet', () => {
  const p = buildPrompt(existing());
  expect(p).toContain('If the project is already a git repository with a remote, skip this step. Otherwise, ask the user for the URL of a remote git repository');
  expect(p).toContain('- If the user declines or provides none, run `git init`');
});
