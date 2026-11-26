// @vitest-environment jsdom
import { render as start } from '../../src/ui/step-start.js';
import { createStore } from '../../src/store.js';
import { defaultState } from '../../src/state.js';
import { STEPS } from '../../src/ui/wizard.js';
import { OPTIONS } from '../../src/catalog.js';

const group = (root, label) => root.querySelector(`[role=group][aria-label="${label}"]`);
const chip = (g, text) => [...g.querySelectorAll('button')].find(b => (b.querySelector('.t') ?? b).textContent === text);
const PARTS_Q = 'Which parts should we set up?';

test('the start step never asks whether the folder is new or already has code', () => {
  const root = start(createStore(defaultState()));
  expect(root.querySelector('.tile')).toBeNull();
  expect(root.textContent).toContain('works in an empty folder and in a project that already has code');
});

test('every part is set up unless it is left out', () => {
  const store = createStore(defaultState());
  const g = group(start(store), PARTS_Q);
  expect([...g.querySelectorAll('button')].map(b => [b.textContent, b.getAttribute('aria-pressed')]))
    .toEqual([['Project', 'true'], ['Where it runs', 'true'], ['Look and rules', 'true'], ['Models', 'true']]);
  chip(g, 'Models').click();
  expect(store.get().project.parts).toEqual(['project', 'platform', 'ui']);
});

test('every greyable step belongs to a chip, and a chip with one step has its name', () => {
  for (const o of OPTIONS.parts) {
    const titles = STEPS.filter(st => st.part === o.value).map(st => st.title);
    // Look and rules covers two steps: Look and feel, and Working rules.
    expect(titles).toEqual(o.value === 'ui' ? ['Look and feel', 'Working rules'] : [o.label]);
  }
});

test('the start step asks app or game, and a game changes the later questions', async () => {
  const store = createStore(defaultState());
  chip(group(start(store), 'What are we building?'), 'Game').click();
  expect(store.get().project.type).toBe('game');
  const { render: platform } = await import('../../src/ui/step-platform.js');
  const { render: look } = await import('../../src/ui/step-look.js');
  const { render: rules } = await import('../../src/ui/step-rules.js');
  const text = platform(store).textContent + look(store).textContent + rules(store).textContent;
  for (const q of ['2D or 3D?', 'How is it played?', 'What art style?', 'Prototype first', 'Does it have user accounts?', 'Does it need to work offline?', 'What data does it keep?']) expect(text).toContain(q);
  for (const q of ['Terminal UI', 'Light or dark?', 'UI kit page', 'Who can reach it?', 'How many people will use it?']) expect(text).not.toContain(q);
});

