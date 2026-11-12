// @vitest-environment jsdom
import { render } from '../../src/ui/step-tips.js';
import { createStore } from '../../src/store.js';
import { defaultState } from '../../src/state.js';
import { buildPrompt } from '../../src/prompt.js';

const mount = () => { document.body.replaceChildren(render(createStore(defaultState()))); return document.body; };
const card = (root, id) => root.querySelector(`[data-tip=${id}]`);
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
  expect(headings).toEqual(['Workflow', 'Save tokens']);
});

test('Copy puts that plugin\'s commands on the clipboard', async () => {
  const written = [];
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => written.push(t) }, configurable: true });
  const root = mount();
  card(root, 'ponytail').querySelector('button').click(); await new Promise(r => setTimeout(r, 0));
  expect(written).toEqual(['/plugin marketplace add DietrichGebert/ponytail\n/plugin install ponytail@ponytail']);
  expect(card(root, 'ponytail').querySelector('button').textContent).toBe('Copied ✓');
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
