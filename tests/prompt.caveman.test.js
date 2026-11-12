import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

const SKILL_URL = 'https://raw.githubusercontent.com/JuliusBrussee/caveman/main/skills/caveman/SKILL.md';
const only = (...parts) => S.setAnswer(S.setAnswer(S.defaultState(), 'project', 'kind', 'existing'), 'project', 'parts', parts);
const enforcement = p => p.split('## Enforcement')[1]?.split('\n## ')[0] ?? '';

test('new project: every agent preloads the caveman skill', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).toContain(SKILL_URL);
  expect(p).toContain('.claude/skills/caveman/SKILL.md');
  expect(p).toContain('`skills: [caveman]`');
  expect(p).toMatch(/Create the files described below: [^\n]*`\.claude\/skills\/caveman\/SKILL\.md`/);
  expect(enforcement(p)).toMatch(/caveman/);
});

test('only the UI reviewer: it preloads the caveman skill too', () => {
  const p = buildPrompt(only('ui'));
  expect(p).toMatch(/ui-consistency-reviewer[^\n]*`skills: \[caveman\]`/);
  expect(p).toContain('.claude/skills/caveman/SKILL.md');
  expect(enforcement(p)).toMatch(/caveman/);
});

test('existing project with models: the skill file is listed and merged, not overwritten', () => {
  const p = buildPrompt(only('models'));
  expect(p).toMatch(/2\. Create the files described below: [^\n]*`\.claude\/skills\/caveman\/SKILL\.md`/);
  expect(enforcement(p)).toMatch(/caveman/);
});

test('no agents: no caveman skill', () => {
  expect(buildPrompt(S.setBuiltinRule(only('ui'), 'uiReview', false))).not.toContain('caveman');
  expect(buildPrompt(only('project'))).not.toContain('caveman');
});

const RAW = 'https://raw.githubusercontent.com/JuliusBrussee/caveman/main/skills';

test('caveman is the default voice', () => {
  expect(S.defaultState().voice).toBe('caveman');
});

test('off: no caveman skill anywhere', () => {
  const p = buildPrompt(S.setVoice(S.defaultState(), 'off'));
  expect(p).not.toMatch(/caveman|ultracave|megacave|skills:/);
  expect(p).toContain('`model`, and instructions');
});

test.each([['ultracave'], ['megacave']])('%s: saves that skill, preloadable, and agents use it', skill => {
  const p = buildPrompt(S.setVoice(S.defaultState(), skill));
  expect(p).toContain(`${RAW}/${skill}/SKILL.md`);
  expect(p).toContain(`.claude/skills/${skill}/SKILL.md`);
  expect(p).toContain(`\`skills: [${skill}]\``);
  expect(p).toContain('`disable-model-invocation: true`');
  expect(p).not.toContain('skills: [caveman]');
});

test('plain caveman needs no frontmatter change', () => {
  expect(buildPrompt(S.defaultState())).not.toContain('disable-model-invocation');
});

test('models step left out: the UI reviewer keeps the default voice', () => {
  const s = S.setVoice(only('ui'), 'off');
  expect(buildPrompt(s)).toContain('`skills: [caveman]`');
});
