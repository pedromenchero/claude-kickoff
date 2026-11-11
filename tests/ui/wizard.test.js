// @vitest-environment jsdom
import { h } from '../../src/ui/dom.js';
import { createStore } from '../../src/store.js';
import { mountWizard } from '../../src/ui/wizard.js';
import { defaultState } from '../../src/state.js';

const steps = [1, 2, 3, 4, 5].map(n => ({ n, title: 'S' + n, render: () => h('section', {}, h('h1', { tabindex: -1 }, 'S' + n)),
  ...(n === 5 && { actions: () => [h('button', { 'data-action': 'final' }, 'Final')] }) }));

test('h never parses HTML', () => {
  const el = h('p', {}, '<img src=x onerror=alert(1)>');
  expect(el.querySelector('img')).toBeNull();
  expect(el.textContent).toBe('<img src=x onerror=alert(1)>');
});

test('navigation via Next, Back and rail', () => {
  const root = document.createElement('div'); const saved = [];
  const store = createStore(defaultState(), { save: s => saved.push(s.step) });
  mountWizard(root, store, steps);
  const back = root.querySelector('[data-nav=back]'), next = root.querySelector('[data-nav=next]');
  expect(back.disabled).toBe(true);
  next.click();
  expect(root.querySelector('h1').textContent).toBe('S2');
  expect(root.querySelector('[aria-current=step]').textContent).toContain('S2');
  root.querySelectorAll('.rail button')[4].click();
  expect(root.querySelector('h1').textContent).toBe('S5');
  expect(root.querySelector('[data-nav=next]')).toBeNull();
  expect(root.querySelector('.bar [data-action=final]')).not.toBeNull();
  root.querySelector('[data-nav=back]').click();
  expect(root.querySelector('[data-nav=next]')).not.toBeNull();
  expect(root.querySelector('[data-action=final]')).toBeNull();
  expect(saved.at(-1)).toBe(4);
});

test('opens on the saved step', () => {
  const root = document.createElement('div');
  mountWizard(root, createStore({ ...defaultState(), step: 3 }), steps);
  expect(root.querySelector('h1').textContent).toBe('S3');
});
