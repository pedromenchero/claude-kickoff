import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

const existing = () => S.defaultState();
const only = (...parts) => S.setAnswer(existing(), 'project', 'parts', parts);
const settings = p => p.split('### .claude/settings.json')[1]?.split('\n### ')[0].split('\n## ')[0] ?? '';
const RULE = '- `permissions.deny`: a few narrow `Read(...)` rules for files that are never worth reading: dependency folders, build output, lock files and minified bundles.';

test('settings.json blocks reading generated and bulky files, written for the approved stack', () => {
  const s = settings(buildPrompt(S.defaultState()));
  expect(s).toContain(RULE + ' Write them for the approved stack (for example `Read(node_modules/**)`, `Read(dist/**)`, `Read(package-lock.json)`) and nothing broader.');
  expect(s).toContain('nor any folder a tool or MCP server writes for Claude to read (for example `.playwright-mcp/`)');
  expect(s).toContain('- `"autoCompactWindow": 500000`');
  expect(s).toContain('- `"attribution": { "commit": "", "pr": "" }`');
});

test('the prompt never mentions .claudeignore', () => {
  for (const s of [S.defaultState(), existing()]) expect(buildPrompt(s)).not.toContain('claudeignore');
});

test('the rules follow the approved stack and keep the deny rules already there', () => {
  const s = settings(buildPrompt(existing()));
  expect(s).toContain(RULE + ' Write them for the approved stack (for example');
  expect(s).toContain('Keep any deny rules already there.');
});

test('the read rules come with the Project part, even when nothing else needs settings.json', () => {
  const p = buildPrompt(only('project'));
  expect(settings(p)).toContain(RULE);
  expect(p).toContain('keep the project-specific content of `CLAUDE.md`, and merge `.claude/settings.json` keys. Show the user the merged `CLAUDE.md` and wait for their approval before writing it.');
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
