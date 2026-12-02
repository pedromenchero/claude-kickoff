import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

// The Testing bullet of CLAUDE.md with its sub-bullets.
const testing = p => p.match(/^- Testing:.*\n(?: {2}- .*\n)+/m)?.[0] ?? '';
// The UI reviewer is off by default: these tests turn it on.
const reviewed = (s = S.defaultState()) => S.setBuiltinRule(s, 'uiReview', true);


test('testing rules keep test-first but batch each task into one red-green cycle', () => {
  const t = testing(buildPrompt(S.defaultState()));
  expect(t).toContain('- Testing: test first, in one cycle per plan task.');
  expect(t).toContain("  - Batch: write all of a task's tests in one pass (happy path, edge cases, error states), run them once to see them fail, then write the code until they all pass.");
  expect(t).toContain('Never cycle one test at a time; this overrides any skill or plugin that says to.');
});

test('testing rules: one test file with quiet output during a task, the full suite once per feature', () => {
  const t = testing(buildPrompt(S.defaultState()));
  expect(t).toContain("  - Scope: during a task, run only the task's own test files, with the test runner's quietest output. Never run the full suite, lint, type checks or the build then.");
  expect(t).toContain('  - Full suite: once per feature, with lint, type checks and the build, when all its tasks are done, by `finisher`. Never once per task.');
  expect(t).toContain('  - Commands: record here the exact command for one test file with minimal output, the one for the full suite, and the one that starts the app, with its local address if it has one. With no code yet, they are recorded once the first feature sets them up.');
});

test('testing rules: plans fix the interfaces, and one canonical test file sets the pattern', () => {
  const t = testing(buildPrompt(S.defaultState()));
  expect(t).toContain('  - Interfaces: the plan gives each task its exact function signatures, input and output types, and the cases to test. Tests and code are written against them, never against guesses.');
  expect(t).toContain('  - Test pattern: name here one test file that shows the setup, mocks and fixtures as the canonical one: an existing one if the project has tests, otherwise the first one written.');
  expect(t).toContain('New tests copy its setup, mocks and fixtures; do not read other test files for reference.');
});

test('test output stays out of the main conversation', () => {
  const t = testing(buildPrompt(S.defaultState()));
  expect(t).toContain('  - Output: tests run in the agents. An agent reports pass, or only the failing tests with their errors; never a full log. Debugging in the main conversation filters test output the same way.');
});

test('agents: implementers batch their tests and report briefly; the finisher runs the full suite once', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).toMatch(/^\| `implementer-complex` \| .* \| Implements `complex` plan tasks test first: all the task's tests in one pass, seen failing once, then the code to pass them\. Runs only the task's test files, never lint, type checks or the build, and reports a short summary, never test output\. \|$/m);
  expect(p).toMatch(/^\| `implementer-routine` \| .* \| Implements `routine` plan tasks test first: all the task's tests in one pass, seen failing once, then the code to pass them\. Runs only the task's test files, never lint, type checks or the build, and reports a short summary, never test output\. \|$/m);
  expect(p).toMatch(/^\| `finisher` \| .* First runs the full test suite and the project's other checks \(lint, types, build\) once; if any fails, reports only the failures with their errors and stops there\. /m);
});

test('the old one-test-at-a-time wording is gone', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).not.toContain('Write the failing test before the code');
  expect(p).not.toContain('the failing test, then the minimal code');
});

test('CLAUDE.md is kept concise, under 200 lines', () => {
  for (const state of [S.defaultState()]) {
    expect(buildPrompt(state)).toContain('Keep it concise and under 200 lines: short rules, no long explanations. Detail that outgrows it goes into its own file, linked from here.');
  }
});

test('reviews run once per feature, like the full suite, and the plan (not a planner) labels tasks', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).toContain('- Planning: the plan labels every task `complex` or `routine`;');
  expect(p).toMatch(/^\| `reviewer` \| .* \| Reviews a finished feature once and reports in two parts\. Spec: the feature against its plan and the design, nothing missing, nothing extra\. Code: the whole diff for correctness, clarity, test quality and maintainability\.( Also checks: [^|]*)? \|$/m);
  expect(p).not.toMatch(/spec-checker|code-quality-reviewer|verifier|docs-updater|git-chores/);
  expect(p).not.toMatch(/finished task|No check runs twice|planner/);
});

test('UI behaviour stays in the fast tests; the look is judged by the user, or by the UI reviewer when it is on', () => {
  const t = testing(buildPrompt(reviewed()));
  expect(t).toContain('  - UI: what a click, a key or an input does is covered by the fast tests, never by opening the app. During a task, never open the app to check a change. The running app is opened once per feature, by `ui-consistency-reviewer`');
  const off = testing(buildPrompt(S.defaultState()));
  expect(off).toContain('never open the app to check a change. No agent opens the app to judge the look: the user does, when they validate the feature.\n');
});

test('end-to-end tests: one per main flow, written with the Playwright CLI, for browser apps only', () => {
  const E2E = '  - End-to-end: one Playwright test per main user flow the plan names';
  const off = S.defaultState();
  for (const state of [reviewed(), off]) {
    const p = buildPrompt(state);
    expect(testing(p)).toContain(E2E);
    expect(testing(p)).toContain('`npx playwright test <file> --debug=cli`, then `playwright-cli attach <name>`');
    expect(p).toContain('`playwright-cli install --skills`');
  }
  expect(buildPrompt(off)).toContain('Browser tool, for the end-to-end tests. Run `playwright-cli --version`;');
  expect(testing(buildPrompt(S.setAnswer(S.defaultState(), 'platform', 'appTypes', ['cli'])))).not.toContain(E2E);
  expect(testing(buildPrompt(S.setAnswer(S.defaultState(), 'project', 'type', 'game')))).not.toContain(E2E);
});

test('declining the Playwright CLI has a fallback for the end-to-end tests and the UI review', () => {
  const p = buildPrompt(reviewed());
  expect(p).toContain('Settle this before writing `CLAUDE.md`');
  expect(p).toContain('If they decline, nothing installs it and the rules that name it change: the end-to-end tests are still written, from the roles and labels in the code, and a failing one is debugged from its Playwright trace; `ui-consistency-reviewer` uses another browser tool if one is available, and otherwise stops and says it cannot run the app.');
  expect(buildPrompt(S.defaultState())).toMatch(/debugged from its Playwright trace\./);
});
