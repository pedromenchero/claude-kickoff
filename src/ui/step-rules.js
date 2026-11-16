import { h } from './dom.js';
import { stepHeader, binders, groupCard, radioGroup } from './fields.js';
import { OPTIONS } from '../catalog.js';
import { terminalOnly, applicableRules } from '../prompt.js';
import { setBuiltinRule, addCustomRule, updateCustomRule, removeCustomRule, moveCustomRule } from '../state.js';

const toggle = (label, on, onClick) =>
  h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': label, onClick });

const grow = el => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; };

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

  const customRow = (r, i) => {
    const area = h('textarea', {
      'aria-label': `Rule ${i + 1}`, rows: 2, placeholder: 'Describe a rule every feature must follow…',
      onInput: e => { grow(e.target); store.update(s => updateCustomRule(s, r.id, { text: e.target.value })); },
    });
    area.value = r.text;
    queueMicrotask(() => area.isConnected && grow(area));
    return h('div', { class: 'rule', 'data-rule-id': r.id },
      h('div', { class: 'body' }, area),
      toggle(`Rule ${i + 1} on`, r.enabled, () => redraw(s => updateCustomRule(s, r.id, { enabled: !r.enabled }))),
      h('div', { class: 'rule-tools' },
        h('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Move rule up', title: 'Move up', disabled: i === 0, onClick: () => redraw(s => moveCustomRule(s, r.id, -1)) }, '↑'),
        h('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Move rule down', title: 'Move down', disabled: i === custom.length - 1, onClick: () => redraw(s => moveCustomRule(s, r.id, 1)) }, '↓'),
        h('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Remove rule', title: 'Remove', onClick: () => redraw(s => removeCustomRule(s, r.id)) }, '✕')));
  };

  const add = () => {
    redraw(s => addCustomRule(s));
    const id = store.get().ui.custom.at(-1).id;
    document.querySelector(`[data-rule-id="${id}"] textarea`)?.focus();
  };

  const { single, text, pick } = binders(store, 'ui');
  const { feel } = store.get().ui;
  const terminal = terminalOnly(store.get());

  return h('section', { class: 'step' },
    ...stepHeader(pos, 'How should it look and behave?', 'First the look, then the rules every feature must follow. Both go into CLAUDE.md; add your own rules at the end.' +
      (terminal ? " A terminal app follows the terminal's own colors, so there is no light or dark choice." : '')),
    groupCard(
      h('div', { class: 'card' },
        h('p', { class: 'q' }, 'How should it feel?'),
        radioGroup({
          label: 'How should it feel?', className: 'feel-tiles', options: OPTIONS.feel, selected: feel, onPick: pick('feel'),
          content: o => [mini(o.value), h('span', { class: 't' }, o.label)],
        })),
      feel === 'other' && text('feelOther', 'Describe the feel', { placeholder: 'e.g. retro terminal, warm and bookish' }),
      !terminal && h('div', { class: 'card' },
        h('p', { class: 'q' }, 'Light or dark?'),
        radioGroup({
          label: 'Light or dark?', className: 'feel-tiles theme-tiles', options: OPTIONS.theme, selected: store.get().ui.theme, onPick: pick('theme'),
          content: o => [themeMini(o.value), h('span', { class: 't' }, o.label)],
        })),
      text('languages', 'Which languages does the interface need?', { placeholder: 'English, Spanish…' }),
      single('accessibility', 'How strict should accessibility be?', OPTIONS.accessibility)),
    h('p', { class: 'section-label' }, 'Rules every feature follows'),
    builtinCard,
    h('p', { class: 'section-label' }, 'Your own rules'),
    h('div', { class: 'card' },
      ...custom.map(customRow),
      h('button', { type: 'button', class: 'add', onClick: add }, '＋ Add a rule')));
}
