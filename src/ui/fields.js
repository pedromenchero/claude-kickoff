import { h } from './dom.js';
import { OPTIONS } from '../catalog.js';
import { includesPart } from '../prompt.js';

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

// Shown on a step whose part an existing project left out. Null when the step is included.
export function skipNotice(state, part) {
  if (includesPart(state, part)) return null;
  const name = OPTIONS.parts.find(o => o.value === part).label;
  return h('p', { class: 'notice', role: 'note' },
    `Not part of this setup. Turn on “${name}” in step 1 to include it; until then nothing here goes into the prompt.`);
}

export function stepHeader(n, title, lead) {
  return [
    h('div', { class: 'eyebrow' }, `Step ${n} of 5`),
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
