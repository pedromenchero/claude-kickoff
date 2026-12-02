import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

const section = (p, title) => p.split(/\n(?=##+ )/).find(s => s.replace(/^##+ (Step \d+: )?/, '').startsWith(title)) ?? '';
const claudeMd = s => section(buildPrompt(s), 'CLAUDE.md');
const withType = t => S.setAnswer(S.defaultState(), 'platform', 'appTypes', [t]);

test('every feature gets its own branch, never the main one', () => {
  expect(claudeMd(S.defaultState())).toContain('- Branches: every feature is implemented on its own branch, created from the main branch before its first task. Never implement or commit a feature on the main branch.');
  expect(buildPrompt(S.defaultState())).toMatch(/#### `finisher`\n[^#]*- Commit: reads the diff, writes the commit message and commits on the feature's branch, never on the main branch\./);
});

test('the user validates each feature on a test server, never in production', () => {
  const c = claudeMd(S.defaultState());
  expect(c).toContain("- Validation: a feature counts as done only when the user validates it. Once its checks pass, start the feature's branch on a test server (the app run locally, or a test deployment), tell the user its address and which screens changed, and wait for their answer.");
  expect(c).toContain('Never ask the user to validate in production or on a released version, and never deploy or release a feature before they validate it.');
  expect(claudeMd(withType('cli'))).toContain("run the feature's branch as a test build, tell the user which commands or screens changed");
  expect(claudeMd(withType('mobile'))).toContain("run the feature's branch as a test build (emulator, simulator or desktop build), tell the user which screens changed");
  expect(claudeMd(S.setAnswer(S.defaultState(), 'project', 'type', 'game'))).toContain('tell the user what to play');
});

test('the UI review is off by default: no reviewer agent, and the user judges the look', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).not.toMatch(/ui-consistency-reviewer|UI review/);
  expect(section(p, 'CLAUDE.md')).toContain("The look is theirs to judge here, never an agent's: no agent takes screenshots or opens the app to review it.");
  const on = buildPrompt(S.setBuiltinRule(S.defaultState(), 'uiReview', true));
  expect(on).toMatch(/^\| `ui-consistency-reviewer` \| /m);
  expect(on).not.toContain('The look is theirs to judge');
  expect(section(on, 'CLAUDE.md')).toContain('- Validation: a feature counts as done only when the user validates it.');
});

test('a validated feature is merged at once, unless the user turned that off', () => {
  const MERGE = '- Merging: as soon as the user validates a feature, `finisher` commits anything left and merges its branch into the main branch, without asking again, then deletes the branch. Never merge a feature the user has not validated.';
  expect(claudeMd(S.defaultState())).toContain(MERGE);
  for (const v of ['no', null]) {
    const c = claudeMd(S.setAnswer(S.defaultState(), 'ui', 'autoMerge', v));
    expect(c).not.toContain(MERGE);
    expect(c).toContain('- Merging: a validated feature stays on its branch. Merge it into the main branch only when the user asks; never merge a feature the user has not validated.');
  }
});

test('the design approver never validates a feature for the user', () => {
  expect(claudeMd({ ...S.defaultState(), designApprover: 'agent' })).toContain("`design-approver` never validates in the user's place.");
  expect(claudeMd(S.defaultState())).not.toContain('never validates');
});
