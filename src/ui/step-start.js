import { h } from './dom.js';
import { stepHeader, binders, chipGroup } from './fields.js';
import { OPTIONS } from '../catalog.js';
import { toggleMulti } from '../state.js';

export function render(store, pos) {
  const { single } = binders(store, 'project');
  const p = store.get().project;
  return h('section', { class: 'step' },
    ...stepHeader(pos, 'Where are we starting?', 'Start fresh, or add the setup to code you already have.'),
    single('kind', 'Is this a new project or one that already has code?', OPTIONS.kind),
    p.kind === 'existing' && chipGroup({
      label: 'What should Claude set up?',
      hint: 'Only what you pick goes into the prompt. Steps for the rest are greyed out, and the project stays as it is.',
      options: OPTIONS.parts, multi: true, selected: p.parts,
      onPick: v => store.update(s => toggleMulti(s, 'project', 'parts', v), { rerender: true }),
    }),
  );
}
