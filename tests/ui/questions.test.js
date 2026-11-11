// @vitest-environment jsdom
import { render as project } from '../../src/ui/step-project.js';
import { render as platform } from '../../src/ui/step-platform.js';
import { createStore } from '../../src/store.js';
import { defaultState } from '../../src/state.js';

const group = (root, label) => root.querySelector(`[role=group][aria-label="${label}"]`);
const chip = (g, text) => [...g.querySelectorAll('button')].find(b => b.textContent === text);

test('single-choice chip selects and deselects', () => {
  const store = createStore(defaultState()); let root = project(store);
  chip(group(root, 'Who uses it?'), 'Just me').click();
  expect(store.get().project.audience).toBe('me');
  root = project(store);
  expect(chip(group(root, 'Who uses it?'), 'Just me').getAttribute('aria-pressed')).toBe('true');
  chip(group(root, 'Who uses it?'), 'Just me').click();
  expect(store.get().project.audience).toBeNull();
});

test('multi-choice chips toggle', () => {
  const store = createStore(defaultState()); const root = platform(store);
  chip(group(root, 'What kind of app?'), 'Web').click();
  chip(group(root, 'What kind of app?'), 'CLI').click();
  expect(store.get().platform.appTypes).toEqual(['web', 'cli']);
});

test('typing updates state without rerender', () => {
  const store = createStore(defaultState()); const calls = [];
  store.subscribe((_, o) => calls.push(o.rerender));
  const input = project(store).querySelector('input, textarea');
  input.value = 'A shopping list'; input.dispatchEvent(new Event('input'));
  expect(store.get().project.description).toBe('A shopping list');
  expect(calls).toEqual([false]);
});

test('"Something else" reveals its text field', () => {
  const store = createStore(defaultState());
  chip(group(project(store), 'How should it feel?'), 'Something else').click();
  expect(project(store).querySelector('[data-field=feelOther]')).not.toBeNull();
});

test('step 1 asks first whether the project is new or already has code', () => {
  const store = createStore(defaultState()); const root = project(store);
  const g = group(root, 'Is this a new project or one that already has code?');
  expect(root.querySelector('.card').contains(g)).toBe(true);
  chip(g, 'Already has code').click();
  expect(store.get().project.kind).toBe('existing');
});

test('step 1 subtitle only promises a stack suggestion for new projects', () => {
  const store = createStore(defaultState());
  expect(project(store).textContent).toContain('suggest a stack');
  chip(group(project(store), 'Is this a new project or one that already has code?'), 'Already has code').click();
  const text = project(store).textContent;
  expect(text).not.toContain('suggest a stack');
  expect(text).toContain('compare the code with what you want');
});

const PARTS_Q = 'What should Claude set up?';

test('existing projects pick which parts to set up; new projects are not asked', () => {
  const store = createStore(defaultState());
  expect(group(project(store), PARTS_Q)).toBeNull();
  chip(group(project(store), 'Is this a new project or one that already has code?'), 'Already has code').click();
  const g = group(project(store), PARTS_Q);
  expect([...g.querySelectorAll('button')].map(b => [b.textContent, b.getAttribute('aria-pressed')]))
    .toEqual([['Workflow (CLAUDE.md)', 'true'], ['UI rules', 'true'], ['Models & agents', 'true']]);
  chip(g, 'Models & agents').click();
  expect(store.get().project.parts).toEqual(['workflow', 'ui']);
});
