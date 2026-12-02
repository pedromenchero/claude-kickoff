import { h } from './dom.js';
import { stepHeader, segmented } from './fields.js';
import { WORK_KINDS } from '../catalog.js';
import { MODELS } from '../models.js';
import { setModel, applyPreset } from '../state.js';

const PRESET_LABELS = [['cheaper', 'Cheaper'], ['balanced', 'Balanced'], ['quality', 'Quality']];

function modelSelect({ label, value, onChange }) {
  const sel = h('select', {
    class: `pill ${value}`, 'aria-label': label,
    onChange: e => onChange(e.target.value),
  }, ...MODELS.map(m => h('option', { value: m.id }, m.label)));
  sel.value = value;
  return sel;
}

export function render(store, pos) {
  const state = store.get();
  const redraw = fn => store.update(fn, { rerender: true });

  const presets = h('div', { class: 'preset-bar' },
    h('p', { class: 'q' }, 'Preset'),
    h('p', { class: 'hint' }, 'Sets every row below. Change any row after.'),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Presets' },
      ...PRESET_LABELS.map(([id, label]) => h('button', {
        type: 'button', 'aria-pressed': String(state.preset === id), onClick: () => redraw(s => applyPreset(s, id)),
      }, label))));

  const rows = [];
  let group = null;
  for (const k of WORK_KINDS) {
    if (k.optional && state.designApprover !== 'agent') continue;
    // The UI reviewer is a working rule, off by default: no rule, no agent, no row.
    if (k.id === 'uiReview' && !state.ui.builtins.uiReview) continue;
    if (k.group !== group) {
      group = k.group;
      rows.push(h('tr', { class: 'grp' }, h('td', { colspan: 2 }, group)));
    }
    rows.push(h('tr', {},
      h('td', { class: 'work' }, k.label, h('small', {}, k.covers)),
      h('td', {}, modelSelect({
        label: `${k.label} model`, value: state.models[k.id],
        onChange: v => redraw(s => setModel(s, k.id, v)),
      }))));
  }

  return h('section', { class: 'step' },
    ...stepHeader(pos, 'Who does what?', 'Strong models for hard thinking, cheap ones for chores.'),
    segmented({
      label: 'Who approves designs?', selected: state.designApprover,
      hint: 'Me: Claude waits for you to approve each design, plan and mockup. An agent: a design-approver agent approves them for you and only passes on decisions that change the scope; you still approve the tech stack and CLAUDE.md changes.',
      options: [{ value: 'user', label: 'Me' }, { value: 'agent', label: 'An agent' }],
      onPick: v => redraw(s => ({ ...s, designApprover: v })),
    }),
    presets,
    h('div', { class: 'card' },
      h('table', { class: 'models-table' },
        h('thead', { class: 'sr-only' }, h('tr', {}, h('th', { scope: 'col' }, 'Kind of work'), h('th', { scope: 'col' }, 'Model'))),
        h('tbody', {}, ...rows))));
}
