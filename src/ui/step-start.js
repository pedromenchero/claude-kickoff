import { h } from './dom.js';
import { stepHeader, chipGroup } from './fields.js';
import { OPTIONS } from '../catalog.js';
import { toggleMulti, setAnswer } from '../state.js';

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
    p.kind === 'existing' && chipGroup({
      label: 'What should Claude set up?',
      hint: 'Only what you pick goes into the prompt. Steps for the rest are greyed out, and the project stays as it is.',
      options: OPTIONS.parts, multi: true, selected: p.parts,
      onPick: v => store.update(s => toggleMulti(s, 'project', 'parts', v), { rerender: true }),
    }),
  );
}
