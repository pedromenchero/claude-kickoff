// @vitest-environment jsdom
import { createStore } from '../../src/store.js';
import { mountWizard } from '../../src/ui/wizard.js';
import { render as rules } from '../../src/ui/step-rules.js';
import { render as models } from '../../src/ui/step-models.js';
import { defaultState, setAnswer } from '../../src/state.js';

const existingWith = parts => setAnswer(setAnswer(defaultState(), 'project', 'kind', 'existing'), 'project', 'parts', parts);
const NOTE = 'Not part of this setup';

test('steps for parts left out are marked in the rail', () => {
  const root = document.createElement('div');
  mountWizard(root, createStore(existingWith(['workflow'])));
  const labels = [...root.querySelectorAll('.rail li')].map(li => [li.textContent, li.classList.contains('skipped')]);
  expect(labels[2][1]).toBe(true);
  expect(labels[2][0]).toContain('not included');
  expect(labels[3][1]).toBe(true);
  expect(labels[1][1]).toBe(false);
});

test('a left-out step explains itself; an included one does not', () => {
  expect(rules(createStore(existingWith(['models']))).textContent).toContain(NOTE);
  expect(models(createStore(existingWith(['models']))).textContent).not.toContain(NOTE);
  expect(models(createStore(existingWith(['ui']))).textContent).toContain(NOTE);
});

test('new projects never mark steps as left out', () => {
  const s = setAnswer(setAnswer(defaultState(), 'project', 'kind', 'new'), 'project', 'parts', []);
  const root = document.createElement('div');
  mountWizard(root, createStore(s));
  expect(root.querySelectorAll('.rail li.skipped').length).toBe(0);
  expect(rules(createStore(s)).textContent).not.toContain(NOTE);
});
