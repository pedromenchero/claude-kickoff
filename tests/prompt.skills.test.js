import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

test('no plugin is recommended, installed or preloaded by any prompt', () => {
  {
    expect(buildPrompt(S.defaultState())).not.toMatch(/caveman|ponytail|superpowers|- Plugins:|## Step \d+: Plugins|`skills` frontmatter/i);
  }
  expect(S.defaultState()).not.toHaveProperty('plugins');
});

test('the workflow stands on its own: plans are saved and run through the agents', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).toContain('- Workflow: brainstorm, design, plan, test-first implementation, review. Nothing is implemented before its design and plan are approved. The approved design and plan are saved under `docs/`, where the agents read them.');
  expect(buildPrompt(S.setBuiltinRule(S.defaultState(), 'uiReview', true))).toContain("- Execution: run an approved plan through the agents, never inline. Each task goes to its implementer only. When all the feature's tasks are done, each check runs once, on the whole feature: `reviewer`, `ui-consistency-reviewer` if the feature touches the UI, then `finisher`, which runs the full suite and, only if it passes, updates the docs and commits on its branch. Never review per task. Fixes go back to an implementer, and only the checks that failed run again.");
});

test('execution leaves out the UI reviewer by default', () => {
  const s = S.defaultState();
  expect(buildPrompt(s)).not.toContain('ui-consistency-reviewer');
  expect(buildPrompt(s)).toContain('on the whole feature: `reviewer`, then `finisher`, which');
});
