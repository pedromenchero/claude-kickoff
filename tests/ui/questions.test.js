// @vitest-environment jsdom
import { render as project } from '../../src/ui/step-project.js';
import { render as platform } from '../../src/ui/step-platform.js';
import { render as rules } from '../../src/ui/step-rules.js';
import { createStore } from '../../src/store.js';
import { defaultState, setAnswer } from '../../src/state.js';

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
  chip(group(rules(store), 'How should it feel?'), 'Something else').click();
  expect(store.get().ui.feel).toBe('other');
  expect(rules(store).querySelector('[data-field=feelOther]')).not.toBeNull();
});

const questions = root => [...root.querySelectorAll('.card > .q')].map(q => q.textContent);

test('project step asks only what it is, who it is for and what it does', () => {
  expect(questions(project(createStore(defaultState())))).toEqual(
    ['Describe it in one sentence', 'Who uses it?', 'What must a user be able to do on day one?']);
});

test('UI step asks about the look before the rules', () => {
  expect(questions(rules(createStore(defaultState())))).toEqual(
    ['How should it feel?', 'Light or dark?', 'Which languages does the interface need?', 'How strict should accessibility be?']);
});

test('where-it-runs questions go from shape to people to behaviour to tools', () => {
  expect(questions(platform(createStore(defaultState())))).toEqual([
    'What kind of app?', 'Which systems should it run on?',
    'Who can reach it?', 'Does it have user accounts?', 'How many people will use it?',
    'Does it need to work offline?', 'What data does it keep?', 'Anything it must connect to?',
    'Preferred languages or tools']);
});

test('the project step no longer asks new-or-existing; that lives on the start step', () => {
  expect(group(project(createStore(defaultState())), 'Is this a new project or one that already has code?')).toBeNull();
});

test('project step subtitle only promises a stack suggestion for new projects', () => {
  expect(project(createStore(defaultState())).textContent).toContain('suggest a stack');
  const text = project(createStore(setAnswer(defaultState(), 'project', 'kind', 'existing'))).textContent;
  expect(text).not.toContain('suggest a stack');
  expect(text).toContain('compare the code with what you want');
});
