// Browser persistence and preset files. Never throws.
import { defaultState } from './state.js';
import { WORK_KINDS } from './catalog.js';
import { isModelId, getModel } from './models.js';

export const STORAGE_KEY = 'kickoff:v1';
const PRESET_KIND = 'kickoff-models';
const PRESET_ERROR = "That file isn't a kickoff model preset.";

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const sameType = (base, v) =>
  Array.isArray(base) ? Array.isArray(v) && v.every(x => typeof x === 'string')
  : base === null ? v === null || typeof v === 'string'
  : typeof v === typeof base;

// Copy known keys of `saved` onto `base` when the type fits; drop the rest.
function mergeSection(base, saved) {
  if (!isObj(saved)) return base;
  const out = { ...base };
  for (const key of Object.keys(base)) {
    if (key in saved && sameType(base[key], saved[key])) out[key] = saved[key];
  }
  return out;
}

const validModel = m => isObj(m) && isModelId(m.primary) &&
  (m.fallback === null || (isModelId(m.fallback) && getModel(m.fallback).rank > getModel(m.primary).rank));
const validRule = r => isObj(r) && typeof r.id === 'string' && typeof r.text === 'string' && typeof r.enabled === 'boolean';

function merge(saved) {
  const s = defaultState();
  if (Number.isInteger(saved.step) && saved.step >= 1 && saved.step <= 5) s.step = saved.step;
  s.project = mergeSection(s.project, saved.project);
  s.platform = mergeSection(s.platform, saved.platform);
  if (isObj(saved.ui)) {
    s.ui.builtins = mergeSection(s.ui.builtins, saved.ui.builtins);
    if (Array.isArray(saved.ui.custom)) {
      const seen = new Set();
      s.ui.custom = saved.ui.custom.filter(validRule).map((r, i) => {
        const id = seen.has(r.id) ? `r${1000 + i}` : r.id;
        seen.add(id);
        return { id, text: r.text, enabled: r.enabled };
      });
    }
  }
  if (isObj(saved.models)) {
    for (const k of WORK_KINDS) if (validModel(saved.models[k.id])) s.models[k.id] = { ...saved.models[k.id] };
  }
  if (typeof saved.preset === 'string' || saved.preset === null) s.preset = saved.preset;
  return s;
}

export function loadState(storage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const saved = JSON.parse(raw);
    if (!isObj(saved) || saved.version !== 1) return defaultState();
    return merge(saved);
  } catch {
    return defaultState();
  }
}

export function saveState(storage, state) {
  try {
    if (!storage) return false;
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function exportPreset(state) {
  return JSON.stringify({ kind: PRESET_KIND, version: 1, models: state.models }, null, 2);
}

export function importPreset(state, text) {
  const fail = { ok: false, error: PRESET_ERROR };
  let data;
  try { data = JSON.parse(text); } catch { return fail; }
  if (!isObj(data) || data.kind !== PRESET_KIND || !isObj(data.models)) return fail;
  const models = { ...state.models };
  let applied = 0;
  for (const [id, m] of Object.entries(data.models)) {
    if (!WORK_KINDS.some(k => k.id === id)) continue;
    if (!validModel(m)) return fail;
    models[id] = { primary: m.primary, fallback: m.fallback };
    applied++;
  }
  if (!applied) return fail;
  return { ok: true, state: { ...structuredClone(state), models, preset: null } };
}
