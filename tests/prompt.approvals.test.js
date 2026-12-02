import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

const section = (p, title) => p.split(/\n(?=##+ )/).find(s => s.replace(/^##+ (Step \d+: )?/, '').startsWith(title)) ?? '';
const base = () => buildPrompt(S.defaultState());
// The UI reviewer is off by default: these tests turn it on.
const reviewed = (s = S.defaultState()) => S.setBuiltinRule(s, 'uiReview', true);


test('CLAUDE.md changes, messages and docs: approval first, minimal feedback, nothing the code already says', () => {
  const c = section(base(), 'CLAUDE.md');
  expect(c).toContain("- This file: never change `CLAUDE.md` without the user's approval.");
  expect(c).toContain('- Feedback: once brainstorming ends, keep messages to the user minimal');
  expect(c).toContain('- Documentation: write down only what the code cannot show');
  expect(base()).toMatch(/\| `finisher` \|[^\n]*Never edits `CLAUDE.md`/);
});

test('commits are made as the user: identity checked at setup, never overridden, no co-author line', () => {
  const p = base();
  expect(section(p, 'Git')).toContain('run `git config user.name` and `git config user.email`. If both are set, keep them.');
  expect(section(p, 'Git')).toContain('- If either is empty and `gh auth status` shows a logged-in account, propose that account\'s name and its GitHub no-reply email');
  expect(section(p, 'CLAUDE.md')).toContain('- Git identity: every commit, merge and push is made as the user');
  expect(p).toMatch(/\| `finisher` \|[^\n]*never sets or overrides the author/);
});

test('a remote URL from the wizard is connected as origin without asking', () => {
  const git = section(buildPrompt(S.setAnswer(S.defaultState(), 'project', 'remote', ' git@github.com:me/app.git ')), 'Git');
  expect(git).toContain('connect `git@github.com:me/app.git` as `origin`, unless the repository already has an `origin`');
  expect(git).toContain('- Never create a remote repository.');
  expect(git).not.toContain('ask the user for the URL');
});

test('the design approver agent exists only when the user hands approval to an agent', () => {
  expect(base()).not.toContain('design-approver');
  const p = buildPrompt({ ...S.defaultState(), designApprover: 'agent' });
  expect(p).toMatch(/^\| `design-approver` \| `claude-opus-5-5` \| /m);
  expect(section(p, 'CLAUDE.md')).toContain('- Design approval: `design-approver` approves feature designs, plans and mockups');
});

test('the UI reviewer reviews in a real browser, or a real terminal for a terminal app', () => {
  const p = buildPrompt(reviewed());
  expect(p).toMatch(/\| `ui-consistency-reviewer` \|[^\n]*Reviews everything in a real browser, never from the code alone/);
  expect(p).toMatch(/\| `ui-consistency-reviewer` \|[^\n]*`playwright-cli`[^\n]*a screenshot only to judge the look[^\n]*Reports only what is wrong/);
  expect(p).toContain('Browser tool, for the UI review and the end-to-end tests. Run `playwright-cli --version`;');
  expect(p).not.toMatch(/mcp/i);
  const cli = buildPrompt(S.setAnswer(reviewed(), 'platform', 'appTypes', ['cli']));
  expect(cli).toMatch(/Reviews everything in a real terminal session[^\n]*Reports only what is wrong: each finding with its command or screen\. /);
  expect(cli).not.toContain('Browser tool');
  expect(cli).not.toMatch(/screenshot only|playwright-cli a/);
});

test('YAGNI is enforced only when picked: a CLAUDE.md rule and a code review check', () => {
  expect(base()).not.toContain('YAGNI');
  const p = buildPrompt(S.setAnswer(S.defaultState(), 'ui', 'yagni', 'yes'));
  expect(section(p, 'CLAUDE.md')).toContain('- YAGNI: build only what the approved design and plan ask for.');
  expect(p).toMatch(/\| `reviewer` \|[^\n]*no plan task asked for \(YAGNI\)/);
});
