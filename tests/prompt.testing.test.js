import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

// The Testing bullet of CLAUDE.md with its sub-bullets.
const testing = p => p.match(/^- Testing:.*\n(?: {2}- .*\n)+/m)?.[0] ?? '';
// The UI reviewer is off by default: these tests turn it on.
// An agent's own block of rules, under its `#### name` heading.
const agent = (p, name) => p.split(/\n(?=#+ )/).find(s => s.startsWith(`#### \`${name}\``)) ?? '';
const reviewed = (s = S.defaultState()) => S.setBuiltinRule(s, 'uiReview', true);


// How a task is tested is the implementers' business: their files hold it, and CLAUDE.md does not repeat it.
test('implementers keep test-first but batch each task into one red-green cycle', () => {
  const p = buildPrompt(S.defaultState());
  const i = agent(p, 'implementer-complex');
  expect(i).toMatch(/^#### `implementer-complex` and `implementer-routine`\n\nBoth files get the same rules:\n/);
  expect(i).toContain("- Test first: write all of the task's tests in one pass (happy path, edge cases, error states), run them once to see them fail, then write the code until they all pass.");
  expect(i).toContain('Never cycle one test at a time; this overrides any skill or plugin that says to.');
  expect(testing(p)).toContain('- Testing: test first, in one cycle per plan task. The implementers hold how; the full suite runs once per feature, by `finisher`.');
  expect(testing(p)).not.toMatch(/Batch|Never cycle/);
});

test('one test file with quiet output during a task, the full suite once per feature', () => {
  const p = buildPrompt(S.defaultState());
  expect(agent(p, 'implementer-complex')).toContain("- Scope: run only the task's own test files, with the test runner's quietest output; the command is in `CLAUDE.md`. Never run the full suite, lint, type checks or the build.");
  expect(agent(p, 'finisher')).toContain("- Checks: runs the full test suite, the end-to-end tests included, and the project's other checks (lint, types, build) once; if any fails, reports only the failures with their errors and stops there.");
  expect(testing(p)).not.toContain('Scope:');
  expect(testing(p)).toContain('  - Commands: record here the exact command for one test file with minimal output, the one for the full suite, and the one that starts the app, with its local address if it has one. With no code yet, they are recorded once the first feature sets them up.');
});

test('plans fix the interfaces, and one canonical test file sets the pattern', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).toContain('routine ones to `implementer-routine`. It gives each task its exact function signatures, input and output types, and the cases to test.');
  expect(agent(p, 'implementer-complex')).toContain('- Interfaces: write tests and code against the function signatures, the input and output types and the cases the plan gives the task, never against guesses.');
  expect(testing(p)).toContain('  - Test pattern: name here one test file that shows the setup, mocks and fixtures as the canonical one: an existing one if the project has tests, otherwise the first one written.\n');
  expect(agent(p, 'implementer-complex')).toContain('- Test pattern: new tests copy the setup, mocks and fixtures of the canonical test file named in `CLAUDE.md`; do not read other test files for reference.');
});

test('test output stays out of the main conversation', () => {
  const p = buildPrompt(S.defaultState());
  expect(testing(p)).toContain('  - Output: tests run in the agents, which report pass, or only the failing tests with their errors; never a full log. Debugging in the main conversation filters test output the same way.');
  expect(agent(p, 'implementer-complex')).toContain('- Report: a short summary of what changed, then pass, or only the failing tests with their errors. Never test output or a full log.');
});

test('the agents table holds one line per agent; the rules sit in a block per agent', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).toMatch(/^\| `implementer-complex` \| .* \| Implements `complex` plan tasks, test first\. \|$/m);
  expect(p).toMatch(/^\| `implementer-routine` \| .* \| Implements `routine` plan tasks, test first\. \|$/m);
  expect(p).toMatch(/^\| `finisher` \| .* \| Finishes a feature once its reviews pass: the full suite, then the docs, then the commit, and the merge when asked\. \|$/m);
  expect(agent(p, 'finisher')).toContain('- Order: the checks, then the docs, then the commit. Runs once per feature, when its reviews pass.');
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
  expect(p).toMatch(/^\| `reviewer` \| .* \| Reviews a finished feature once: against its plan, and the code itself\. \|$/m);
  expect(agent(p, 'reviewer')).toContain('- Runs once per feature, on the whole feature, never per task, and reports in two parts.\n- Spec: the feature against its plan and the design, nothing missing, nothing extra.\n- Code: the whole diff for correctness, clarity, test quality and maintainability.');
  expect(p).not.toMatch(/spec-checker|code-quality-reviewer|verifier|docs-updater|git-chores/);
  expect(p).not.toMatch(/finished task|No check runs twice|planner/);
});

test('UI behaviour stays in the fast tests; the look is judged by the user, or by the UI reviewer when it is on', () => {
  const on = buildPrompt(reviewed());
  expect(agent(on, 'implementer-complex')).toContain('- The app: what a click, a key or an input does is covered by the fast tests, never by opening the app. Never open the app to check a change.');
  expect(agent(on, 'implementer-complex')).toContain('- Fixes: a behaviour problem that a review or the user reports gets a test before its fix.');
  expect(testing(on)).toContain('  - The app: never opened during a task. It is opened once per feature, by `ui-consistency-reviewer`, for what tests cannot see: layout, look, sizes and themes.\n');
  expect(testing(buildPrompt(S.defaultState()))).toContain('  - The app: never opened during a task. No agent opens the app to judge the look: the user does, when they validate the feature.\n');
});

test('end-to-end tests: one per main flow, written with the Playwright CLI, for browser apps only', () => {
  // The plan names the flows, the implementers write the tests, and the main conversation debugs them.
  const E2E = "Its last task is the feature's end-to-end tests: one Playwright test per main user flow the plan names, never one per screen or per case";
  const off = S.defaultState();
  for (const state of [reviewed(), off]) {
    const p = buildPrompt(state);
    expect(p).toContain(E2E);
    expect(agent(p, 'implementer-complex')).toContain("The one exception is the feature's end-to-end task, its last one: walk each flow once with `playwright-cli` and write its test from the code it prints for each action, never from guessed selectors.");
    expect(testing(p)).toContain('`npx playwright test <file> --debug=cli`, then `playwright-cli attach <name>`');
    expect(p).toContain('`playwright-cli install --skills`');
  }
  expect(buildPrompt(off)).toContain('Browser tool, for the end-to-end tests. Run `playwright-cli --version`;');
  for (const state of [S.setAnswer(S.defaultState(), 'platform', 'appTypes', ['cli']), S.setAnswer(S.defaultState(), 'project', 'type', 'game')]) {
    expect(buildPrompt(state)).not.toMatch(/end-to-end|Playwright test/i);
  }
});

test('declining the Playwright CLI has a fallback for the end-to-end tests and the UI review', () => {
  const p = buildPrompt(reviewed());
  expect(p).toContain('Settle this before writing `CLAUDE.md`');
  expect(p).toContain('If they decline, nothing installs it and the rules that name it change: the end-to-end tests are still written, from the roles and labels in the code, and a failing one is debugged from its Playwright trace; `ui-consistency-reviewer` uses another browser tool if one is available, and otherwise stops and says it cannot run the app.');
  expect(buildPrompt(S.defaultState())).toMatch(/debugged from its Playwright trace\./);
});
