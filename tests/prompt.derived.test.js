import { buildPrompt, languageCount } from '../src/prompt.js';
import { BUILTIN_RULES } from '../src/catalog.js';
import { DERIVED_RULES } from '../src/catalog.js';
import * as S from '../src/state.js';

const section = (p, title) => p.split(/\n(?=## )/).find(s => s.startsWith(`## ${title}`)) ?? '';
const agentLine = (p, name) => p.split('\n').find(l => l.startsWith(`- \`${name}\``)) ?? '';

test('strict accessibility becomes a UI rule and a ui reviewer check', () => {
  const p = buildPrompt(S.setAnswer(S.defaultState(), 'project', 'accessibility', 'strict'));
  expect(section(p, 'UI rules')).toContain(DERIVED_RULES.a11y.rule);
  expect(agentLine(p, 'ui-consistency-reviewer')).toContain(DERIVED_RULES.a11y.review);
});

test('both themes becomes a token rule and a ui reviewer check', () => {
  const p = buildPrompt(S.setAnswer(S.defaultState(), 'project', 'theme', 'both'));
  expect(section(p, 'UI rules')).toContain(DERIVED_RULES.themes.rule);
  expect(agentLine(p, 'ui-consistency-reviewer')).toContain(DERIVED_RULES.themes.review);
});

test('languageCount splits on commas, semicolons, slashes, newlines and "and"', () => {
  expect(languageCount('')).toBe(0);
  expect(languageCount('English')).toBe(1);
  expect(languageCount('English, Spanish')).toBe(2);
  expect(languageCount('English and Spanish / French; German\nItalian')).toBe(5);
  expect(languageCount('English, ')).toBe(1);
});

test('two or more languages becomes a translation rule', () => {
  const p = buildPrompt(S.setAnswer(S.defaultState(), 'project', 'languages', 'English and Spanish'));
  expect(section(p, 'UI rules')).toContain(DERIVED_RULES.i18n.rule);
  expect(agentLine(p, 'ui-consistency-reviewer')).toContain(DERIVED_RULES.i18n.review);
});

test('personal data and payments become CLAUDE.md rules and code quality checks', () => {
  let s = S.toggleMulti(S.defaultState(), 'platform', 'data', 'personal');
  s = S.toggleMulti(s, 'platform', 'data', 'payments');
  const p = buildPrompt(s);
  const md = section(p, 'CLAUDE.md');
  expect(md).toContain('- Sensitive data:');
  expect(md).toContain(DERIVED_RULES.personal.rule);
  expect(md).toContain(DERIVED_RULES.payments.rule);
  const cq = agentLine(p, 'code-quality-reviewer');
  expect(cq).toContain(DERIVED_RULES.personal.review);
  expect(cq).toContain(DERIVED_RULES.payments.review);
});

test('CLI-only projects get the terminal preface; CLI plus web does not', () => {
  const cli = S.toggleMulti(S.defaultState(), 'platform', 'appTypes', 'cli');
  expect(section(buildPrompt(cli), 'UI rules')).toContain(DERIVED_RULES.cliOnly);
  const both = S.toggleMulti(cli, 'platform', 'appTypes', 'web');
  expect(buildPrompt(both)).not.toContain(DERIVED_RULES.cliOnly);
});

test('neutral answers add nothing', () => {
  let s = S.setAnswer(S.defaultState(), 'project', 'accessibility', 'basic');
  s = S.setAnswer(s, 'project', 'theme', 'light');
  s = S.setAnswer(s, 'project', 'languages', 'English');
  s = S.toggleMulti(s, 'platform', 'data', 'none');
  const p = buildPrompt(s);
  for (const r of ['a11y', 'themes', 'i18n', 'personal', 'payments']) {
    expect(p).not.toContain(DERIVED_RULES[r].rule);
    expect(p).not.toContain(DERIVED_RULES[r].review);
  }
  expect(p).not.toContain('Sensitive data');
});

test('derived UI rules count even when every built-in rule is off', () => {
  let s = S.setAnswer(S.defaultState(), 'project', 'accessibility', 'strict');
  for (const id of Object.keys(s.ui.builtins)) s = S.setBuiltinRule(s, id, false);
  const ui = section(buildPrompt(s), 'UI rules');
  expect(ui).toContain('Every feature must follow these rules.');
  expect(ui).toContain(DERIVED_RULES.a11y.rule);
  expect(ui).not.toContain('No UI rules were chosen');
});

test('reviewer checks are dropped when the ui reviewer is off, but the UI rule stays', () => {
  let s = S.setAnswer(S.defaultState(), 'project', 'accessibility', 'strict');
  s = S.setBuiltinRule(s, 'uiReview', false);
  const p = buildPrompt(s);
  expect(p).toContain(DERIVED_RULES.a11y.rule);
  expect(p).not.toContain(DERIVED_RULES.a11y.review);
});

test('UI kit rule is on by default and the ui reviewer checks against it', () => {
  const kit = BUILTIN_RULES.find(r => r.id === 'uiKit');
  const p = buildPrompt(S.defaultState());
  expect(section(p, 'UI rules')).toContain(kit.promptText);
  expect(agentLine(p, 'ui-consistency-reviewer')).toContain(kit.review);
  const off = buildPrompt(S.setBuiltinRule(S.defaultState(), 'uiKit', false));
  expect(off).not.toContain(kit.promptText);
  expect(off).not.toContain(kit.review);
});

test('existing project builds the UI kit from the existing UI', () => {
  const kit = BUILTIN_RULES.find(r => r.id === 'uiKit');
  const p = buildPrompt(S.setAnswer(S.defaultState(), 'project', 'kind', 'existing'));
  expect(p).toContain(kit.existingPromptText);
  expect(p).not.toContain(kit.promptText);
});
