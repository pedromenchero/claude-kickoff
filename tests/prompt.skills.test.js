import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';

const only = (...parts) => S.setAnswer(S.defaultState(), 'project', 'parts', parts);

test('no plugin is recommended, installed or preloaded by any prompt', () => {
  for (const s of [S.defaultState(), only('project'), only('ui'), only('models')]) {
    expect(buildPrompt(s)).not.toMatch(/caveman|ponytail|superpowers|- Plugins:|## Step \d+: Plugins|`skills` frontmatter/i);
  }
  expect(S.defaultState()).not.toHaveProperty('plugins');
});

test('the workflow stands on its own: plans are saved and run through the agents', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).toContain('- Workflow: brainstorm, design, plan, test-first implementation, review. Nothing is implemented before its design and plan are approved. The approved design and plan are saved under `docs/`, where the agents read them.');
  expect(p).toContain("- Execution: run an approved plan through the agents, never inline. Each task goes to its implementer only. When all the feature's tasks are done, each check runs once, on the whole feature: `reviewer`, `ui-consistency-reviewer` if the feature touches the UI, then `finisher`, which runs the full suite and, only if it passes, updates the docs and commits. Never review per task. Fixes go back to an implementer, and only the checks that failed run again.");
});

test('execution leaves out the UI reviewer when there is none, and needs the agents', () => {
  const s = S.setBuiltinRule(S.defaultState(), 'uiReview', false);
  expect(buildPrompt(s)).toContain('on the whole feature: `reviewer`, then `finisher`, which');
  expect(buildPrompt(only('project'))).not.toContain('- Execution:');
});
