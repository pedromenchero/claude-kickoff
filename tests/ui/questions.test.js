// @vitest-environment jsdom
import { render as project } from '../../src/ui/step-project.js';
import { render as platform } from '../../src/ui/step-platform.js';
import { render as look } from '../../src/ui/step-look.js';
import { render as rules } from '../../src/ui/step-rules.js';
import { createStore } from '../../src/store.js';
import { defaultState, setAnswer } from '../../src/state.js';

const group = (root, label) => root.querySelector(`[role=group][aria-label="${label}"]`);
const chip = (g, text) => [...g.querySelectorAll('button')].find(b => b.textContent === text);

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

const questions = root => [...root.querySelectorAll('.q')].map(q => q.textContent);

test('project step asks only what it is, who it is for and what it does', () => {
  expect(questions(project(createStore(defaultState())))).toEqual(
    ['What are we building?', 'What is it, in one sentence?', 'Who uses it?', 'How many people will use it?', 'What must a user be able to do on day one?', 'Where is the remote git repository?']);
});

test('the look step asks only about the look, and the rules step only about YAGNI and merging', () => {
  expect(questions(rules(createStore(defaultState())))).toEqual(['Should we enforce YAGNI?', 'Merge a feature as soon as you validate it?']);
  expect(questions(look(createStore(defaultState())))).toEqual(
    ['How should it feel?', 'Light or dark?', 'Which screen sizes is it designed for?', 'Which languages does the interface need?', 'How strict should accessibility be?']);
});

test('where-it-runs questions go from shape to data to tools', () => {
  expect(questions(platform(createStore(defaultState())))).toEqual([
    'What kind of app?', 'Which systems should it run on?', 'Who can reach it?',
    'Does it have user accounts?', 'Does it need to work offline?', 'What data does it keep?', 'Anything it must connect to?',
    'Which languages or tools should we use?']);
});

test('project step subtitle covers both an empty folder and code already there', () => {
  expect(project(createStore(defaultState())).textContent).toContain('works in an empty folder and in a project that already has code');
});

test('the project step asks app or game, and a game changes the later questions', () => {
  const store = createStore(defaultState());
  chip(group(project(store), 'What are we building?'), 'Game').click();
  expect(store.get().project.type).toBe('game');
  const text = platform(store).textContent + look(store).textContent + rules(store).textContent;
  for (const q of ['2D or 3D?', 'How is it played?', 'What art style?', 'Prototype first', 'Does it have user accounts?', 'Does it need to work offline?', 'What data does it keep?']) expect(text).toContain(q);
  for (const q of ['Terminal UI', 'Light or dark?', 'UI kit page', 'Who can reach it?']) expect(text).not.toContain(q);
  expect(project(store).textContent).not.toContain('How many people will use it?');
});
