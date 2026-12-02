import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

const section = (p, title) => p.split(/\n(?=##+ )/).find(s => s.replace(/^##+ (Step \d+: )?/, '').startsWith(title)) ?? '';
// An agent's own block of rules, under its `#### name` heading.
const agent = (p, name) => p.split(/\n(?=#+ )/).find(s => s.startsWith(`#### \`${name}\``)) ?? '';
const base = () => buildPrompt(S.defaultState());
// The UI reviewer is off by default: these tests turn it on.
const reviewed = (s = S.defaultState()) => S.setBuiltinRule(s, 'uiReview', true);


test('CLAUDE.md changes, messages and docs: approval first, minimal feedback, nothing the code already says', () => {
  const c = section(base(), 'CLAUDE.md');
  expect(c).toContain("- This file and the agents: never change `CLAUDE.md` or a file in `.claude/agents/` without the user's approval.");
  expect(c).toContain('- Feedback: once brainstorming ends, keep messages to the user minimal');
  // What the docs hold is the finisher's rule: it is the agent that writes them.
  expect(c).not.toContain('- Documentation:');
  expect(agent(base(), 'finisher')).toContain('- Docs: updates the README and the changelog. Writes only what the code cannot show');
  expect(agent(base(), 'finisher')).toContain('- Never edits `CLAUDE.md` or an agent file: proposes changes to them in its report.');
});

test('commits are made as the user: identity checked at setup, never overridden, no co-author line', () => {
  const p = base();
  expect(section(p, 'Git')).toContain('run `git config user.name` and `git config user.email`. If both are set, keep them.');
  expect(section(p, 'Git')).toContain('- If either is empty and `gh auth status` shows a logged-in account, propose that account\'s name and its GitHub no-reply email');
  expect(section(p, 'CLAUDE.md')).toContain('- Git identity: commits, merges and pushes are made by `finisher`, as the user. Never set or change the git author, and never name a model or an agent as author or co-author.');
  // The full list of what never to do sits with the one agent that commits.
  expect(section(p, 'CLAUDE.md')).not.toContain('GIT_AUTHOR');
  expect(agent(p, 'finisher')).toContain('never passes `--author` or `-c user.name=...`, never sets `GIT_AUTHOR_*` or `GIT_COMMITTER_*`');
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
  expect(agent(p, 'ui-consistency-reviewer')).toContain('- Reviews everything in a real browser, never from the code alone');
  expect(agent(p, 'ui-consistency-reviewer')).toMatch(/`playwright-cli`[^\n]*a screenshot only to judge the look[^\n]*Reports only what is wrong/);
  expect(p).toContain('Browser tool, for the UI review and the end-to-end tests. Run `playwright-cli --version`;');
  expect(p).not.toMatch(/mcp/i);
  const cli = buildPrompt(S.setAnswer(reviewed(), 'platform', 'appTypes', ['cli']));
  expect(cli).toMatch(/Reviews everything in a real terminal session[^\n]*Reports only what is wrong: each finding with its command or screen\. /);
  expect(cli).not.toContain('Browser tool');
  expect(cli).not.toMatch(/screenshot only|playwright-cli a/);
});

test('YAGNI is enforced only when picked: told to the implementers by name, to the plan and to the reviewers', () => {
  expect(base()).not.toContain('YAGNI');
  const p = buildPrompt({ ...S.setAnswer(S.defaultState(), 'ui', 'yagni', 'yes'), designApprover: 'agent' });
  expect(agent(p, 'implementer-complex')).toContain('- YAGNI: implement only what the task asks for. No options, abstractions, layers, settings or code kept for later that the task does not need; when in doubt, leave it out.');
  expect(section(p, 'CLAUDE.md')).toContain('- YAGNI: a design or a plan holds nothing speculative: no feature, option or task kept for later.');
  expect(agent(p, 'reviewer')).toContain('no plan task asked for (YAGNI)');
  expect(agent(p, 'design-approver')).toContain('- YAGNI: asks for the removal of any feature, option or task in a design or plan that nothing needs yet.');
});
