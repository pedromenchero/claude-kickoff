// @vitest-environment jsdom
import { createStore } from '../../src/store.js';
import { mountWizard } from '../../src/ui/wizard.js';
import { defaultState } from '../../src/state.js';
import { buildPrompt } from '../../src/prompt.js';
import { render as models } from '../../src/ui/step-models.js';

const mount = () => { const root = document.createElement('div'); const store = createStore(defaultState()); mountWizard(root, store); return { root, store }; };
const live = root => root.querySelector('.preview .prompt');

test('the live prompt shows the current prompt and marks what an answer changed', () => {
  const { root } = mount();
  expect(live(root).textContent).toBe(buildPrompt(defaultState()));
  expect(live(root).querySelector('.new')).toBeNull();
  root.querySelector('[data-nav=next]').click();
  const input = root.querySelector('[data-field=description]');
  input.value = 'A recipe box'; input.dispatchEvent(new Event('input'));
  expect(live(root).textContent).toContain('- Description: A recipe box');
  expect([...live(root).querySelectorAll('.new')].map(s => s.textContent)).toContain('- Description: A recipe box\n');
});

test('prompt headings are marked, and the text is unchanged', () => {
  const { root } = mount();
  const heads = [...live(root).querySelectorAll('.h')].map(s => s.textContent.trim());
  expect(heads[0]).toBe('# New project setup');
  expect(heads).toContain('## What to do');
});

test('the live prompt is hidden on the prompt step itself', () => {
  const { root } = mount();
  expect(root.querySelector('.app').classList.contains('with-preview')).toBe(true);
  [...root.querySelectorAll('.rail button')].at(-1).click();
  expect(root.querySelector('.app').classList.contains('with-preview')).toBe(false);
});

test('earlier steps show as visited, not done', () => {
  const { root } = mount();
  root.querySelector('[data-nav=next]').click(); root.querySelector('[data-nav=next]').click();
  expect([...root.querySelectorAll('.rail li')].map(li => li.className)).toEqual(['past', 'past', 'on', '', '', '', '']);
  expect(root.querySelector('.rail li.done')).toBeNull();
});

test('every fallback carries a label for narrow screens', () => {
  const root = models(createStore(defaultState()));
  const cells = root.querySelectorAll('td.fb-cell');
  expect(cells.length).toBeGreaterThan(0);
  for (const c of cells) expect(c.querySelector('.fb-label').textContent).toBe('Fallback');
});
