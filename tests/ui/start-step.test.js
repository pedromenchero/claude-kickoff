// @vitest-environment jsdom
import { render as start } from '../../src/ui/step-start.js';
import { createStore } from '../../src/store.js';
import { defaultState } from '../../src/state.js';

const group = (root, label) => root.querySelector(`[role=group][aria-label="${label}"]`);
const chip = (g, text) => [...g.querySelectorAll('button')].find(b => b.textContent === text);
const KIND_Q = 'Is this a new project or one that already has code?';
const PARTS_Q = 'What should Claude set up?';

test('the start step asks new or existing first', () => {
  const store = createStore(defaultState()); const root = start(store);
  expect(root.querySelector('.card').contains(group(root, KIND_Q))).toBe(true);
  chip(group(root, KIND_Q), 'Already has code').click();
  expect(store.get().project.kind).toBe('existing');
});

test('existing projects pick which parts to set up; new projects are not asked', () => {
  const store = createStore(defaultState());
  expect(group(start(store), PARTS_Q)).toBeNull();
  chip(group(start(store), KIND_Q), 'Already has code').click();
  const g = group(start(store), PARTS_Q);
  expect([...g.querySelectorAll('button')].map(b => [b.textContent, b.getAttribute('aria-pressed')]))
    .toEqual([['Workflow (CLAUDE.md)', 'true'], ['UI rules', 'true'], ['Models & agents', 'true']]);
  chip(g, 'Models & agents').click();
  expect(store.get().project.parts).toEqual(['workflow', 'ui']);
});
