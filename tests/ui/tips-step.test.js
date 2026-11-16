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

test('the prompt tells Claude how to use each plugin if it is installed', () => {
  const p = buildPrompt(defaultState());
  expect(p).toContain('If the superpowers plugin is installed, use its skills');
  expect(p).toContain('- Superpowers integration: if the superpowers plugin is installed,');
  expect(p).toContain('- Caveman integration: if the caveman plugin is installed,');
  expect(p).toContain('- Ponytail integration: if the ponytail plugin is installed,');
  expect(p).not.toContain('uses the superpowers plugin');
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
  expect(p).toContain('- Plugins: Superpowers, Caveman and Ponytail are optional: use them only if already installed, and never install them yourself.');
  expect(p).not.toContain('claude plugin');
  expect(p).not.toContain('restart Claude Code');
});

test('a required plugin is installed if missing and must be used', () => {
  let s = setPluginRequired(defaultState(), 'caveman', true);
  s = setPluginRequired(s, 'superpowers', true);
  const p = buildPrompt(s);
  expect(p).toContain('- Plugins: Superpowers and Caveman are required: they must be installed and used as described here; if one is missing, install it before any other work. Ponytail is optional:');
  expect(p).toContain('3. Make sure the required plugins are installed: Superpowers and Caveman. Check with `claude plugin list`');
  expect(p).toContain('   - Caveman: `claude plugin marketplace add JuliusBrussee/caveman`, then `claude plugin install caveman@caveman`');
  expect(p).toContain('   - Superpowers: `claude plugin install superpowers@claude-plugins-official`');
  expect(p).toContain('4. Create the files described below');
  expect(p).toContain('restart Claude Code (`claude --continue` keeps this conversation)');
  expect(p).toContain('- Caveman integration: the caveman plugin is required: use it for chat replies');
  expect(p).toContain('The superpowers plugin is required: use its skills for each of these steps.');
  expect(p).toContain('- Superpowers integration: the superpowers plugin is required: when executing a plan');
  expect(p).toContain('- Ponytail integration: if the ponytail plugin is installed,');
});

test('a required plugin stays in the prompt when the Project step is left out', () => {
  let s = { ...defaultState(), project: { ...defaultState().project, kind: 'existing', parts: ['models'] } };
  s = setPluginRequired(s, 'ponytail', true);
  const p = buildPrompt(s);
  expect(p).toContain('- Ponytail integration: the ponytail plugin is required:');
  expect(p).toContain('Make sure the required plugins are installed: Ponytail.');
  expect(p).not.toContain('Caveman integration');
});
