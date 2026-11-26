import { h } from './dom.js';
import { stepHeader, binders, chipGroup, groupCard, sectionLabel, CLEAR_TIP } from './fields.js';
import { OPTIONS, osFor, screensFor, appTypesFor } from '../catalog.js';
import { toggleMulti } from '../state.js';
import { terminalOnly, offeredAppTypes } from '../prompt.js';

// Systems and screen sizes (asked on the look step) the app types no longer call for leave the answers too.
function dropUnoffered(s) {
  const keep = (picked, offered) => picked.filter(v => offered.some(o => o.value === v));
  return { ...s, platform: { ...s.platform, os: keep(s.platform.os, osFor(s.platform.appTypes)) }, ui: { ...s.ui, screens: keep(s.ui.screens, screensFor(s.platform.appTypes)) } };
}

export function render(store, pos) {
  const { single, text } = binders(store, 'platform');
  const multi = (key, label, hint, options = OPTIONS[key], icons) => chipGroup({
    label, hint, options, icons, multi: true, selected: store.get().platform[key],
    onPick: v => store.update(s => dropUnoffered(toggleMulti(s, 'platform', key, v)), { rerender: true }),
  });
  const game = store.get().project.type === 'game';
  const systems = osFor(offeredAppTypes(store.get()));
  const accounts = single('accounts', 'Does it have user accounts?', OPTIONS.accounts, 'None: no sign-in. Just me: one login that keeps others out. Many users: people sign up and each sees their own data.');
  return h('section', { class: 'step' },
    ...stepHeader(pos, 'Where does it run?', 'No tech needed. Claude turns these into a stack proposal you approve, or checks them against the code already there.' + CLEAR_TIP),
    sectionLabel(game ? 'Game and devices' : 'App and devices'),
    groupCard(
      game
        ? multi('appTypes', 'How does the game ship?', 'Pick every form it ships in. Web: plays in a browser. Mobile: an app on a phone or tablet. Desktop: a game you install on a computer.', appTypesFor('game'), { web: 'web', desktop: 'desktop', mobile: 'mobile' })
        : multi('appTypes', 'What kind of app?', 'Pick every form it ships in. Web: opens in a browser. Mobile: an app on a phone or tablet. Desktop: a windowed app you install. Terminal UI: a full-screen app inside the terminal. CLI: commands you type, with printed output.', undefined, { web: 'web', desktop: 'desktop', cli: 'cli', tui: 'tui', mobile: 'mobile' }),
      systems.length > 0 && multi('os', 'Which systems should it run on?', 'Pick every system it must run on, so Claude chooses tools that work on all of them. Leave blank if any will do.', systems),
      // A game ships where its stores are, and a terminal app runs where it is started, so reach does not apply.
      !game && !terminalOnly(store.get()) && single('reach', 'Who can reach it?', OPTIONS.reach, 'Only this computer: it runs and is used on one machine. My local network: devices on the same home or office network. Public internet: anyone with the address, which calls for hosting and more security.', { local: 'local', lan: 'lan', internet: 'internet' })),
    game && sectionLabel('Gameplay'),
    game && groupCard(
      single('dimension', '2D or 3D?', OPTIONS.dimension, '2D: flat, seen from the side or from above. 3D: a world with depth and a camera. It decides which engines fit and how much art the game needs.'),
      multi('input', 'How is it played?', 'Pick every input the game must support. Claude adds a rule that every action works with each one, and a reviewer checks it.'),
      single('players', 'How many players?', OPTIONS.players, 'Single player: one person. Local multiplayer: several people on one device. Online multiplayer: over the internet, which needs a server and is much more work.')),
    sectionLabel('Accounts and data'),
    groupCard(
      accounts,
      single('offline', 'Does it need to work offline?', OPTIONS.offline, 'No: it always needs a connection. Sometimes: it gets through short drops. Must: every feature works with no connection, so the data lives on the device.'),
      multi('data', 'What data does it keep?', 'Personal data: names, emails or anything else about a person. Claude adds a rule to collect only what is needed and keep it out of logs. Payments: taking money. Card details go through a payment provider and are never stored. None: it keeps nothing about its users.'),
      game
        ? text('integrations', 'Anything it must connect to?', 'Stores, services or devices it must work with, one per line: a store to publish on, leaderboards, cloud saves.', { placeholder: 'e.g. itch.io', multiline: true })
        : text('integrations', 'Anything it must connect to?', 'Other services, devices or files it must talk to, one per line: a calendar, a payment provider, a database you already have.', { placeholder: 'e.g. my Google Calendar', multiline: true })),
    sectionLabel('Tools'),
    text('preferences', 'Which languages or tools should we use?', game
      ? 'Optional. Name an engine, language or tool you want, or one to avoid, such as "Godot" or "plain JavaScript, no engine". Left blank, Claude keeps what the code already uses, or suggests what fits best.'
      : 'Optional. Name a language, framework or tool you want, or one to avoid, such as "Python, no Docker". Left blank, Claude keeps what the code already uses, or suggests what fits best.'),
  );
}
