import { h } from './dom.js';
import { stepHeader, segmented } from './fields.js';
import { WORK_KINDS, OPTIONS } from '../catalog.js';
import { MODELS, getModel } from '../models.js';
import { setModel, setFallback, applyPreset, setVoice } from '../state.js';

const PRESET_LABELS = [['cheaper', 'Cheaper'], ['balanced', 'Balanced'], ['quality', 'Quality']];

function modelSelect({ label, value, options, fallback, onChange }) {
  const sel = h('select', {
    class: `pill ${value || 'none'}${fallback ? ' fb' : ''}`, 'aria-label': label,
    onChange: e => onChange(e.target.value || null),
  }, ...options.map(o => h('option', { value: o.value }, o.label)));
  sel.value = value ?? '';
  return sel;
}

export function render(store, pos) {
  const state = store.get();
  const redraw = fn => store.update(fn, { rerender: true });

  const presets = h('div', { class: 'preset-bar' },
    h('div', {},
      h('p', { class: 'q' }, 'Preset'),
      h('p', { class: 'hint' }, 'Sets every row below. Change any row after.')),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Presets' },
      ...PRESET_LABELS.map(([id, label]) => h('button', {
        type: 'button', 'aria-pressed': String(state.preset === id), onClick: () => redraw(s => applyPreset(s, id)),
      }, label))));

  const rows = [];
  let group = null;
  for (const k of WORK_KINDS) {
    if (k.group !== group) {
      group = k.group;
      rows.push(h('tr', { class: 'grp' }, h('td', { colspan: 3 }, group)));
    }
    const m = state.models[k.id];
    const rank = getModel(m.primary).rank;
    rows.push(h('tr', {},
      h('td', { class: 'work' }, k.label, h('small', {}, k.covers)),
      h('td', {}, modelSelect({
        label: `${k.label} model`, value: m.primary,
        options: MODELS.map(x => ({ value: x.id, label: x.label })),
        onChange: v => redraw(s => setModel(s, k.id, v)),
      })),
      h('td', { class: 'fb-cell' }, h('span', { class: 'fb-label', 'aria-hidden': 'true' }, 'Fallback'), modelSelect({
        label: `${k.label} fallback`, value: m.fallback, fallback: true,
        options: [...MODELS.filter(x => x.rank > rank).map(x => ({ value: x.id, label: x.label })), { value: '', label: 'None' }],
        onChange: v => redraw(s => setFallback(s, k.id, v)),
      }))));
  }

  return h('section', { class: 'step' },
    ...stepHeader(pos, 'Who does what?', 'Strong models for hard thinking, cheap ones for chores. If a model runs out, work drops to the dashed fallback and keeps going.'),
    segmented({
      label: 'How agents talk',
      hint: 'Caveman cuts filler from agent replies to save tokens; code, commits and docs stay in plain prose. Ultra cuts harder. Wenyan replies in Classical Chinese.',
      options: OPTIONS.voice, selected: state.voice,
      onPick: v => redraw(s => setVoice(s, v)),
    }),
    h('div', { class: 'card' },
      presets,
      h('table', { class: 'models-table' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Kind of work'), h('th', {}, 'Model'), h('th', {}, 'Fallback'))),
        h('tbody', {}, ...rows))));
}
