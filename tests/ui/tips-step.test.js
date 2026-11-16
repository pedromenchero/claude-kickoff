// @vitest-environment jsdom
import { render } from '../../src/ui/step-tips.js';
import { createStore } from '../../src/store.js';
import { defaultState } from '../../src/state.js';
import { buildPrompt } from '../../src/prompt.js';
import { setPluginRequired } from '../../src/state.js';

const mount = (store = createStore(defaultState())) => { document.body.replaceChildren(render(store)); return document.body; };
// Re-render into the document on every change, as the wizard does.
const live = store => { const draw = () => document.body.replaceChildren(render(store)); store.subscribe((_, o) => o.rerender && draw()); draw(); return document.body; };
const card = (root, id) => root.querySelector(`[data-tip=${id}]`);
const copy = (root, id) => card(root, id).querySelector('button.btn');
const req = (root, id) => card(root, id).querySelector('[role=switch]');
const groupOf = (root, id) => card(root, id).closest('[data-tip-group]').dataset.tipGroup;

test('shows Superpowers, Caveman and Ponytail with their install commands', () => {
  const root = mount();
  expect(card(root, 'superpowers').querySelector('pre').textContent)
    .toBe('/plugin install superpowers@claude-plugins-official');
  expect(card(root, 'caveman').querySelector('pre').textContent)
    .toBe('/plugin marketplace add JuliusBrussee/caveman\n/plugin install caveman@caveman');
  expect(card(root, 'ponytail').querySelector('pre').textContent)
    .toBe('/plugin marketplace add DietrichGebert/ponytail\n/plugin install ponytail@ponytail');
});

test('Superpowers is a workflow plugin; Caveman and Ponytail save tokens', () => {
  const root = mount();
  expect(groupOf(root, 'superpowers')).toBe('workflow');
  expect(groupOf(root, 'caveman')).toBe('tokens');
  expect(groupOf(root, 'ponytail')).toBe('tokens');
  const headings = [...root.querySelectorAll('[data-tip-group] h2')].map(h => h.textContent);
  expect(headings).toEqual(['Save tokens', 'Workflow']);
});

test('Copy puts that plugin\'s commands on the clipboard', async () => {
  const written = [];
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => written.push(t) }, configurable: true });
  const root = mount();
  copy(root, 'ponytail').click(); await new Promise(r => setTimeout(r, 0));
  expect(written).toEqual(['/plugin marketplace add DietrichGebert/ponytail\n/plugin install ponytail@ponytail']);
  expect(copy(root, 'ponytail').textContent).toBe('Copied ✓');
  delete navigator.clipboard;
});

test('the prompt says how to use each plugin, under one line that states whether it is required', () => {
  const p = buildPrompt(defaultState());
  expect(p).toContain('  - Superpowers: Use its skills for brainstorming, design, planning, test-first implementation and review. Execute plans with its subagent-driven flow, never inline.');
  expect(p).toContain('  - Caveman: Use for replies to the user');
  expect(p).toContain('  - Ponytail: Apply when writing code');
  // Required or optional is said once per plugin, never again in its usage line.
  expect(p).not.toMatch(/(superpowers|caveman|ponytail) plugin is (installed|required)/);
});

test('each plugin has a Required switch, off by default, that marks it required', () => {
  const store = createStore(defaultState()); const root = live(store);
  for (const id of ['superpowers', 'caveman', 'ponytail']) expect(req(root, id).getAttribute('aria-checked')).toBe('false');
  req(root, 'caveman').click();
  expect(store.get().plugins).toEqual({ superpowers: false, caveman: true, ponytail: false });
  expect(req(document.body, 'caveman').getAttribute('aria-checked')).toBe('true');
  expect(req(document.body, 'caveman').getAttribute('aria-label')).toBe('Require Caveman');
});

test('with none required, the prompt says each plugin is optional and never installs one', () => {
  const p = buildPrompt(defaultState());
  expect(p).toContain('- Plugins: Optional: Superpowers, Caveman and Ponytail (use only if already installed; never install).');
  expect(p).not.toContain('Step 3: Plugins');
  expect(p).not.toContain('claude plugin');
  expect(p).not.toContain('restart Claude Code');
});

test('a required plugin is installed if missing and must be used', () => {
  let s = setPluginRequired(defaultState(), 'caveman', true);
  s = setPluginRequired(s, 'superpowers', true);
  const p = buildPrompt(s);
  expect(p).toContain('- Plugins: Required: Superpowers and Caveman (install if missing, before any other work; always use). Optional: Ponytail (use only if already installed; never install).');
  expect(p).toContain('## Step 3: Plugins\n\nRequired: Superpowers and Caveman. Run `claude plugin list`, then install each missing one with its commands:');
  expect(p).toContain('\n- Caveman: `claude plugin marketplace add JuliusBrussee/caveman`, then `claude plugin install caveman@caveman`');
  expect(p).toContain('\n- Superpowers: `claude plugin install superpowers@claude-plugins-official`');
  expect(p).toContain('## Step 4: Files');
  expect(p).toContain('restart Claude Code (`claude --continue` keeps this conversation)');
  expect(p).toContain('  - Caveman: Use for replies');
  expect(p).toContain('  - Superpowers: Use its skills');
  expect(p).toContain('  - Ponytail: Apply when writing code');
});

test('a required plugin stays in the prompt when the Project step is left out', () => {
  let s = { ...defaultState(), project: { ...defaultState().project, kind: 'existing', parts: ['models'] } };
  s = setPluginRequired(s, 'ponytail', true);
  const p = buildPrompt(s);
  expect(p).toContain('- Plugins: Required: Ponytail (install if missing, before any other work; always use).\n  - Ponytail: Apply when writing code');
  expect(p).toContain('Required: Ponytail. Run `claude plugin list`');
  // Optional plugins come with the workflow, which is left out here.
  expect(p).not.toMatch(/caveman|superpowers/i);
});
