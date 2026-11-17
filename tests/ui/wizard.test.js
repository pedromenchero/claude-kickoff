// @vitest-environment jsdom
import { h } from '../../src/ui/dom.js';
import { createStore } from '../../src/store.js';
import { mountWizard } from '../../src/ui/wizard.js';
import { defaultState } from '../../src/state.js';

const steps = [1, 2, 3, 4, 5].map(n => ({ id: 's' + n, title: 'S' + n, render: () => h('section', {}, h('h1', { tabindex: -1 }, 'S' + n)),
  ...(n === 5 && { actions: () => [h('button', { 'data-action': 'final' }, 'Final')] }) }));

test('h never parses HTML', () => {
  const el = h('p', {}, '<img src=x onerror=alert(1)>');
  expect(el.querySelector('img')).toBeNull();
  expect(el.textContent).toBe('<img src=x onerror=alert(1)>');
});

test('navigation via Next, Back and rail', () => {
  const root = document.createElement('div'); const saved = [];
  const store = createStore({ ...defaultState(), step: 's1' });
  store.subscribe(s => saved.push(s.step));
  mountWizard(root, store, steps);
  const back = root.querySelector('[data-nav=back]'), next = root.querySelector('[data-nav=next]');
  expect(back.disabled).toBe(true);
  next.click();
  expect(root.querySelector('h1').textContent).toBe('S2');
  expect(document.title).toBe('S2 | Kickoff');
  expect(root.querySelector('[aria-current=step]').textContent).toContain('S2');
  root.querySelectorAll('.rail button')[4].click();
  expect(root.querySelector('h1').textContent).toBe('S5');
  expect(root.querySelector('[data-nav=next]')).toBeNull();
  expect(root.querySelector('.bar [data-action=final]')).not.toBeNull();
  root.querySelector('[data-nav=back]').click();
  expect(root.querySelector('[data-nav=next]')).not.toBeNull();
  expect(root.querySelector('[data-action=final]')).toBeNull();
  expect(saved.at(-1)).toBe('s4');
});

test('opens on the saved step', () => {
  const root = document.createElement('div');
  mountWizard(root, createStore({ ...defaultState(), step: 's3' }), steps);
  expect(root.querySelector('h1').textContent).toBe('S3');
});

test('focus stays on the control after a choice re-renders the step', () => {
  const root = document.createElement('div'); document.body.replaceChildren(root);
  const store = createStore({ ...defaultState(), step: 's1' });
  const rerenderStep = { id: 's1', title: 'S1', render: st => h('section', {}, h('h1', { tabindex: -1 }, 'S1'),
    h('button', { 'data-x': 'a', onClick: () => st.update(s => ({ ...s, preset: 'a' }), { rerender: true }) }, 'A'),
    h('button', { 'data-x': 'b', onClick: () => st.update(s => ({ ...s, preset: 'b' }), { rerender: true }) }, 'B')) };
  mountWizard(root, store, [rerenderStep, ...steps.slice(1)]);
  const b = root.querySelector('[data-x=b]'); b.focus(); b.click();
  expect(root.querySelector('[data-x=b]')).not.toBe(b);
  expect(document.activeElement).toBe(root.querySelector('[data-x=b]'));
});

test('entry animation plays on step change only, not on same-step re-render', () => {
  const root = document.createElement('div');
  const store = createStore(defaultState());
  mountWizard(root, store, steps);
  const content = root.querySelector('#content');
  expect(content.classList.contains('settled')).toBe(false);
  store.update(s => ({ ...s }), { rerender: true });
  expect(content.classList.contains('settled')).toBe(true);
  root.querySelector('[data-nav=next]').click();
  expect(content.classList.contains('settled')).toBe(false);
});

test('each step is a history entry: the browser Back button and #step links change step', async () => {
  const root = document.createElement('div');
  mountWizard(root, createStore({ ...defaultState(), step: 's1' }), steps);
  const hashChanged = () => new Promise(r => window.addEventListener('hashchange', () => r(), { once: true }));
  root.querySelector('[data-nav=next]').click();
  root.querySelector('[data-nav=next]').click();
  expect(location.hash).toBe('#s3');
  history.back(); await hashChanged();
  expect(root.querySelector('h1').textContent).toBe('S2');
  location.hash = '#s5'; await hashChanged();
  expect(root.querySelector('h1').textContent).toBe('S5');
});
