import { h } from './dom.js';
import { stepHeader, chipGroup } from './fields.js';
import { WORK_KINDS, OPTIONS } from '../catalog.js';
import { MODELS, getModel } from '../models.js';
import { setModel, setFallback, applyPreset, setVoice } from '../state.js';
import { exportPreset, importPreset } from '../storage.js';

function readText(file) {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });
}

const PRESET_LABELS = [['cheaper', 'Cheaper'], ['balanced', 'Balanced'], ['quality', 'Quality']];

export function downloadText(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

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
  const alert = h('p', { class: 'alert', role: 'alert' });

  const presets = h('div', { class: 'presets', role: 'group', 'aria-label': 'Presets' },
    ...PRESET_LABELS.map(([id, label]) => h('button', {
      type: 'button', class: 'chip', 'aria-pressed': String(state.preset === id), onClick: () => redraw(s => applyPreset(s, id)),
    }, label)));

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
      h('td', {}, modelSelect({
        label: `${k.label} fallback`, value: m.fallback, fallback: true,
        options: [...MODELS.filter(x => x.rank > rank).map(x => ({ value: x.id, label: x.label })), { value: '', label: 'None' }],
        onChange: v => redraw(s => setFallback(s, k.id, v)),
      }))));
  }

  const fileInput = h('input', {
    type: 'file', accept: 'application/json,.json', class: 'sr-only', tabindex: -1,
    onChange: async e => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      let text = '';
      try { text = await readText(file); } catch { /* unreadable file → treated as invalid */ }
      const result = importPreset(store.get(), text);
      if (result.ok) redraw(() => result.state);
      else alert.textContent = result.error;
    },
  });

  return h('section', { class: 'step' },
    ...stepHeader(pos, 'Who does what?', 'Strong models for hard thinking, cheap ones for chores. If a model runs out, work drops to the dashed fallback and keeps going.'),
    presets,
    h('div', { class: 'card' },
      h('table', { class: 'models-table' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Kind of work'), h('th', {}, 'Model'), h('th', {}, 'Fallback'))),
        h('tbody', {}, ...rows))),
    chipGroup({
      label: 'How agents talk',
      hint: 'Caveman cuts filler from agent replies to save tokens; code, commits and docs stay in plain prose. Ultra cuts harder. Wenyan replies in Classical Chinese.',
      options: OPTIONS.voice, selected: state.voice,
      onPick: v => redraw(s => setVoice(s, v)),
    }),
    h('div', { class: 'file-tools' },
      h('button', { type: 'button', class: 'btn', onClick: () => downloadText('kickoff-models.json', exportPreset(store.get()), 'application/json') }, 'Export choices'),
      h('button', { type: 'button', class: 'btn', onClick: () => fileInput.click() }, 'Import choices'),
      fileInput),
    alert);
}
