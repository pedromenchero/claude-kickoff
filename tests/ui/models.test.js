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

test('presets are a toolbar at the top of the models card, then the table', () => {
  const root = render(createStore(defaultState()));
  const card = root.querySelector('.models-table').closest('.card');
  const bar = card.firstElementChild;
  expect(bar.matches('.preset-bar')).toBe(true);
  expect(bar.nextElementSibling.matches('.models-table')).toBe(true);
  expect(bar.querySelector('.q').textContent).toBe('Preset');
  expect(bar.querySelector('.hint').textContent).toBe('Sets every row below. Change any row after.');
  const seg = bar.querySelector('[role=group][aria-label=Presets]');
  expect(seg.matches('.seg')).toBe(true);
  expect([...seg.querySelectorAll('button')].map(b => b.textContent)).toEqual(['Cheaper', 'Balanced', 'Quality']);
});
