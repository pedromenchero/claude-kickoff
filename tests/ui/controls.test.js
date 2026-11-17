// @vitest-environment jsdom
import { render as project } from '../../src/ui/step-project.js';
import { render as platform } from '../../src/ui/step-platform.js';
import { render as rules } from '../../src/ui/step-rules.js';
import { render as models } from '../../src/ui/step-models.js';
import { createStore } from '../../src/store.js';
import { defaultState } from '../../src/state.js';

const byLabel = (root, label) => root.querySelector(`[aria-label="${label}"]`);
const radio = (g, text) => [...g.querySelectorAll('[role=radio]')].find(b => b.textContent.endsWith(text));
// Re-render into the document on every change, as the wizard does.
const live = (step, store) => { const draw = () => document.body.replaceChildren(step(store)); store.subscribe((_, o) => o.rerender && draw()); draw(); return () => document.body; };

test('ordered single choices are a radio group: click picks, click again clears', () => {
  const store = createStore(defaultState()); const root = live(project, store);
  const g = () => byLabel(root(), 'Who uses it?');
  expect(g().getAttribute('role')).toBe('radiogroup');
  radio(g(), 'Just me').click();
  expect(store.get().project.audience).toBe('me');
  expect(radio(g(), 'Just me').getAttribute('aria-checked')).toBe('true');
  radio(g(), 'Just me').click();
  expect(store.get().project.audience).toBeNull();
});

test('arrow keys move the choice and keep focus on it; only one radio is in the tab order', () => {
  const store = createStore(defaultState()); const root = live(project, store);
  const g = () => byLabel(root(), 'Who uses it?');
  expect([...g().querySelectorAll('[role=radio]')].map(b => b.tabIndex)).toEqual([0, -1, -1]);
  radio(g(), 'Just me').click();
  radio(g(), 'Just me').focus();
  radio(g(), 'Just me').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  expect(store.get().project.audience).toBe('group');
  expect(document.activeElement.textContent).toBe('A small group I know');
  expect([...g().querySelectorAll('[role=radio]')].map(b => b.tabIndex)).toEqual([-1, 0, -1]);
});

test('pick-many questions use check chips', () => {
  const root = platform(createStore(defaultState()));
  const g = byLabel(root, 'What kind of app?');
  expect(g.classList.contains('multi')).toBe(true);
  expect(byLabel(root, 'Who can reach it?').getAttribute('role')).toBe('radiogroup');
});

test('systems follow the app type', () => {
  const store = createStore(defaultState()); const root = live(platform, store);
  const systems = () => { const g = byLabel(root(), 'Which systems should it run on?'); return g && [...g.querySelectorAll('button')].map(b => b.textContent); };
  const app = t => [...byLabel(root(), 'What kind of app?').querySelectorAll('button')].find(b => b.textContent === t).click();
  expect(systems()).toEqual(['Linux', 'macOS', 'Windows', 'iOS', 'Android']);
  app('Mobile');
  expect(systems()).toEqual(['iOS', 'Android']);
  [...byLabel(root(), 'Which systems should it run on?').querySelectorAll('button')].find(b => b.textContent === 'iOS').click();
  app('Mobile'); app('Web');
  expect(systems()).toBeNull();
  // A system no longer offered is dropped from the answers.
  expect(store.get().platform.os).toEqual([]);
  app('CLI');
  expect(systems()).toEqual(['Linux', 'macOS', 'Windows']);
});

test('feel is picked from preview tiles; "Something else" asks for words', () => {
  const store = createStore(defaultState()); const root = live(rules, store);
  const g = () => byLabel(root(), 'How should it feel?');
  expect(g().getAttribute('role')).toBe('radiogroup');
  expect([...g().querySelectorAll('[role=radio]')].map(b => b.querySelector('.mini') !== null)).toEqual([true, true, true, true]);
  radio(g(), 'Playful').click();
  expect(store.get().ui.feel).toBe('playful');
  radio(g(), 'Something else').click();
  expect(root().querySelector('[data-field=feelOther]')).not.toBeNull();
});

test('only switches with long options stand upright on phones', () => {
  const root = platform(createStore(defaultState()));
  expect(byLabel(root, 'Who can reach it?').classList.contains('long')).toBe(true);
  expect(byLabel(root, 'Does it need to work offline?').classList.contains('long')).toBe(false);
});

