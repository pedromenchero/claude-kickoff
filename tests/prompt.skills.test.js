import { buildPrompt } from '../src/prompt.js';
import { PLUGINS } from '../src/catalog.js';
import * as S from '../src/state.js';

const existing = () => S.setAnswer(S.defaultState(), 'project', 'kind', 'existing');
const only = (...parts) => S.setAnswer(existing(), 'project', 'parts', parts);
const require_ = (state, ...ids) => ids.reduce((s, id) => S.setPluginRequired(s, id, true), state);
const INTRO = "Skills: an agent does not inherit skills from the main conversation, so preload each required plugin's skills with the `skills` frontmatter field. Find the exact skill names (`<plugin>:<skill>`) in each plugin's installed files, since a plugin installed in this session is not loaded yet, and list them in these agents:";

test('Superpowers is gone from the plugins and from every prompt', () => {
  expect(PLUGINS.map(p => p.id)).toEqual(['caveman', 'ponytail']);
  for (const s of [S.defaultState(), existing(), require_(S.defaultState(), 'caveman', 'ponytail')]) {
    expect(buildPrompt(s)).not.toMatch(/superpowers/i);
  }
  // A saved answer from before the removal changes nothing.
  const old = { ...S.defaultState(), plugins: { superpowers: true, caveman: false, ponytail: false } };
  expect(buildPrompt(old)).toBe(buildPrompt(S.defaultState()));
});

test('the workflow stands on its own: plans are saved and run through the agents', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).toContain('- Workflow: brainstorm, design, plan, test-first implementation, review. Nothing is implemented before its design and plan are approved. The approved design and plan are saved under `docs/`, where the agents read them.');
  expect(p).toContain("- Execution: run an approved plan through the agents, never inline. Each task goes to its implementer only. When all the feature's tasks are done, each check runs once, on the whole feature: `spec-checker`, `code-quality-reviewer`, `ui-consistency-reviewer` if the feature touches the UI, then `verifier`. Never review per task. Fixes go back to an implementer, and only the checks that failed run again. When all pass, `docs-updater` updates the docs and `git-chores` commits.");
});

test('execution leaves out the UI reviewer when there is none, and needs the agents', () => {
  const s = S.setBuiltinRule(S.defaultState(), 'uiReview', false);
  expect(buildPrompt(s)).toContain('`spec-checker`, `code-quality-reviewer`, then `verifier`.');
  expect(buildPrompt(only('project'))).not.toContain('- Execution:');
});

test('no required plugin: agents preload no skills', () => {
  expect(buildPrompt(S.defaultState())).not.toContain('skills');
});

test('a required plugin is preloaded into the agents it is for', () => {
  const p = buildPrompt(require_(S.defaultState(), 'caveman', 'ponytail'));
  expect(p).toContain(`${INTRO}\n\n- Caveman: every agent.\n- Ponytail: \`implementer-complex\` and \`implementer-routine\`.\n\nIf a plugin has no skill to preload, write its rule from \`CLAUDE.md\` into the body of those agents instead.`);
  // After the agents table.
  expect(p.indexOf(INTRO)).toBeGreaterThan(p.indexOf('| `docs-updater` |'));
});

test('only the required plugins are preloaded', () => {
  const p = buildPrompt(require_(S.defaultState(), 'ponytail'));
  expect(p).toContain('- Ponytail: `implementer-complex` and `implementer-routine`.');
  expect(p).not.toContain('- Caveman: every agent.');
});

test('a plugin with no agent to go into is left out; with no agents at all, nothing is said', () => {
  // Only the UI reviewer exists: Ponytail is for implementers.
  const p = buildPrompt(require_(only('ui'), 'caveman', 'ponytail'));
  expect(p).toContain('- Caveman: every agent.');
  expect(p).not.toContain('- Ponytail: `implementer');
  expect(buildPrompt(require_(only('ui'), 'ponytail'))).not.toContain('skills');
  expect(buildPrompt(require_(only('project'), 'caveman'))).not.toContain('skills');
});
