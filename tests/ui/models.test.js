// @vitest-environment jsdom
import { render } from '../../src/ui/step-models.js';
import { createStore } from '../../src/store.js';
import { defaultState } from '../../src/state.js';

const pick = (sel, v) => { sel.value = v; sel.dispatchEvent(new Event('change')); };

test('one model per kind of work, every model pickable, no fallback', () => {
  const store = createStore(defaultState()); let root = render(store);
  expect(root.querySelectorAll('select').length).toBe(root.querySelectorAll('td.work').length);
  expect([...root.querySelectorAll('th')].map(th => th.textContent)).toEqual(['Kind of work', 'Model']);
  expect(root.textContent).not.toMatch(/fallback/i);
  const complex = root.querySelector('[aria-label="Implementing, complex model"]');
  expect(complex.value).toBe('opus');
  expect([...complex.options].map(o => o.value)).toEqual(['fable', 'opus', 'sonnet', 'haiku']);
  pick(root.querySelector('[aria-label="Main conversation model"]'), 'sonnet');
  expect(store.get().models.main).toBe('sonnet');
  root = render(store);
  expect(root.querySelector('[aria-label=Presets] [aria-pressed=true]')).toBeNull();
});

test('preset chip applies preset', () => {
  const store = createStore(defaultState()); const root = render(store);
  [...root.querySelectorAll('button')].find(b => b.textContent === 'Cheaper').click();
  expect(store.get().preset).toBe('cheaper');
  expect(store.get().models.implementerComplex).toBe('sonnet');
});

test('no export or import buttons', () => {
  const root = render(createStore(defaultState()));
  const labels = [...root.querySelectorAll('button')].map(b => b.textContent);
  expect(labels).not.toContain('Export choices');
  expect(labels).not.toContain('Import choices');
  expect(root.querySelector('input[type=file]')).toBeNull();
});

test('presets are options above the models card, which holds only the table', () => {
  const root = render(createStore(defaultState()));
  const card = root.querySelector('.models-table').closest('.card');
  const bar = card.previousElementSibling;
  expect(bar.matches('.preset-bar')).toBe(true);
  expect(card.firstElementChild.matches('.models-table')).toBe(true);
  expect(bar.querySelector('.q').textContent).toBe('Preset');
  expect(bar.querySelector('.hint').textContent).toBe('Sets every row below. Change any row after.');
  const seg = bar.querySelector('[role=group][aria-label=Presets]');
  expect(seg.matches('.seg')).toBe(true);
  expect([...seg.querySelectorAll('button')].map(b => b.textContent)).toEqual(['Cheaper', 'Balanced', 'Quality']);
});

test('design approval: the agent row appears only when an agent approves', () => {
  const store = createStore(defaultState()); let root = render(store);
  expect(root.querySelector('[aria-label="Design approval model"]')).toBeNull();
  [...root.querySelectorAll('[role=radio]')].find(b => b.textContent === 'An agent').click();
  expect(store.get().designApprover).toBe('agent');
  root = render(store);
  expect(root.querySelector('[aria-label="Design approval model"]').value).toBe('opus');
});

test('the UI reviewer has a model row only when its rule is on', async () => {
  const { setBuiltinRule } = await import('../../src/state.js');
  const label = '[aria-label="UI consistency review model"]';
  expect(render(createStore(defaultState())).querySelector(label)).toBeNull();
  expect(render(createStore(setBuiltinRule(defaultState(), 'uiReview', true))).querySelector(label)).not.toBeNull();
});
