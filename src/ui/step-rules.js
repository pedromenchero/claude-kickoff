import { h } from './dom.js';
import { stepHeader, binders, groupCard, radioGroup, question, CLEAR_TIP } from './fields.js';
import { OPTIONS } from '../catalog.js';
import { terminalOnly, applicableRules } from '../prompt.js';
import { setBuiltinRule, addCustomRule, updateCustomRule, removeCustomRule, moveCustomRule } from '../state.js';

const toggle = (label, on, onClick) =>
  h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': label, onClick });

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
  const { builtins, custom } = store.get().ui;
  const redraw = fn => store.update(fn, { rerender: true });

  const builtinCard = h('div', { class: 'card' },
    ...applicableRules(store.get()).map(r => h('div', { class: 'rule' },
      h('div', { class: 'body' }, h('div', { class: 't' }, r.title), h('div', { class: 'd' }, r.description)),
      toggle(r.title, builtins[r.id], () => redraw(s => setBuiltinRule(s, r.id, !s.ui.builtins[r.id]))))));

  // Focus follows the moved rule, so pressing again moves it further. At either end that
  // button is disabled, so focus goes to the opposite one.
  const move = (id, dir) => {
    redraw(s => moveCustomRule(s, id, dir));
    const [up, down] = document.querySelectorAll(`[data-rule-id="${id}"] .rule-tools button`);
    const [same, other] = dir < 0 ? [up, down] : [down, up];
    (same?.disabled ? other : same)?.focus();
  };

  const customRow = (r, i) => {
    const area = h('textarea', {
      'aria-label': `Rule ${i + 1}`, rows: 2, placeholder: 'Describe a rule every feature must follow…',
      onInput: e => store.update(s => updateCustomRule(s, r.id, { text: e.target.value })),
    });
    area.value = r.text;
    return h('div', { class: 'rule', 'data-rule-id': r.id },
      h('div', { class: 'body' }, area),
      toggle(`Rule ${i + 1} on`, r.enabled, () => redraw(s => updateCustomRule(s, r.id, { enabled: !r.enabled }))),
      h('div', { class: 'rule-tools' },
        h('button', { type: 'button', class: 'iconbtn', 'aria-label': `Move rule ${i + 1} up`, title: 'Move up', disabled: i === 0, onClick: () => move(r.id, -1) }, '↑'),
        h('button', { type: 'button', class: 'iconbtn', 'aria-label': `Move rule ${i + 1} down`, title: 'Move down', disabled: i === custom.length - 1, onClick: () => move(r.id, 1) }, '↓'),
        h('button', { type: 'button', class: 'iconbtn', 'aria-label': `Remove rule ${i + 1}`, title: 'Remove', onClick: () => redraw(s => removeCustomRule(s, r.id)) }, '✕')));
  };

  const add = () => {
    redraw(s => addCustomRule(s));
    const id = store.get().ui.custom.at(-1).id;
    document.querySelector(`[data-rule-id="${id}"] textarea`)?.focus();
  };

  const { single, text, pick } = binders(store, 'ui');
  const { feel } = store.get().ui;
  const terminal = terminalOnly(store.get());
  const game = store.get().project.type === 'game';

  return h('section', { class: 'step' },
    ...stepHeader(pos, 'How should it look and behave?', 'First the look, then the rules every feature must follow. Both go into DESIGN.md; add your own rules at the end.' + CLEAR_TIP +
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
      !game && feel === 'other' && text('feelOther', 'Describe the feel', 'A few words are enough. Naming an app or site whose look you like helps too.', { placeholder: 'e.g. retro terminal, warm and bookish' }),
      !terminal && !game && h('div', { class: 'card' },
        ...question('Light or dark?', 'Light or Dark: one theme only. Both: a light and a dark theme, and every screen is checked in each.'),
        radioGroup({
          label: 'Light or dark?', className: 'feel-tiles theme-tiles', options: OPTIONS.theme, selected: store.get().ui.theme, onPick: pick('theme'),
          content: o => [themeMini(o.value), h('span', { class: 't' }, o.label)],
        })),
      text('languages', 'Which languages does the interface need?', 'The languages the app shows its own text in. With two or more, Claude adds a rule that all text goes through translations and is never typed straight into the code.', { placeholder: 'English, Spanish…' }),
      single('accessibility', 'How strict should accessibility be?', OPTIONS.accessibility, 'Basic: sensible defaults, such as readable contrast and labelled controls. Strict: everything must also work with a screen reader and without a mouse, and a reviewer checks it on every feature.')),
    h('p', { class: 'section-label' }, 'Rules every feature follows'),
    builtinCard,
    h('p', { class: 'section-label' }, 'Your own rules'),
    h('div', { class: 'card' },
      ...custom.map(customRow),
      h('button', { type: 'button', class: 'add', onClick: add }, '＋ Add a rule')));
}