test('light or dark is picked from three small pictures', () => {
  const store = createStore(defaultState()); const root = live(rules, store);
  const g = () => byLabel(root(), 'Light or dark?');
  expect(g().getAttribute('role')).toBe('radiogroup');
  expect([...g().querySelectorAll('[role=radio]')].map(b => b.querySelector('.mini') && b.textContent)).toEqual(['Light', 'Dark', 'Both']);
  radio(g(), 'Both').click();
  expect(store.get().ui.theme).toBe('both');
});

test('app types and reach carry an icon next to each label', () => {
  const root = platform(createStore(defaultState()));
  for (const label of ['What kind of app?', 'Who can reach it?']) {
    const buttons = [...byLabel(root, label).querySelectorAll('button')];
    expect(buttons.every(b => b.querySelector('svg.icon[aria-hidden=true]'))).toBe(true);
  }
  expect([...byLabel(root, 'What kind of app?').querySelectorAll('button')].map(b => b.textContent)).toEqual(['Web', 'Mobile', 'Desktop', 'Terminal UI', 'CLI']);
});

test('the tiny pictures never reuse page class names like bar or btn', () => {
  const root = rules(createStore(defaultState()));
  const used = [...root.querySelectorAll('.mini *')].flatMap(e => [...e.classList]);
  for (const page of ['bar', 'btn', 'card', 'chip', 'tile', 'step']) expect(used).not.toContain(page);
});

test('terminal-only apps skip "who can reach it?" and the light or dark choice', () => {
  const store = createStore(defaultState()); const root = live(platform, store);
  const app = t => [...byLabel(root(), 'What kind of app?').querySelectorAll('button')].find(b => b.textContent === t).click();
  app('Terminal UI');
  expect(byLabel(root(), 'Who can reach it?')).toBeNull();
  expect(byLabel(root(), 'Which systems should it run on?')).not.toBeNull();
  expect(byLabel(rules(store), 'Light or dark?')).toBeNull();
  app('Web');
  expect(byLabel(root(), 'Who can reach it?')).not.toBeNull();
  expect(byLabel(rules(store), 'Light or dark?')).not.toBeNull();
});

test('the UI kit rule is not offered for a CLI-only app, but is for a terminal UI', () => {
  const titles = s => [...rules(createStore(s)).querySelectorAll('.rule .t')].map(t => t.textContent);
  const withTypes = types => ({ ...defaultState(), platform: { ...defaultState().platform, appTypes: types } });
  expect(titles(withTypes(['cli']))).not.toContain('UI kit page');
  expect(titles(withTypes(['tui']))).toContain('UI kit page');
  expect(titles(withTypes(['cli', 'web']))).toContain('UI kit page');
});

test('screen sizes follow the app type: all for web, phone and tablet for mobile, none for desktop or terminal', () => {
  const store = createStore(defaultState()); const root = live(platform, store);
  const sizes = () => { const g = byLabel(root(), 'Which screen sizes is it designed for?'); return g && [...g.querySelectorAll('button')].map(b => b.textContent); };
  const pick = (label, t) => [...byLabel(root(), label).querySelectorAll('button')].find(b => b.textContent === t).click();
  expect(sizes()).toEqual(['Phone', 'Tablet', 'Computer']);
  pick('What kind of app?', 'Web');
  expect(sizes()).toEqual(['Phone', 'Tablet', 'Computer']);
  pick('Which screen sizes is it designed for?', 'Computer');
  pick('Which screen sizes is it designed for?', 'Phone');
  pick('What kind of app?', 'Mobile'); pick('What kind of app?', 'Web');
  expect(sizes()).toEqual(['Phone', 'Tablet']);
  // A size no longer offered is dropped from the answers.
  expect(store.get().platform.screens).toEqual(['phone']);
  pick('What kind of app?', 'Mobile'); pick('What kind of app?', 'Desktop');
  expect(sizes()).toBeNull();
  expect(store.get().platform.screens).toEqual([]);
});

test('every question has a (?) button that opens its help, and it stays open after an answer', () => {
  for (const step of [project, platform, rules]) {
    const root = step(createStore(defaultState()));
    expect(root.querySelectorAll('.help').length).toBe(root.querySelectorAll('.q').length);
  }
  const store = createStore(defaultState()); const root = live(project, store);
  const btn = () => byLabel(root(), 'About: Who uses it?');
  const help = () => root().querySelector(`#${btn().getAttribute('aria-controls')}`);
  expect(help().hidden).toBe(true);
  btn().click();
  expect(btn().getAttribute('aria-expanded')).toBe('true');
  radio(byLabel(root(), 'Who uses it?'), 'Just me').click();
  expect(help().hidden).toBe(false);
  btn().click();
  expect(help().hidden).toBe(true);
});
