// @vitest-environment jsdom
import { render } from '../../src/ui/step-rules.js';
import { createStore } from '../../src/store.js';
import { defaultState } from '../../src/state.js';

const mount = store => { const r = render(store); document.body.replaceChildren(r); return r; };

test('builtin switch toggles', () => {
  const store = createStore(defaultState()); const root = mount(store);
  root.querySelector('[role=switch]').click();
  expect(store.get().ui.builtins.mockupFirst).toBe(false);
});

test('add, type, reorder and remove custom rules', () => {
  const store = createStore(defaultState()); store.subscribe((s, o) => o.rerender && mount(store));
  mount(store);
  const add = () => [...document.querySelectorAll('button')].find(b => b.textContent.includes('Add a rule')).click();
  add();
  expect(document.activeElement.tagName).toBe('TEXTAREA');
  document.activeElement.value = 'First\nsecond line'; document.activeElement.dispatchEvent(new Event('input'));
  add();
  document.activeElement.value = 'Other'; document.activeElement.dispatchEvent(new Event('input'));
  expect(store.get().ui.custom.map(r => r.text)).toEqual(['First\nsecond line', 'Other']);
  add();
  document.activeElement.value = 'Third'; document.activeElement.dispatchEvent(new Event('input'));
  // Focus follows the moved rule: pressing the focused button again moves it further.
  document.querySelector('[aria-label="Move rule 3 up"]').click();
  expect(document.activeElement.getAttribute('aria-label')).toBe('Move rule 2 up');
  document.activeElement.click();
  expect(store.get().ui.custom.map(r => r.text)).toEqual(['Third', 'First\nsecond line', 'Other']);
  // At the top its Up button is disabled, so focus lands on Down.
  expect(document.querySelector('[aria-label="Move rule 1 up"]').disabled).toBe(true);
  expect(document.activeElement.getAttribute('aria-label')).toBe('Move rule 1 down');
  document.querySelector('[aria-label="Remove rule 1"]').click();
  document.querySelector('[aria-label="Move rule 2 up"]').click();
  expect(store.get().ui.custom.map(r => r.text)).toEqual(['Other', 'First\nsecond line']);
  document.querySelector('[aria-label="Remove rule 1"]').click();
  expect(store.get().ui.custom.map(r => r.text)).toEqual(['First\nsecond line']);
});

test('rule text with markup renders literally', () => {
  const s = defaultState(); s.ui.custom = [{ id: 'r1', text: '<b>x</b>', enabled: true }];
  const root = mount(createStore(s));
  expect(root.querySelector('textarea').value).toBe('<b>x</b>');
  expect(root.querySelector('b')).toBeNull();
});
