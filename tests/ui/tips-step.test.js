// @vitest-environment jsdom
import { render } from '../../src/ui/step-tips.js';
import { createStore } from '../../src/store.js';
import { defaultState } from '../../src/state.js';
import { buildPrompt } from '../../src/prompt.js';

const mount = () => { document.body.replaceChildren(render(createStore(defaultState()))); return document.body; };
const card = (root, id) => root.querySelector(`[data-tip=${id}]`);

test('shows Caveman and Ponytail with their install commands', () => {
  const root = mount();
  expect(card(root, 'caveman').querySelector('pre').textContent)
    .toBe('/plugin marketplace add JuliusBrussee/caveman\n/plugin install caveman@caveman');
  expect(card(root, 'ponytail').querySelector('pre').textContent)
    .toBe('/plugin marketplace add DietrichGebert/ponytail\n/plugin install ponytail@ponytail');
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

test('the recommendations stay out of the prompt', () => {
  expect(buildPrompt(defaultState())).not.toMatch(/caveman|ponytail/i);
});
