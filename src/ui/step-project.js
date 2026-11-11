import { h } from './dom.js';
import { stepHeader, binders, chipGroup } from './fields.js';
import { OPTIONS } from '../catalog.js';
import { toggleMulti } from '../state.js';

export function render(store) {
  const { single, text } = binders(store, 'project');
  const p = store.get().project;
  return h('section', { class: 'step' },
    ...stepHeader(1, 'What are we making?', p.kind === 'existing'
      ? 'Plain words. Claude uses this to compare the code with what you want and shape the rules.'
      : 'Plain words. Claude uses this to suggest a stack and shape the rules.'),
    single('kind', 'Is this a new project or one that already has code?', OPTIONS.kind),
    p.kind === 'existing' && chipGroup({
      label: 'What should Claude set up?', hint: 'Only what you pick goes into the prompt. The rest of the project stays as it is.',
      options: OPTIONS.parts, multi: true, selected: p.parts,
      onPick: v => store.update(s => toggleMulti(s, 'project', 'parts', v), { rerender: true }),
    }),
    text('description', 'Describe it in one sentence', {
      hint: p.kind === 'existing'
        ? 'Optional. Leave blank and Claude reads it from the code.'
        : 'The only answer that really matters. Everything else is optional.',
      placeholder: 'A shared shopping list for my family that works on our phones',
    }),
    single('audience', 'Who uses it?', OPTIONS.audience),
    text('keyJobs', 'What must a user be able to do on day one?', { hint: 'Two or three key jobs, one per line.', multiline: true }),
    single('feel', 'How should it feel?', OPTIONS.feel),
    p.feel === 'other' && text('feelOther', 'Describe the feel', { placeholder: 'e.g. retro terminal, warm and bookish' }),
    single('theme', 'Light or dark?', OPTIONS.theme),
    text('languages', 'Which languages does the interface need?', { placeholder: 'English, Spanish…' }),
    single('accessibility', 'How strict should accessibility be?', OPTIONS.accessibility),
  );
}
