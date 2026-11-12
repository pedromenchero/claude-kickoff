import { h } from './dom.js';
import { stepHeader, binders, chipGroup, groupCard } from './fields.js';
import { OPTIONS } from '../catalog.js';
import { toggleMulti } from '../state.js';

export function render(store, pos) {
  const { single, text } = binders(store, 'platform');
  const multi = (key, label, hint) => chipGroup({
    label, hint, options: OPTIONS[key], multi: true, selected: store.get().platform[key],
    onPick: v => store.update(s => toggleMulti(s, 'platform', key, v), { rerender: true }),
  });
  const existing = store.get().project.kind === 'existing';
  return h('section', { class: 'step' },
    ...stepHeader(pos, 'Where does it run?', existing
      ? 'All optional. Anything you leave blank stays out of the prompt, and Claude goes by the code.'
      : 'No tech needed. Claude turns these into a stack proposal you approve.'),
    groupCard(
      multi('appTypes', 'What kind of app?', 'Pick as many as you like.'),
      multi('os', 'Which systems should it run on?')),
    groupCard(
      single('reach', 'Who can reach it?', OPTIONS.reach),
      single('accounts', 'Does it have user accounts?', OPTIONS.accounts),
      single('scale', 'How many people will use it?', OPTIONS.scale)),
    groupCard(
      single('offline', 'Does it need to work offline?', OPTIONS.offline),
      multi('data', 'What data does it keep?'),
      text('integrations', 'Anything it must connect to?', { placeholder: 'e.g. my Google Calendar', multiline: true })),
    text('preferences', 'Preferred languages or tools', { hint: existing ? 'Optional. Leave blank to keep the stack already in the code.' : 'Optional. Leave blank and Claude suggests what fits best.' }),
  );
}
