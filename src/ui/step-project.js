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
    text('description', 'Describe it in one sentence', p.kind === 'existing'
      ? 'Optional. Say what the project is for, so Claude can spot where the code differs from it. Left blank, Claude reads it from the code.'
      : 'The one answer that really matters: Claude bases the stack and the rules on it. Say what it is and who it is for. Left blank, Claude asks you before anything else.', {
      placeholder: 'A shared shopping list for my family that works on our phones',
    }),
    groupCard(
      single('audience', 'Who uses it?', OPTIONS.audience, 'Sets how much polish and safety Claude plans for. A tool only you use can cut corners that an app for strangers cannot.'),
      text('keyJobs', 'What must a user be able to do on day one?', 'Two or three things, one per line, such as "add an item" and "tick it off". They tell Claude what the first version must cover.', { multiline: true })),
  );
}
