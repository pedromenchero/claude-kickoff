// @vitest-environment jsdom
import { render as start } from '../../src/ui/step-start.js';
import { createStore } from '../../src/store.js';
import { defaultState } from '../../src/state.js';
import { STEPS } from '../../src/ui/wizard.js';
import { OPTIONS } from '../../src/catalog.js';

const group = (root, label) => root.querySelector(`[role=group][aria-label="${label}"]`);
const chip = (g, text) => [...g.querySelectorAll('button')].find(b => (b.querySelector('.t') ?? b).textContent === text);
const KIND_Q = 'Is this a new project or one that already has code?';
const PARTS_Q = 'What should Claude set up?';

test('the start step asks new or existing first', () => {
  const store = createStore(defaultState()); const root = start(store);
  expect([...group(root, KIND_Q).querySelectorAll('.tile .d')].every(d => d.textContent.length > 20)).toBe(true);
  chip(group(root, KIND_Q), 'Already has code').click();
  expect(store.get().project.kind).toBe('existing');
});

test('existing projects pick which parts to set up; new projects are not asked', () => {
  const store = createStore(defaultState());
  expect(group(start(store), PARTS_Q)).toBeNull();
  chip(group(start(store), KIND_Q), 'Already has code').click();
  const g = group(start(store), PARTS_Q);
  expect([...g.querySelectorAll('button')].map(b => [b.textContent, b.getAttribute('aria-pressed')]))
    .toEqual([['Project', 'true'], ['Where it runs', 'true'], ['Look and rules', 'true'], ['Models', 'true']]);
  chip(g, 'Models').click();
  expect(store.get().project.parts).toEqual(['project', 'platform', 'ui']);
});

test('each chip has the same name as the step it controls', () => {
  const steps = STEPS.filter(st => st.part);
  expect(OPTIONS.parts.map(o => [o.value, o.label])).toEqual(steps.map(st => [st.part, st.title]));
});
