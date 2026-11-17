import { h } from './dom.js';
import { stepHeader, binders, chipGroup, groupCard, CLEAR_TIP } from './fields.js';
import { OPTIONS, osFor, screensFor, appTypesFor } from '../catalog.js';
import { toggleMulti } from '../state.js';
import { terminalOnly, offeredAppTypes } from '../prompt.js';

// Systems and screen sizes the app types no longer call for leave the answers too.
function dropUnoffered(s) {
  const keep = (key, offered) => s.platform[key].filter(v => offered.some(o => o.value === v));
  return { ...s, platform: { ...s.platform, os: keep('os', osFor(s.platform.appTypes)), screens: keep('screens', screensFor(s.platform.appTypes)) } };
}

export function render(store, pos) {
  const { single, text } = binders(store, 'platform');
  const multi = (key, label, hint, options = OPTIONS[key], icons) => chipGroup({
    label, hint, options, icons, multi: true, selected: store.get().platform[key],
    onPick: v => store.update(s => dropUnoffered(toggleMulti(s, 'platform', key, v)), { rerender: true }),
  });
  const game = store.get().project.type === 'game';
  const systems = osFor(offeredAppTypes(store.get()));
  const screens = screensFor(offeredAppTypes(store.get()));
  const existing = store.get().project.kind === 'existing';
  return h('section', { class: 'step' },
    ...stepHeader(pos, 'Where does it run?', (existing
      ? 'All optional. Anything you leave blank stays out of the prompt, and Claude goes by the code.'
      : 'No tech needed. Claude turns these into a stack proposal you approve.') + CLEAR_TIP),
    groupCard(
      game
        ? multi('appTypes', 'How does the game ship?', 'Pick every form it ships in. Web: plays in a browser. Mobile: an app on a phone or tablet. Desktop: a game you install on a computer.', appTypesFor('game'), { web: 'web', desktop: 'desktop', mobile: 'mobile' })
        : multi('appTypes', 'What kind of app?', 'Pick every form it ships in. Web: opens in a browser. Mobile: an app on a phone or tablet. Desktop: a windowed app you install. Terminal UI: a full-screen app inside the terminal. CLI: commands you type, with printed output.', undefined, { web: 'web', desktop: 'desktop', cli: 'cli', tui: 'tui', mobile: 'mobile' }),
      systems.length > 0 && multi('os', 'Which systems should it run on?', 'Pick every system it must run on, so Claude chooses tools that work on all of them. Leave blank if any will do.', systems),
      screens.length > 0 && multi('screens', 'Which screen sizes is it designed for?', 'Pick each size the layout must fit, whatever system it runs on. Every screen is then designed and reviewed at each one, and no other size is supported.', screens)),
    game && groupCard(
      single('dimension', '2D or 3D?', OPTIONS.dimension, '2D: flat, seen from the side or from above. 3D: a world with depth and a camera. It decides which engines fit and how much art the game needs.'),
      multi('input', 'How is it played?', 'Pick every input the game must support. Claude adds a rule that every action works with each one, and a reviewer checks it.'),
      single('players', 'How many players?', OPTIONS.players, 'Single player: one person. Local multiplayer: several people on one device. Online multiplayer: over the internet, which needs a server and is much more work.')),
    !game && groupCard(
      // A terminal app runs where it is started, so who can reach it does not apply.
      !terminalOnly(store.get()) && single('reach', 'Who can reach it?', OPTIONS.reach, 'Only this computer: it runs and is used on one machine. My local network: devices on the same home or office network. Public internet: anyone with the address, which calls for hosting and more security.', { local: 'local', lan: 'lan', internet: 'internet' }),
      single('accounts', 'Does it have user accounts?', OPTIONS.accounts, 'None: no sign-in. Just me: one login that keeps others out. Many users: people sign up and each sees their own data.'),
      single('scale', 'How many people will use it?', OPTIONS.scale, 'A rough guess is fine. It keeps Claude from building for a crowd you do not have, or too small for the one you do.')),
    !game && groupCard(
      single('offline', 'Does it need to work offline?', OPTIONS.offline, 'No: it always needs a connection. Sometimes: it gets through short drops. Must: every feature works with no connection, so the data lives on the device.'),
      multi('data', 'What data does it keep?', 'Personal data: names, emails or anything else about a person. Claude adds a rule to collect only what is needed and keep it out of logs. Payments: taking money. Card details go through a payment provider and are never stored. None: it keeps nothing about its users.'),
      text('integrations', 'Anything it must connect to?', 'Other services, devices or files it must talk to, one per line: a calendar, a payment provider, a database you already have.', { placeholder: 'e.g. my Google Calendar', multiline: true })),
    game && text('integrations', 'Anything it must connect to?', 'Stores, services or devices it must work with, one per line: a store to publish on, leaderboards, cloud saves.', { placeholder: 'e.g. itch.io', multiline: true }),
    text('preferences', 'Preferred languages or tools', existing
      ? 'Optional. Name anything you want to move toward or avoid. Left blank, the stack already in the code stays.'
      : game
        ? 'Optional. Name an engine, language or tool you want, or one to avoid, such as "Godot" or "plain JavaScript, no engine". Left blank, Claude suggests what fits best.'
        : 'Optional. Name a language, framework or tool you want, or one to avoid, such as "Python, no Docker". Left blank, Claude suggests what fits best.'),
  );
}
