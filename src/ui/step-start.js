import { h } from './dom.js';
import { stepHeader, chipGroup } from './fields.js';
import { OPTIONS } from '../catalog.js';
import { toggleMulti, setAnswer } from '../state.js';

export function render(store, pos) {
  const p = store.get().project;
  return h('section', { class: 'step' },
    ...stepHeader(pos, 'Where do we start?', 'The prompt works in an empty folder and in a project that already has code: Claude checks which it is and adapts.'),
    chipGroup({
      label: 'What are we building?',
      hint: 'App: a tool people use to get something done. Game: something people play. A game gets its own questions (2D or 3D, input, players, art style) and its own rules: a playable prototype before polish, tuning values in one file, and a design document built around the core loop.',
      options: OPTIONS.type, selected: p.type,
      onPick: v => store.update(s => setAnswer(s, 'project', 'type', v), { rerender: true }),
    }),
    chipGroup({
      label: 'Which parts should we set up?',
      hint: 'Project: the test-first workflow and a glossary. Where it runs: what the app targets. Look and rules: the look and the working rules, both in DESIGN.md. Models: the agents and the model each one uses. Everything is set up unless you leave it out: then it stays out of the prompt, its steps are greyed out, and Claude leaves that side of the project as it is.',
      options: OPTIONS.parts, multi: true, selected: p.parts,
      onPick: v => store.update(s => toggleMulti(s, 'project', 'parts', v), { rerender: true }),
    }),
  );
}
