// @vitest-environment jsdom
import { createStore } from '../../src/store.js';
import { mountWizard } from '../../src/ui/wizard.js';
import { defaultState } from '../../src/state.js';

const mount = () => { const root = document.createElement('div'); const store = createStore(defaultState()); mountWizard(root, store); return { root, store }; };

test('every step has the same layout: no live prompt beside the questions', () => {
  const { root } = mount();
  for (const btn of root.querySelectorAll('.rail button')) {
    btn.click();
    expect(root.querySelector('.preview')).toBeNull();
    expect(root.querySelector('.app').className).toBe('app');
  }
});

test('prompt headings are marked, and the text is unchanged', () => {
  const { root } = mount();
  [...root.querySelectorAll('.rail button')].at(-1).click();
  const heads = [...root.querySelectorAll('#prompt-text .h')].map(s => s.textContent.trim());
  expect(heads[0]).toBe('# New project setup');
  expect(heads).toContain('## Step 1: Tech stack');
  expect(heads).toContain('### CLAUDE.md');
});

test('earlier steps show as visited, not done', () => {
  const { root } = mount();
  root.querySelector('[data-nav=next]').click(); root.querySelector('[data-nav=next]').click();
  expect([...root.querySelectorAll('.rail li')].map(li => li.className)).toEqual(['past', 'past', 'on', '', '', '', '']);
  expect(root.querySelector('.rail li.done')).toBeNull();
});
