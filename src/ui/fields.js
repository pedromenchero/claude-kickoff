import { h } from './dom.js';
import { icon } from './icons.js';

let uid = 0;

// Questions whose help is open, so it stays open when an answer re-renders the step.
const openHelp = new Set();

// A question label with an optional (?) button that shows or hides its help text.
// `forId` makes the label a <label> for that control.
export function question(label, help, forId) {
  const q = forId ? h('label', { class: 'q', for: forId }, label) : h('p', { class: 'q' }, label);
  if (!help) return [q];
  const id = `h${++uid}`;
  const block = h('p', { class: 'hint', id, hidden: !openHelp.has(label) }, help);
  const btn = h('button', {
    type: 'button', class: 'help', 'aria-label': `About: ${label}`, 'aria-expanded': String(!block.hidden), 'aria-controls': id,
    onClick: () => {
      block.hidden = !block.hidden;
      btn.setAttribute('aria-expanded', String(!block.hidden));
      openHelp[block.hidden ? 'delete' : 'add'](label);
    },
  }, '?');
  return [h('div', { class: 'q-head' }, q, btn), block];
}

// A card with a group of toggle buttons. `selected` is a value (single) or an array (multi).
// `icons` maps option values to icon names shown before the label.
export function chipGroup({ label, hint, options, selected, multi = false, onPick, icons = {} }) {
  const isOn = v => (multi ? selected.includes(v) : selected === v);
  return h('div', { class: 'card' },
    ...question(label, hint),
    h('div', { class: `chips${multi ? ' multi' : ''}`, role: 'group', 'aria-label': label },
      ...options.map(o => h('button', {
        type: 'button', class: `chip${icons[o.value] ? ' with-icon' : ''}`, 'aria-pressed': String(isOn(o.value)), onClick: () => onPick(o.value),
      }, icons[o.value] && icon(icons[o.value]), o.label))));
}

// The title above a card or a group of questions.
export const sectionLabel = title => h('h2', { class: 'section-label' }, title);

// Questions that belong together, in one card split by hairlines. Falsy entries are skipped.
export function groupCard(...cards) {
  const blocks = cards.filter(Boolean);
  for (const c of blocks) c.classList.replace('card', 'qblock');
  return h('div', { class: 'card' }, ...blocks);
}

// Radios built from buttons: one in the tab order (the picked one, else the first), and arrow
// keys move the choice like native radios. After a re-render, focus follows the new choice.
export function radioGroup({ label, className, options, selected, onPick, content = o => o.label }) {
  const values = options.map(o => o.value);
  const tabbable = values.includes(selected) ? selected : values[0];
  const group = h('div', { class: className, role: 'radiogroup', 'aria-label': label },
    ...options.map(o => h('button', {
      type: 'button', role: 'radio', 'aria-checked': String(selected === o.value),
      tabindex: o.value === tabbable ? 0 : -1, onClick: () => onPick(o.value),
    }, ...[content(o)].flat())));
  group.addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const from = Math.max(0, values.indexOf(selected));
    onPick(values[(from + step + values.length) % values.length], { moved: true });
    document.querySelector(`[role=radiogroup][aria-label="${label.replace(/["\\]/g, "\\$&")}"] [aria-checked=true]`)?.focus();
  });
  return group;
}

// A card with an ordered single choice, shown as a row of big buttons.
export function segmented({ label, hint, options, selected, onPick, icons = {} }) {
  return h('div', { class: 'card' },
    ...question(label, hint),
    radioGroup({ label, className: 'seg', options, selected, onPick,
      content: o => [icons[o.value] && icon(icons[o.value]), o.label].filter(Boolean) }));
}

// A card with a labelled text input or textarea. Typing never re-renders.
export function textField({ label, hint, value, placeholder, multiline = false, field, onInput }) {
  const id = `f${++uid}`;
  const control = h(multiline ? 'textarea' : 'input', {
    id, class: multiline ? '' : 'text', placeholder, 'data-field': field, rows: multiline ? 3 : undefined,
    onInput: e => onInput(e.target.value),
  });
  control.value = value ?? '';
  return h('div', { class: 'card' },
    ...question(label, hint, id),
    control);
}

// Ends the lead of each step that has answers a second click clears.
export const CLEAR_TIP = ' Click a picked answer again to clear it.';

// `pos` is { n, total } from the wizard; without it (a step rendered on its own) there is no eyebrow.
export function stepHeader(pos, title, lead) {
  return [
    pos && h('div', { class: 'eyebrow' }, `Step ${pos.n} of ${pos.total}`),
    h('h1', { tabindex: -1 }, title),
    h('p', { class: 'lead' }, lead),
  ];
}

// Helpers that bind chip groups and text fields to a store section.
export function binders(store, section) {
  // Clicking the picked option again clears it (every answer is optional); arrow keys only move.
  const pick = key => (v, how) => store.update(s => setValue(s, section, key, s[section][key] === v && !how?.moved ? null : v), { rerender: true });
  const single = (key, label, options, hint, icons) => segmented({ label, hint, options, icons, selected: store.get()[section][key], onPick: pick(key) });
  const text = (key, label, hint, extra = {}) => textField({
    label, hint, field: key, value: store.get()[section][key], ...extra,
    onInput: v => store.update(s => setValue(s, section, key, v)),
  });
  return { single, text, pick };
}

function setValue(s, section, key, value) {
  return { ...s, [section]: { ...s[section], [key]: value } };
}
