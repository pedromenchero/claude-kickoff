// @vitest-environment jsdom
import { createStore } from '../../src/store.js';
import { mountWizard } from '../../src/ui/wizard.js';
import { defaultState } from '../../src/state.js';

const mount = () => { const root = document.createElement('div'); const store = createStore(defaultState()); mountWizard(root, store); return { root, store }; };
const rail = root => [...root.querySelectorAll('.rail .lbl')].map(l => l.textContent);
const eyebrow = root => root.querySelector('.eyebrow').textContent;
const title = root => root.querySelector('h1').textContent;
const next = root => root.querySelector('[data-nav=next]').click();

test('six steps, starting with Project, and every one can be opened', () => {
  const { root } = mount();
  expect(rail(root)).toEqual(['Project', 'Where it runs', 'Look and feel', 'Working rules', 'Models', 'Your prompt']);
  expect(eyebrow(root)).toBe('Step 1 of 6');
  expect(title(root)).toBe('What is the project about?');
  expect([...root.querySelectorAll('.rail button')].every(b => !b.disabled)).toBe(true);
});

test('Next and Back walk the steps in order', () => {
  const { root } = mount();
  const seen = [title(root)];
  for (let i = 0; i < 5; i++) { next(root); seen.push(title(root)); }
  expect(seen).toEqual(['What is the project about?', 'Where does it run?', 'How should it look?', 'How should we work?', 'Who does what?', 'Your kickoff prompt']);
  root.querySelector('[data-nav=back]').click();
  expect(title(root)).toBe('Who does what?');
});

test('the prompt is the last step', () => {
  const { root } = mount();
  [...root.querySelectorAll('.rail button')].at(-1).click();
  expect(eyebrow(root)).toBe('Step 6 of 6');
  expect(root.querySelector('[data-nav=next]')).toBeNull();
  expect([...root.querySelectorAll('.bar button')].map(b => b.textContent)).toEqual(['Back', 'Copy prompt', 'Download .md', 'Start over']);
});
