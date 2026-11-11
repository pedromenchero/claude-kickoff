// @vitest-environment jsdom
import { render } from '../../src/ui/step-models.js';
import { createStore } from '../../src/store.js';
import { defaultState } from '../../src/state.js';

const pick = (sel, v) => { sel.value = v; sel.dispatchEvent(new Event('change')); };

test('changing primary resets fallback; fallback lists only weaker models', () => {
  const store = createStore(defaultState()); let root = render(store);
  pick(root.querySelector('[aria-label="Main conversation model"]'), 'sonnet');
  expect(store.get().models.main).toEqual({ primary: 'sonnet', fallback: 'haiku' });
  root = render(store);
  const opts = [...root.querySelector('[aria-label="Main conversation fallback"]').options].map(o => o.value);
  expect(opts).toEqual(['haiku', '']);
  expect(root.querySelector('[aria-pressed=true]')).toBeNull();
});

test('preset chip applies preset', () => {
  const store = createStore(defaultState()); const root = render(store);
  [...root.querySelectorAll('button')].find(b => b.textContent === 'Cheaper').click();
  expect(store.get().preset).toBe('cheaper');
  expect(store.get().models.implementerComplex.primary).toBe('opus');
});

test('bad import shows an alert and keeps state', async () => {
  const store = createStore(defaultState()); const root = render(store); const before = store.get();
  const input = root.querySelector('input[type=file]');
  Object.defineProperty(input, 'files', { value: [new File(['nope'], 'x.json')] });
  input.dispatchEvent(new Event('change'));
  await new Promise(r => setTimeout(r, 0));
  expect(root.querySelector('[role=alert]').textContent).toBe("That file isn't a kickoff model preset.");
  expect(store.get()).toBe(before);
});
