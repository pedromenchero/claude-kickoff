import { buildPrompt, languageCount } from '../src/prompt.js';
import { BUILTIN_RULES } from '../src/catalog.js';
import { DERIVED_RULES } from '../src/catalog.js';
import * as S from '../src/state.js';

const section = (p, title) => p.split(/\n(?=##+ )/).find(s => s.replace(/^##+ (Step \d+: )?/, '').startsWith(title)) ?? '';
// An agent's own block of rules, under its `#### name` heading.
const agentLine = (p, name) => p.split(/\n(?=#+ )/).find(s => s.startsWith(`#### \`${name}\``)) ?? '';
// The UI reviewer is off by default: these tests turn it on.
const reviewed = (s = S.defaultState()) => S.setBuiltinRule(s, 'uiReview', true);

test('strict accessibility becomes a UI rule and a ui reviewer check', () => {
  const p = buildPrompt(S.setAnswer(reviewed(), 'ui', 'accessibility', 'strict'));
  expect(section(p, 'DESIGN.md')).toContain(DERIVED_RULES.a11y.rule);
  expect(agentLine(p, 'ui-consistency-reviewer')).toContain(DERIVED_RULES.a11y.review);
});

test('both themes becomes a token rule and a ui reviewer check', () => {
  const p = buildPrompt(S.setAnswer(reviewed(), 'ui', 'theme', 'both'));
  expect(section(p, 'DESIGN.md')).toContain(DERIVED_RULES.themes.rule);
  expect(agentLine(p, 'ui-consistency-reviewer')).toContain(DERIVED_RULES.themes.review);
});

test('languageCount splits on commas, semicolons, slashes, newlines and "and"', () => {
  expect(languageCount('')).toBe(0);
  expect(languageCount('English')).toBe(1);
  expect(languageCount('English, Spanish')).toBe(2);
  expect(languageCount('English and Spanish / French; German\nItalian')).toBe(5);
  expect(languageCount('English, ')).toBe(1);
  for (const t of ['Inglés y español', 'Español e inglés', 'English & Spanish', 'English + Spanish']) expect(languageCount(t)).toBe(2);
  // A lone letter inside a word is not a separator.
  expect(languageCount('čeština')).toBe(1);
});

test('two or more languages becomes a translation rule', () => {
  const p = buildPrompt(S.setAnswer(reviewed(), 'ui', 'languages', 'English and Spanish'));
  expect(section(p, 'DESIGN.md')).toContain(DERIVED_RULES.i18n.rule);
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
  const cq = agentLine(p, 'reviewer');
  expect(cq).toContain(DERIVED_RULES.personal.review);
  expect(cq).toContain(DERIVED_RULES.payments.review);
});

const withTypes = (types, s = S.defaultState()) => types.reduce((st, t) => S.toggleMulti(st, 'platform', 'appTypes', t), s);

test('terminal-only projects get the terminal preface for their kind; with web they do not', () => {
  expect(section(buildPrompt(withTypes(['cli'])), 'DESIGN.md')).toContain(DERIVED_RULES.terminal.cli);
  expect(section(buildPrompt(withTypes(['tui'])), 'DESIGN.md')).toContain(DERIVED_RULES.terminal.tui);
  expect(section(buildPrompt(withTypes(['cli', 'tui'])), 'DESIGN.md')).toContain(DERIVED_RULES.terminal.both);
  const p = buildPrompt(withTypes(['cli', 'web']));
  for (const t of Object.values(DERIVED_RULES.terminal)) expect(p).not.toContain(t);
});

test('terminal-only apps follow the terminal colors and drop theme and reach answers', () => {
  let s = S.setAnswer(reviewed(), 'ui', 'theme', 'both');
  s = S.setAnswer(s, 'platform', 'reach', 'internet');
  const p = buildPrompt(withTypes(['cli'], s));
  expect(section(p, 'DESIGN.md')).toContain(DERIVED_RULES.termColors.rule);
  expect(agentLine(p, 'ui-consistency-reviewer')).toContain(DERIVED_RULES.termColors.review);
  expect(p).not.toContain(DERIVED_RULES.themes.rule);
  expect(p).not.toContain('- Light or dark');
  expect(p).not.toContain('- Who can reach it');
  expect(section(p, 'DESIGN.md')).toContain('leave out what a terminal cannot show');
  // With a web app in the mix, both answers count again.
  const web = buildPrompt(withTypes(['cli', 'web'], s));
  expect(web).toContain(DERIVED_RULES.themes.rule);
  expect(web).toContain('- Who can reach it: Public internet');
  expect(web).not.toContain(DERIVED_RULES.termColors.rule);
});

test('strict accessibility has a terminal version for terminal-only apps', () => {
  const s = S.setAnswer(S.defaultState(), 'ui', 'accessibility', 'strict');
  const p = buildPrompt(withTypes(['tui'], s));
  expect(p).toContain(DERIVED_RULES.a11yTerminal.rule);
  expect(p).not.toContain(DERIVED_RULES.a11y.rule);
});

test('a terminal UI gets the screen-size rule, even next to a web app', () => {
  for (const types of [['tui'], ['tui', 'web']]) {
    const p = buildPrompt(withTypes(types, reviewed()));
    expect(section(p, 'DESIGN.md')).toContain(DERIVED_RULES.tui.rule);
    expect(agentLine(p, 'ui-consistency-reviewer')).toContain(DERIVED_RULES.tui.review);
  }
  expect(buildPrompt(withTypes(['cli']))).not.toContain(DERIVED_RULES.tui.rule);
});

test('a CLI-only app leaves out the UI kit rule and its review check', () => {
  const kit = BUILTIN_RULES.find(r => r.id === 'uiKit');
  const p = buildPrompt(withTypes(['cli']));
  expect(p).not.toContain(kit.promptText);
  expect(p).not.toContain(kit.review);
  // A terminal has no themes to show the kit in.
  expect(buildPrompt(withTypes(['tui']))).toContain(kit.promptText.replace(' in every theme', ''));
});

test('neutral answers add nothing', () => {
  let s = S.setAnswer(S.defaultState(), 'ui', 'accessibility', 'basic');
  s = S.setAnswer(s, 'ui', 'theme', 'light');
  s = S.setAnswer(s, 'ui', 'languages', 'English');
  s = S.toggleMulti(s, 'platform', 'data', 'none');
  const p = buildPrompt(s);
  for (const r of ['a11y', 'themes', 'i18n', 'personal', 'payments']) {
    expect(p).not.toContain(DERIVED_RULES[r].rule);
    expect(p).not.toContain(DERIVED_RULES[r].review);
  }
  expect(p).not.toContain('Sensitive data');
});

test('derived UI rules count even when every built-in rule is off', () => {
  let s = S.setAnswer(S.defaultState(), 'ui', 'accessibility', 'strict');
  for (const id of Object.keys(s.ui.builtins)) s = S.setBuiltinRule(s, id, false);
  const ui = section(buildPrompt(s), 'DESIGN.md');
  expect(ui).toContain('Every feature must follow these rules:');
  expect(ui).toContain(DERIVED_RULES.a11y.rule);
  expect(ui).not.toContain('No UI rules were chosen');
});

test('with the UI reviewer off, its checks go to the code reviewer, except the ones judged from screenshots', () => {
  let s = S.setAnswer(S.defaultState(), 'ui', 'accessibility', 'strict');
  s = S.setBuiltinRule(s, 'uiReview', false);
  expect(buildPrompt(s)).toContain(DERIVED_RULES.a11y.rule);
  const line = agentLine(buildPrompt(s), 'reviewer');
  expect(line).toContain(DERIVED_RULES.a11y.review);
  expect(line).toContain(BUILTIN_RULES.find(r => r.id === 'uiKit').review);
  expect(line).not.toContain(BUILTIN_RULES.find(r => r.id === 'craft').review);
});

test('UI kit rule is on by default and the ui reviewer checks against it', () => {
  const kit = BUILTIN_RULES.find(r => r.id === 'uiKit');
  expect(section(buildPrompt(S.defaultState()), 'DESIGN.md')).toContain(kit.promptText);
  const p = buildPrompt(reviewed());
  expect(section(p, 'DESIGN.md')).toContain(kit.promptText);
  expect(agentLine(p, 'ui-consistency-reviewer')).toContain(kit.review);
  const off = buildPrompt(S.setBuiltinRule(reviewed(), 'uiKit', false));
  expect(off).not.toContain(kit.promptText);
  expect(off).not.toContain(kit.review);
});

test('mockups and features use only UI kit components, and a missing one needs the user\'s approval', () => {
  const KIT = 'When one needs a component the UI kit lacks, ask the user to approve the new component before using it; once approved, it is added to the UI kit as part of its feature.';
  const d = section(buildPrompt(S.defaultState()), 'DESIGN.md');
  expect(d).toContain('Every later mockup and every feature is built only from these components. ' + KIT);
  const noMockup = section(buildPrompt(S.setBuiltinRule(S.defaultState(), 'mockupFirst', false)), 'DESIGN.md');
  expect(noMockup).toContain('Every feature is built only from these components. ' + KIT);
  expect(noMockup).not.toContain('later mockup');
});

test('the UI kit is built from the UI already there, where there is one', () => {
  expect(buildPrompt(S.defaultState())).toContain('Where a UI already exists, build the UI kit from it now.');
});

test('chosen screen sizes are listed, become a UI rule and a UI review check', () => {
  let s = S.toggleMulti(withTypes(['web'], reviewed()), 'ui', 'screens', 'phone');
  s = S.toggleMulti(s, 'ui', 'screens', 'tablet');
  const p = buildPrompt(s);
  expect(p).toContain('- Screen sizes: Phone, Tablet');
  expect(section(p, 'DESIGN.md')).toContain(DERIVED_RULES.screens('Phone, Tablet').rule);
  expect(agentLine(p, 'ui-consistency-reviewer')).toContain(DERIVED_RULES.screens('Phone, Tablet').review);
  expect(buildPrompt(withTypes(['web']))).not.toContain('screen size');
});

test('a graphical app gets the craft rule and the look check; a terminal app gets neither, nor the directions rule', () => {
  const directions = BUILTIN_RULES.find(r => r.id === 'directions').promptText;
  const craft = BUILTIN_RULES.find(r => r.id === 'craft');
  const web = buildPrompt(reviewed());
  for (const t of [craft.promptText, directions]) expect(section(web, 'DESIGN.md')).toContain(t);
  expect(agentLine(web, 'ui-consistency-reviewer')).toContain(craft.review);
  expect(web).not.toContain('playing the changed feature');
  const cli = buildPrompt(S.toggleMulti(S.toggleMulti(S.defaultState(), 'platform', 'appTypes', 'cli'), 'platform', 'appTypes', 'tui'));
  for (const t of [craft.promptText, craft.review, directions]) expect(cli).not.toContain(t);
});

test('a mobile app that also ships for a computer can be designed for a computer screen', async () => {
  const { screensFor } = await import('../src/catalog.js');
  expect(screensFor(['mobile']).map(o => o.value)).toEqual(['phone', 'tablet']);
  expect(screensFor(['mobile', 'desktop']).map(o => o.value)).toEqual(['phone', 'tablet', 'computer']);
  expect(screensFor(['desktop'])).toEqual([]);
});

test('a system left over from before a switch to a game stays out of the prompt', () => {
  let s = S.defaultState();
  s.platform.appTypes = ['mobile', 'cli'];
  s.platform.os = ['linux', 'ios'];
  s.project.type = 'game';
  expect(buildPrompt(s)).toContain('- Operating systems: iOS\n');
});

test('answers that contradict each other are pointed out, and a game may ask for no engine', () => {
  const p = buildPrompt(S.setAnswer(S.defaultState(), 'project', 'type', 'game'));
  expect(p).toContain('point out any answers above that contradict each other');
  expect(p).toContain('never a hand-rolled one unless the preferences above ask for none');
});

test('the finisher leaves DESIGN.md to the feature, which the UI reviewer checks first', () => {
  expect(agentLine(buildPrompt(S.defaultState()), 'finisher')).not.toContain('`DESIGN.md`');
});

const types = (s, ...ts) => ts.reduce((st, t) => S.toggleMulti(st, 'platform', 'appTypes', t), s);

test('with "Mockup first" off, no rule leans on an approved mockup or prototype', () => {
  const app = buildPrompt(S.setBuiltinRule(S.defaultState(), 'mockupFirst', false));
  expect(app).not.toMatch(/first approved mockup|Before the first mockup,/i);
  expect(app).toContain('The first feature with a UI fills in `DESIGN.md`');
  let g = S.setBuiltinRule(S.setAnswer(S.defaultState(), 'project', 'type', 'game'), 'mockupFirst', false);
  g = { ...g, designApprover: 'agent' };
  const game = buildPrompt(g);
  expect(game).not.toMatch(/approved prototype|prototype is approved|every prototype/);
  expect(game).toContain('picks the art direction, and plays and approves every feature.');
});

test('with no app type picked, everything that needs a browser says what to do without one', () => {
  const p = buildPrompt(reviewed());
  expect(p.match(/does not run in a browser/g)).toHaveLength(5);
  expect(buildPrompt(types(S.defaultState(), 'web'))).not.toContain('does not run in a browser');
});

test('a windowed app with a terminal part keeps the terminal colour rule for that part', () => {
  const p = buildPrompt(types(S.defaultState(), 'desktop', 'cli'));
  expect(p).toContain("In the terminal part, colors follow the terminal's own palette");
  expect(buildPrompt(types(S.defaultState(), 'desktop'))).not.toContain('terminal part');
});

test("a game's strict accessibility is named for what its rule asks", () => {
  const g = S.setAnswer(S.setAnswer(S.defaultState(), 'project', 'type', 'game'), 'ui', 'accessibility', 'strict');
  const p = buildPrompt(g);
  expect(p).toContain('- Accessibility: Strict (remappable controls, subtitles, no color-only cues)');
  expect(p).not.toMatch(/size and theme|sizes and themes/);
});
