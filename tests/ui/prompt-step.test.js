// @vitest-environment jsdom
import { render, actions } from '../../src/ui/step-prompt.js';
import { createStore } from '../../src/store.js';
import { defaultState, setAnswer } from '../../src/state.js';
import { buildPrompt } from '../../src/prompt.js';

const btn = (root, t) => [...root.querySelectorAll('button')].find(b => b.textContent.startsWith(t));
const mount = (store, opts = {}) => { const bar = document.createElement('div'); bar.append(...actions(store, opts));
  document.body.replaceChildren(render(store), bar); return document.body; };

test('shows the built prompt; copy and download live in the actions', () => {
  const s = setAnswer(defaultState(), 'project', 'description', 'Shopping list');
  expect(render(createStore(s)).querySelector('pre').textContent).toBe(buildPrompt(s));
  expect(actions(createStore(s)).map(b => b.textContent)).toEqual(['Copy prompt', 'Download .md', 'Start over']);
  expect(btn(render(createStore(s)), 'Copy')).toBeUndefined();
});

test('copy success', async () => {
  const written = []; const root = mount(createStore(defaultState()), { clipboard: { writeText: async t => written.push(t) } });
  btn(root, 'Copy').click(); await new Promise(r => setTimeout(r, 0));
  expect(written[0]).toBe(buildPrompt(defaultState()));
  expect(btn(root, 'Copied')).toBeTruthy();
});

test.each([[undefined], [{ writeText: () => Promise.reject(new Error('denied')) }]])('copy fallback', async clipboard => {
  const root = mount(createStore(defaultState()), { clipboard });
  btn(root, 'Copy').click(); await new Promise(r => setTimeout(r, 0));
  expect(btn(root, 'Press Ctrl+C')).toBeTruthy();
  expect(String(window.getSelection())).toBe(buildPrompt(defaultState()));
});

test('copy fallback names the Mac shortcut on a Mac', async () => {
  const root = mount(createStore(defaultState()), { clipboard: undefined, isMac: true });
  btn(root, 'Copy').click(); await new Promise(r => setTimeout(r, 0));
  expect(btn(root, 'Press ⌘C')).toBeTruthy();
});

test('lead line names an empty folder for new projects and the project folder for existing ones', () => {
  const lead = s => render(createStore(s)).querySelector('.lead').textContent;
  expect(lead(defaultState())).toContain('new, empty project folder');
  expect(lead(setAnswer(defaultState(), 'project', 'kind', 'existing'))).toBe('Paste this into Claude Code in your project folder.');
});

test('no parts picked: a notice instead of the prompt, and copy/download are disabled', () => {
  let s = setAnswer(defaultState(), 'project', 'kind', 'existing');
  s = setAnswer(s, 'project', 'parts', []);
  const root = render(createStore(s));
  expect(root.querySelector('pre')).toBeNull();
  expect(root.textContent).toContain('Pick at least one part to set up on the Start step');
  expect(actions(createStore(s)).slice(0, 2).every(b => b.disabled)).toBe(true);
});
test('Start over sits with the last step\'s actions: off until something is answered, clears every answer after a confirm', () => {
  const store = createStore(defaultState());
  const reset = () => actions(store).find(b => b.dataset.action === 'reset');
  expect(reset().disabled).toBe(true);
  store.update(s => ({ ...setAnswer(s, 'project', 'kind', 'existing'), step: 'prompt' }));
  window.confirm = () => false; reset().click();
  expect(store.get().project.kind).toBe('existing');
  window.confirm = () => true; reset().click();
  expect(store.get()).toEqual(defaultState());
});

test('a new project with no description gets a notice that links back to the Project step', () => {
  const link = s => render(createStore(s)).querySelector('.notice a')?.getAttribute('href');
  expect(link(defaultState())).toBe('#project');
  expect(link(setAnswer(defaultState(), 'project', 'description', 'Shopping list'))).toBeUndefined();
  expect(link(setAnswer(defaultState(), 'project', 'kind', 'existing'))).toBeUndefined();
});
