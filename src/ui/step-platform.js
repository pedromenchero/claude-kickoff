import { h } from './dom.js';
import { stepHeader, binders, chipGroup, groupCard } from './fields.js';
import { OPTIONS, osFor } from '../catalog.js';
import { toggleMulti } from '../state.js';
import { terminalOnly } from '../prompt.js';

// Systems the app types no longer call for leave the answers too.
function dropUnoffered(s) {
  const offered = osFor(s.platform.appTypes).map(o => o.value);
  return { ...s, platform: { ...s.platform, os: s.platform.os.filter(v => offered.includes(v)) } };
}

export function render(store, pos) {
  const { single, text } = binders(store, 'platform');
  const multi = (key, label, hint, options = OPTIONS[key], icons) => chipGroup({
    label, hint, options, icons, multi: true, selected: store.get().platform[key],
    onPick: v => store.update(s => dropUnoffered(toggleMulti(s, 'platform', key, v)), { rerender: true }),
  });
  const systems = osFor(store.get().platform.appTypes);
  const existing = store.get().project.kind === 'existing';
  return h('section', { class: 'step' },
    ...stepHeader(pos, 'Where does it run?', existing
      ? 'All optional. Anything you leave blank stays out of the prompt, and Claude goes by the code.'
      : 'No tech needed. Claude turns these into a stack proposal you approve.'),
    groupCard(
      multi('appTypes', 'What kind of app?', 'Pick as many as you like. CLI: commands and printed output. Terminal UI: a full-screen app inside the terminal.', undefined, { web: 'web', desktop: 'desktop', cli: 'cli', tui: 'tui', mobile: 'mobile' }),
      systems.length > 0 && multi('os', 'Which systems should it run on?', undefined, systems)),
    groupCard(
      // A terminal app runs where it is started, so who can reach it does not apply.
      !terminalOnly(store.get()) && single('reach', 'Who can reach it?', OPTIONS.reach, undefined, { local: 'local', lan: 'lan', internet: 'internet' }),
      single('accounts', 'Does it have user accounts?', OPTIONS.accounts),
      single('scale', 'How many people will use it?', OPTIONS.scale)),
    groupCard(
      single('offline', 'Does it need to work offline?', OPTIONS.offline),
      multi('data', 'What data does it keep?'),
      text('integrations', 'Anything it must connect to?', { placeholder: 'e.g. my Google Calendar', multiline: true })),
    text('preferences', 'Preferred languages or tools', { hint: existing ? 'Optional. Leave blank to keep the stack already in the code.' : 'Optional. Leave blank and Claude suggests what fits best.' }),
  );
}
