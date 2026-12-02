import { h } from './dom.js';
import { stepHeader, binders, chipGroup, groupCard, radioGroup, question, CLEAR_TIP } from './fields.js';
import { OPTIONS, screensFor } from '../catalog.js';
import { toggleMulti } from '../state.js';
import { terminalOnly, offeredAppTypes } from '../prompt.js';

// A tiny wireframe of a screen in each feel: plenty of space, tight rows, or round and colourful.
const MINI = {
  calm: ['mbar w40', 'gap', 'line w70', 'line w55', 'gap', 'mbtn'],
  dense: ['row', 'row', 'row', 'row', 'row', 'row'],
  playful: ['blob b1', 'blob b2', 'blob b3', 'pill-l'],
  other: ['ask'],
};
const mini = feel => h('span', { class: `mini ${feel}`, 'aria-hidden': 'true' },
  ...MINI[feel].map(c => h('span', { class: c }, c === 'ask' ? 'Aa?' : '')));

// A tiny screen in each theme; "Both" shows a light one next to a dark one.
const pane = tone => h('span', { class: `pane ${tone}` }, h('span', { class: 'mbar' }), h('span', { class: 'line' }), h('span', { class: 'line short' }));
const themeMini = theme => h('span', { class: 'mini theme', 'aria-hidden': 'true' },
  ...(theme === 'both' ? [pane('light'), pane('dark')] : [pane(theme)]));

export function render(store, pos) {
  const { single, text, pick } = binders(store, 'ui');
  const { feel } = store.get().ui;
  const terminal = terminalOnly(store.get());
  const game = store.get().project.type === 'game';
  // Only the sizes the app types picked on the Where it runs step can have.
  const screens = screensFor(offeredAppTypes(store.get()));

  return h('section', { class: 'step' },
    ...stepHeader(pos, 'How should it look?', 'The starting point for DESIGN.md and the first ' + (game ? 'prototype' : 'mockup') + '.' + CLEAR_TIP +
      (terminal ? " A terminal app follows the terminal's own colors, so there is no light or dark choice." : '')),
    groupCard(
      game && text('artStyle', 'What art style?', 'A few words are enough: pixel art, low-poly, hand-drawn, flat shapes. It is the starting point for DESIGN.md and the first prototype, and every final asset must match it.', { placeholder: 'e.g. 16-bit pixel art, muted colors' }),
      game && text('references', 'Which games should it feel like?', 'Optional. Name one or two games whose mood or pacing you want. Claude uses them as a reference for feel only and never copies their characters, art, music or levels.', { placeholder: 'e.g. slow and cozy, short runs' }),
      !game && h('div', { class: 'card' },
        ...question('How should it feel?', 'The starting point for DESIGN.md and the first mockup. Calm: plenty of space, few things per screen. Dense: more on screen, for tools used all day. Playful: round shapes and color.'),
        radioGroup({
          label: 'How should it feel?', className: 'feel-tiles', options: OPTIONS.feel, selected: feel, onPick: pick('feel'),
          content: o => [mini(o.value), h('span', { class: 't' }, o.label)],
        })),
      !game && feel === 'other' && text('feelOther', 'What should it feel like?', 'A few words are enough. Naming an app or site whose look you like helps too.', { placeholder: 'e.g. retro terminal, warm and bookish' }),
      !terminal && !game && h('div', { class: 'card' },
        ...question('Light or dark?', 'Light or Dark: one theme only. Both: a light and a dark theme, and every screen is checked in each.'),
        radioGroup({
          label: 'Light or dark?', className: 'feel-tiles theme-tiles', options: OPTIONS.theme, selected: store.get().ui.theme, onPick: pick('theme'),
          content: o => [themeMini(o.value), h('span', { class: 't' }, o.label)],
        })),
      screens.length > 0 && chipGroup({
        label: 'Which screen sizes is it designed for?', hint: 'Pick each size the layout must fit, whatever system it runs on. Every screen is then designed and reviewed at each one, and no other size is supported.',
        options: screens, multi: true, selected: store.get().ui.screens,
        onPick: v => store.update(s => toggleMulti(s, 'ui', 'screens', v), { rerender: true }),
      }),
      text('languages', 'Which languages does the interface need?', 'The languages the app shows its own text in. With two or more, Claude adds a rule that all text goes through translations and is never typed straight into the code.', { placeholder: 'English, Spanish…' }),
      game
        ? single('accessibility', 'How strict should accessibility be?', OPTIONS.accessibilityGame, 'Basic: sensible defaults, such as readable text and contrast. Strict: controls can be remapped, spoken lines have subtitles and nothing is told by color or sound alone, and a reviewer checks it on every feature.')
        : single('accessibility', 'How strict should accessibility be?', OPTIONS.accessibility, 'Basic: sensible defaults, such as readable contrast and labelled controls. Strict: everything must also work with a screen reader and without a mouse, and a reviewer checks it on every feature.')));
}
