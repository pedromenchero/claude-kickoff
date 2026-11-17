import { h } from './dom.js';
import { stepHeader, chipGroup } from './fields.js';
import { OPTIONS } from '../catalog.js';
import { toggleMulti, setAnswer, defaultState, hasAnswers } from '../state.js';

// What each starting point leads to, in one line.
const KIND_WHAT = {
  new: 'Claude proposes a stack, then sets up the rules, agents and settings.',
  existing: 'Claude reads your code first and adds only the parts you pick.',
};

export function render(store, pos) {
  const p = store.get().project;
  return h('section', { class: 'step' },
    ...stepHeader(pos, 'Where are we starting?', 'Start fresh, or add the setup to code you already have.'),
    h('div', { class: 'tiles', role: 'group', 'aria-label': 'Is this a new project or one that already has code?' },
      ...OPTIONS.kind.map(o => h('button', {
        type: 'button', class: 'tile', 'aria-pressed': String(p.kind === o.value),
        onClick: () => store.update(s => setAnswer(s, 'project', 'kind', o.value), { rerender: true }),
      }, h('span', { class: 't' }, o.label), h('span', { class: 'd' }, KIND_WHAT[o.value])))),
    chipGroup({
      label: 'What are you building?',
      hint: 'App: a tool people use to get something done. Game: something people play. A game gets its own questions (2D or 3D, input, players, art style) and its own rules: a playable prototype before polish, tuning values in one file, and a design document built around the core loop.',
      options: OPTIONS.type, selected: p.type,
      onPick: v => store.update(s => setAnswer(s, 'project', 'type', v), { rerender: true }),
    }),
    p.kind === 'existing' && chipGroup({
      label: 'What should Claude set up?',
      hint: 'Project: the test-first workflow and a glossary. Where it runs: what the app targets. Look and rules: the design rules in DESIGN.md. Models: the agents and the model each one uses. Anything you leave out stays out of the prompt, its step is greyed out, and Claude leaves that side of the project as it is.',
      options: OPTIONS.parts, multi: true, selected: p.parts,
      onPick: v => store.update(s => toggleMulti(s, 'project', 'parts', v), { rerender: true }),
    }),
    hasAnswers(store.get()) && h('button', {
      type: 'button', class: 'btn', 'data-action': 'reset',
      onClick: () => { if (confirm('Clear every answer and start again?')) store.update(() => defaultState(), { rerender: true }); },
    }, 'Start over'),
  );
}
