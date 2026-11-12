import { h } from './dom.js';
import { stepHeader, binders, groupCard } from './fields.js';
import { OPTIONS } from '../catalog.js';

export function render(store, pos) {
  const { single, text } = binders(store, 'project');
  const p = store.get().project;
  return h('section', { class: 'step' },
    ...stepHeader(pos, 'What are we making?', p.kind === 'existing'
      ? 'Plain words. Claude uses this to compare the code with what you want and shape the rules.'
      : 'Plain words. Claude uses this to suggest a stack and shape the rules.'),
    text('description', 'Describe it in one sentence', {
      hint: p.kind === 'existing'
        ? 'Optional. Leave blank and Claude reads it from the code.'
        : 'The only answer that really matters. Everything else is optional.',
      placeholder: 'A shared shopping list for my family that works on our phones',
    }),
    groupCard(
      single('audience', 'Who uses it?', OPTIONS.audience),
      text('keyJobs', 'What must a user be able to do on day one?', { hint: 'Two or three key jobs, one per line.', multiline: true })),
  );
}
