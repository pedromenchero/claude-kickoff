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
  expect(root.querySelector('[aria-label=Presets] [aria-pressed=true]')).toBeNull();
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
  await vi.waitFor(() => expect(root.querySelector('[role=alert]').textContent).toBe("That file isn't a kickoff model preset."));
  expect(store.get()).toBe(before);
});

test('file input is cleared after an import so the same file can be picked again', async () => {
  const store = createStore(defaultState()); const root = render(store);
  const input = root.querySelector('input[type=file]');
  Object.defineProperty(input, 'files', { value: [new File(['nope'], 'x.json')] });
  let cleared = false;
  Object.defineProperty(input, 'value', { get: () => '', set: v => { if (v === '') cleared = true; } });
  input.dispatchEvent(new Event('change'));
  await vi.waitFor(() => expect(cleared).toBe(true));
});

test('voice chips pick how agents talk', () => {
  const store = createStore(defaultState()); const root = render(store);
  const group = root.querySelector('[role=group][aria-label="How agents talk"]');
  expect([...group.querySelectorAll('button')].map(b => b.textContent)).toEqual(['Off', 'Caveman', 'Ultra', 'Wenyan (文言文)']);
  expect(group.querySelector('[aria-pressed=true]').textContent).toBe('Caveman');
  [...group.querySelectorAll('button')].find(b => b.textContent === 'Ultra').click();
  expect(store.get().voice).toBe('ultracave');
  // Picking the chosen one again keeps it; there is always a voice.
  const again = render(store).querySelector('[aria-label="How agents talk"] [aria-pressed=true]');
  again.click();
  expect(store.get().voice).toBe('ultracave');
});
