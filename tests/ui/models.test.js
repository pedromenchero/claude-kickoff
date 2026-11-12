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

test('no export or import buttons', () => {
  const root = render(createStore(defaultState()));
  const labels = [...root.querySelectorAll('button')].map(b => b.textContent);
  expect(labels).not.toContain('Export choices');
  expect(labels).not.toContain('Import choices');
  expect(root.querySelector('input[type=file]')).toBeNull();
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

test('how agents talk comes first, before the presets and the table', () => {
  const root = render(createStore(defaultState()));
  const voice = root.querySelector('[aria-label="How agents talk"]');
  const presets = root.querySelector('[aria-label=Presets]');
  expect(voice.compareDocumentPosition(presets) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test('preset chips sit inside the models card, above the table', () => {
  const root = render(createStore(defaultState()));
  const card = root.querySelector('.models-table').closest('.card');
  expect(card.contains(root.querySelector('[aria-label=Presets]'))).toBe(true);
  expect(card.querySelector('[aria-label=Presets]').nextElementSibling.matches('.models-table')).toBe(true);
});

test('presets have a label and a hint saying what they do', () => {
  const root = render(createStore(defaultState()));
  const card = root.querySelector('.models-table').closest('.card');
  expect(card.querySelector('.q').textContent).toBe('Start from a preset');
  expect(card.querySelector('.hint').textContent).toMatch(/every row/);
  expect(card.querySelector('.q').compareDocumentPosition(root.querySelector('[aria-label=Presets]')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
