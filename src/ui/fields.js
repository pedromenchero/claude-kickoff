import { h } from './dom.js';

let uid = 0;

// A card with a group of toggle chips. `selected` is a value (single) or an array (multi).
export function chipGroup({ label, hint, options, selected, multi = false, onPick }) {
  const isOn = v => (multi ? selected.includes(v) : selected === v);
  return h('div', { class: 'card' },
    h('p', { class: 'q' }, label),
    hint && h('p', { class: 'hint' }, hint),
    h('div', { class: 'chips', role: 'group', 'aria-label': label },
      ...options.map(o => h('button', {
        type: 'button', class: 'chip', 'aria-pressed': String(isOn(o.value)), onClick: () => onPick(o.value),
      }, o.label))));
}

// Questions that belong together, in one card split by hairlines. Falsy entries are skipped.
export function groupCard(...cards) {
  const blocks = cards.filter(Boolean);
  for (const c of blocks) c.classList.replace('card', 'qblock');
  return h('div', { class: 'card' }, ...blocks);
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
    h('label', { class: 'q', for: id }, label),
    hint && h('p', { class: 'hint' }, hint),
    control);
}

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
  const single = (key, label, options, hint) => chipGroup({
    label, hint, options, selected: store.get()[section][key],
    onPick: v => store.update(s => setValue(s, section, key, s[section][key] === v ? null : v), { rerender: true }),
  });
  const text = (key, label, extra = {}) => textField({
    label, field: key, value: store.get()[section][key], ...extra,
    onInput: v => store.update(s => setValue(s, section, key, v)),
  });
  return { single, text };
}

function setValue(s, section, key, value) {
  return { ...s, [section]: { ...s[section], [key]: value } };
}
