// Pure state operations. Each returns a new state and never mutates its input.
import { BUILTIN_RULES, WORK_KINDS, PRESETS, PLUGINS } from './catalog.js';

const clone = s => structuredClone(s);

export function defaultState() {
  return {
    version: 1,
    step: 'start',
    project: { kind: null, type: 'app', parts: ['project', 'platform', 'ui', 'models'], description: '', audience: null, keyJobs: '' },
    platform: { appTypes: [], os: [], screens: [], reach: null, offline: null, accounts: null, data: [], scale: null, integrations: '', preferences: '', dimension: null, input: [], players: null },
    ui: { feel: null, feelOther: '', artStyle: '', references: '', theme: null, languages: '', accessibility: null, builtins: Object.fromEntries(BUILTIN_RULES.map(r => [r.id, true])), custom: [] },
    models: Object.fromEntries(WORK_KINDS.map(k => [k.id, k.primary])),
    preset: 'balanced',
    // Plugins marked required: Claude installs them if missing and always uses them.
    plugins: Object.fromEntries(PLUGINS.map(p => [p.id, false])),
  };
}

// True once anything differs from a blank start, whatever step is showing.
export const hasAnswers = s => JSON.stringify({ ...s, step: null }) !== JSON.stringify({ ...defaultState(), step: null });

export function setAnswer(state, section, key, value) {
  const s = clone(state);
  s[section][key] = value;
  return s;
}

export function toggleMulti(state, section, key, value) {
  const s = clone(state);
  const list = s[section][key];
  if (list.includes(value)) {
    s[section][key] = list.filter(v => v !== value);
  } else if (section === 'platform' && key === 'data') {
    s[section][key] = value === 'none' ? ['none'] : [...list.filter(v => v !== 'none'), value];
  } else {
    s[section][key] = [...list, value];
  }
  return s;
}

export function setBuiltinRule(state, id, enabled) {
  const s = clone(state);
  s.ui.builtins[id] = enabled;
  return s;
}

export function addCustomRule(state, text = '') {
  const s = clone(state);
  const max = s.ui.custom.reduce((m, r) => Math.max(m, Number(r.id.slice(1)) || 0), 0);
  s.ui.custom.push({ id: 'r' + (max + 1), text, enabled: true });
  return s;
}

export function updateCustomRule(state, id, patch) {
  const s = clone(state);
  s.ui.custom = s.ui.custom.map(r => (r.id === id ? { ...r, ...patch } : r));
  return s;
}

export function removeCustomRule(state, id) {
  const s = clone(state);
  s.ui.custom = s.ui.custom.filter(r => r.id !== id);
  return s;
}

export function moveCustomRule(state, id, delta) {
  const s = clone(state);
  const i = s.ui.custom.findIndex(r => r.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= s.ui.custom.length) return s;
  [s.ui.custom[i], s.ui.custom[j]] = [s.ui.custom[j], s.ui.custom[i]];
  return s;
}

export function setPluginRequired(state, id, required) {
  const s = clone(state);
  s.plugins[id] = required;
  return s;
}

export function setModel(state, kindId, primary) {
  const s = clone(state);
  s.models[kindId] = primary;
  s.preset = null;
  return s;
}

export function applyPreset(state, presetName) {
  const s = clone(state);
  const preset = PRESETS[presetName];
  for (const k of WORK_KINDS) s.models[k.id] = preset[k.id];
  s.preset = presetName;
  return s;
}
