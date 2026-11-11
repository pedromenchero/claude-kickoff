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
  document.querySelectorAll('[aria-label="Move rule up"]')[1].click();
  expect(store.get().ui.custom.map(r => r.text)).toEqual(['Other', 'First\nsecond line']);
  expect(document.querySelectorAll('[aria-label="Move rule up"]')[0].disabled).toBe(true);
  document.querySelectorAll('[aria-label="Remove rule"]')[0].click();
  expect(store.get().ui.custom.map(r => r.text)).toEqual(['First\nsecond line']);
});

test('rule text with markup renders literally', () => {
  const s = defaultState(); s.ui.custom = [{ id: 'r1', text: '<b>x</b>', enabled: true }];
  const root = mount(createStore(s));
  expect(root.querySelector('textarea').value).toBe('<b>x</b>');
  expect(root.querySelector('b')).toBeNull();
});
