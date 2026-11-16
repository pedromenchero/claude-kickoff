import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

const existing = () => S.setAnswer(S.defaultState(), 'project', 'kind', 'existing');
const only = (...parts) => S.setAnswer(existing(), 'project', 'parts', parts);
// The Testing bullet of CLAUDE.md with its sub-bullets.
const testing = p => p.match(/^- Testing:.*\n(?: {2}- .*\n)+/m)?.[0] ?? '';

test('testing rules keep test-first but batch each task into one red-green cycle', () => {
  const t = testing(buildPrompt(S.defaultState()));
  expect(t).toContain('- Testing: test first, in one cycle per plan task.');
  expect(t).toContain("  - Batch: write all of a task's tests in one pass (happy path, edge cases, error states), run them once to see them fail, then write the code until they all pass.");
  expect(t).toContain('Never cycle one test at a time; this overrides any skill or plugin that says to.');
});

test('testing rules: one test file with quiet output during a task, the full suite once per feature', () => {
  const t = testing(buildPrompt(S.defaultState()));
  expect(t).toContain("  - Scope: during a task, run only the task's own test files, with the test runner's quietest output. Never run the full suite, lint, type checks or the build then.");
  expect(t).toContain('  - Full suite: once per feature, with lint, type checks and the build, when all its tasks are done, by `verifier`. Never once per task.');
  expect(t).toContain('  - Commands: record here the exact command for one test file with minimal output, and the one for the full suite.');
});

test('testing rules: plans fix the interfaces, and one canonical test file sets the pattern', () => {
  const t = testing(buildPrompt(S.defaultState()));
  expect(t).toContain('  - Interfaces: the plan gives each task its exact function signatures, input and output types, and the cases to test. Tests and code are written against them, never against guesses.');
  expect(t).toContain('  - Test pattern: once the first test file exists, name it here as the canonical one.');
  expect(t).toContain('New tests copy its setup, mocks and fixtures; do not read other test files for reference.');
});

test('test output stays out of the main conversation', () => {
  const t = testing(buildPrompt(S.defaultState()));
  expect(t).toContain('  - Output: tests run in the agents. An agent reports pass, or only the failing tests with their errors; never a full log. Debugging in the main conversation filters test output the same way.');
});

test('existing project: the canonical test file is picked from the tests already there', () => {
  const t = testing(buildPrompt(existing()));
  expect(t).toContain('  - Test pattern: name here one existing test file that shows the setup, mocks and fixtures as the canonical one; with no tests yet, the first one written.');
  expect(t).not.toContain('once the first test file exists');
});

test('without Models: no named agents in the testing rules; output is filtered instead', () => {
  const t = testing(buildPrompt(only('project')));
  expect(t).toContain('  - Full suite: once per feature, with lint, type checks and the build, when all its tasks are done. Never once per task.');
  expect(t).not.toContain('verifier');
  expect(t).toContain('  - Output: run tests in a subagent, or filter the output, so that only pass, or the failing tests with their errors, reaches the main conversation; never a full log.');
});

test('without the workflow there are no testing rules', () => {
  expect(buildPrompt(only('models'))).not.toContain('- Testing:');
});

test('agents: implementers batch their tests and report briefly; the verifier runs the full suite once', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).toMatch(/^\| `implementer-complex` \| .* \| Implements `complex` plan tasks test first: all the task's tests in one pass, seen failing once, then the code to pass them\. Runs only the task's test files, never lint, type checks or the build, and reports a short summary, never test output\. \|$/m);
  expect(p).toMatch(/^\| `implementer-routine` \| .* \| Implements `routine` plan tasks test first: all the task's tests in one pass, seen failing once, then the code to pass them\. Runs only the task's test files, never lint, type checks or the build, and reports a short summary, never test output\. \|$/m);
  expect(p).toMatch(/^\| `verifier` \| .* \| Runs the full test suite and the project's other checks \(lint, types, build\) once per feature, before it counts as done, and reports pass, or only the failures with their errors\. \|$/m);
});

test('the old one-test-at-a-time wording is gone', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).not.toContain('Write the failing test before the code');
  expect(p).not.toContain('the failing test, then the minimal code');
});

test('CLAUDE.md is kept concise, under 200 lines', () => {
  for (const state of [S.defaultState(), existing(), only('models')]) {
    expect(buildPrompt(state)).toContain('Keep it concise and under 200 lines: short rules, no long explanations. Detail that outgrows it goes into its own file, linked from here.');
  }
});

test('reviews run once per feature, like the full suite, and the plan (not a planner) labels tasks', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).toContain('- Planning: the plan labels every task `complex` or `routine`;');
  expect(p).toMatch(/^\| `spec-checker` \| .* \| Checks a finished feature against its plan and the design: nothing missing, nothing extra\. \|$/m);
  expect(p).toMatch(/^\| `code-quality-reviewer` \| .* \| Reviews a finished feature's whole diff for correctness, clarity, test quality and maintainability\. \|$/m);
  expect(p).not.toMatch(/finished task|No check runs twice|planner/);
});
