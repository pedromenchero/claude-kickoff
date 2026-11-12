// @vitest-environment jsdom
import { createStore } from '../../src/store.js';
import { mountWizard } from '../../src/ui/wizard.js';
import { defaultState, setAnswer } from '../../src/state.js';

const existingWith = parts => setAnswer(setAnswer(defaultState(), 'project', 'kind', 'existing'), 'project', 'parts', parts);
const mount = state => { const root = document.createElement('div'); const store = createStore(state); mountWizard(root, store); return { root, store }; };
const rail = root => [...root.querySelectorAll('.rail .lbl')].map(l => l.textContent);
// Titles of the greyed-out steps, which are not part of the flow.
const greyed = root => [...root.querySelectorAll('.rail li.skipped')].map(li => li.querySelector('.lbl').textContent);
const eyebrow = root => root.querySelector('.eyebrow').textContent;
const next = root => root.querySelector('[data-nav=next]').click();
const ALL = ['Start', 'Project', 'Where it runs', 'Look and rules', 'Models', 'Your prompt', 'Recommendations'];

test('new projects: every step, none greyed, starting with Start', () => {
  const { root } = mount(defaultState());
  expect(rail(root)).toEqual(ALL);
  expect(greyed(root)).toEqual([]);
  expect(eyebrow(root)).toBe('Step 1 of 7');
});

test('existing projects still see every step; those for parts not picked are greyed and not clickable', () => {
  const { root } = mount(existingWith(['project', 'platform']));
  expect(rail(root)).toEqual(ALL);
  expect(greyed(root)).toEqual(['Look and rules', 'Models']);
  for (const li of root.querySelectorAll('.rail li.skipped')) expect(li.querySelector('button').disabled).toBe(true);
  expect(greyed(mount(existingWith(['models'])).root)).toEqual(['Project', 'Where it runs', 'Look and rules']);
  expect(greyed(mount(existingWith(['ui', 'models'])).root)).toEqual(['Project', 'Where it runs']);
});

test('Next and Back skip the greyed steps', () => {
  const { root } = mount(existingWith(['project', 'platform']));
  next(root); next(root); next(root);
  expect(root.querySelector('h1').textContent).toBe('Your kickoff prompt');
  expect(eyebrow(root)).toBe('Step 6 of 7');
  root.querySelector('[data-nav=back]').click();
  expect(root.querySelector('h1').textContent).toBe('Where does it run?');
});

test('dropping a part on the start step greys its step at once', () => {
  const { root } = mount(setAnswer(defaultState(), 'project', 'kind', 'existing'));
  expect(greyed(root)).toEqual([]);
  [...root.querySelectorAll('.chip')].find(b => b.textContent === 'Models').click();
  expect(greyed(root)).toEqual(['Models']);
});

test('without Project, Next on Start goes straight to Look and rules', () => {
  const { root } = mount(existingWith(['ui', 'models']));
  next(root);
  expect(root.querySelector('h1').textContent).toBe('How should it look and behave?');
  expect(eyebrow(root)).toBe('Step 4 of 7');
});

test('the prompt step keeps its actions and leads on to Recommendations, the last step', () => {
  const { root } = mount(existingWith(['project']));
  next(root); next(root);
  expect(root.querySelector('h1').textContent).toBe('Your kickoff prompt');
  expect([...root.querySelectorAll('.bar button')].map(b => b.textContent)).toEqual(['Back', 'Next', 'Copy prompt', 'Download .md']);
  next(root);
  expect(root.querySelector('h1').textContent).toBe('Save tokens (optional)');
  expect(eyebrow(root)).toBe('Step 7 of 7');
  expect(root.querySelector('[data-nav=next]')).toBeNull();
  expect(root.querySelector('.app').classList.contains('with-preview')).toBe(false);
});
