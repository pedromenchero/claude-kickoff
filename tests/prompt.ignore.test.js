import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

const existing = () => S.setAnswer(S.defaultState(), 'project', 'kind', 'existing');
const only = (...parts) => S.setAnswer(existing(), 'project', 'parts', parts);
const settings = p => p.split('### .claude/settings.json')[1]?.split('\n### ')[0].split('\n## ')[0] ?? '';
const RULE = '- `permissions.deny`: `Read(...)` rules that keep generated and bulky files from being read by accident: dependency folders, build output, caches, coverage reports, lock files, minified bundles, and large data or media files.';

test('settings.json blocks reading generated and bulky files, written for the approved stack', () => {
  const s = settings(buildPrompt(S.defaultState()));
  expect(s).toContain(RULE + ' Write the rules for the approved stack (for example `Read(node_modules/**)`, `Read(dist/**)`, `Read(package-lock.json)`), and add one whenever a new generated folder appears.');
});

test('the prompt never mentions .claudeignore', () => {
  for (const s of [S.defaultState(), existing()]) expect(buildPrompt(s)).not.toContain('claudeignore');
});

test('existing project: the rules follow the stack in use and keep the deny rules already there', () => {
  const s = settings(buildPrompt(existing()));
  expect(s).toContain(RULE + ' Write the rules for the stack in use (for example');
  expect(s).toContain('Keep the deny rules already there.');
  expect(settings(buildPrompt(S.defaultState()))).not.toContain('Keep the deny rules already there.');
});

test('the read rules come with the Project part, even when nothing else needs settings.json', () => {
  const p = buildPrompt(only('project'));
  expect(settings(p)).toContain(RULE);
  expect(p).toContain('keep the project-specific content of `CLAUDE.md`, and merge `.claude/settings.json` keys.');
});

test('without the Project part there are no read rules', () => {
  expect(buildPrompt(only('models', 'ui'))).not.toContain('permissions.deny');
  expect(buildPrompt(only('platform'))).not.toContain('settings.json');
});

test('the model stays the first settings line, the read rules the last', () => {
  const lines = settings(buildPrompt(S.defaultState())).trim().split('\n');
  expect(lines[0]).toMatch(/^- `"model"/);
  expect(lines.at(-1)).toMatch(/^- `permissions\.deny`/);
});
