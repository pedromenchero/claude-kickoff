// Clears answers saved by older versions, and reads/writes model preset files. Never throws.
import { WORK_KINDS } from './catalog.js';
import { isModelId, getModel } from './models.js';

export const STORAGE_KEY = 'kickoff:v1';
const PRESET_KIND = 'kickoff-models';
const PRESET_ERROR = "That file isn't a kickoff model preset.";

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const validModel = m => isObj(m) && isModelId(m.primary) &&
  (m.fallback === null || (isModelId(m.fallback) && getModel(m.fallback).rank > getModel(m.primary).rank));

// Answers are not kept between visits. Remove any copy an older version saved.
export function forgetSavedAnswers(storage) {
  try { storage?.removeItem(STORAGE_KEY); } catch { /* nothing to do */ }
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
