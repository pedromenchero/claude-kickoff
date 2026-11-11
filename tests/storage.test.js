import * as St from '../src/storage.js';
import * as S from '../src/state.js';

const mem = (init = {}) => { const d = { ...init }; return { data: d,
  getItem: k => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); }, removeItem: k => { delete d[k]; } }; };
const throwing = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };

test('answers are not kept: no load or save API remains', () => {
  expect(St.loadState).toBeUndefined();
  expect(St.saveState).toBeUndefined();
});

test('answers saved by an older version are removed; other keys are left alone', () => {
  const m = mem({ [St.STORAGE_KEY]: JSON.stringify(S.defaultState()), other: 'keep' });
  St.forgetSavedAnswers(m);
  expect(m.data).toEqual({ other: 'keep' });
});

test('forgetting never crashes when storage throws or is missing', () => {
  expect(() => St.forgetSavedAnswers(throwing)).not.toThrow();
  expect(() => St.forgetSavedAnswers(null)).not.toThrow();
});

test('preset export/import', () => {
  const src = S.setModel(S.defaultState(), 'docs', 'sonnet');
  const r = St.importPreset(S.defaultState(), St.exportPreset(src));
  expect(r.ok).toBe(true);
  expect(r.state.models.docs).toEqual({ primary: 'sonnet', fallback: 'haiku' });
});

test.each(['nope', '{"kind":"other"}', JSON.stringify({ kind: 'kickoff-models', version: 1, models: { docs: { primary: 'gpt', fallback: null } } })])
('bad preset rejected: %s', text => {
  const base = S.defaultState();
  expect(St.importPreset(base, text)).toEqual({ ok: false, error: "That file isn't a kickoff model preset." });
});

test('preset fallback must be weaker than primary', () => {
  const text = JSON.stringify({ kind: 'kickoff-models', version: 1, models: { docs: { primary: 'haiku', fallback: 'fable' } } });
  expect(St.importPreset(S.defaultState(), text).ok).toBe(false);
});

test('preset with no known kinds is rejected', () => {
  expect(St.importPreset(S.defaultState(), JSON.stringify({ kind: 'kickoff-models', version: 1, models: {} })).ok).toBe(false);
  expect(St.importPreset(S.defaultState(), JSON.stringify({ kind: 'kickoff-models', version: 1, models: { nope: { primary: 'opus', fallback: null } } })).ok).toBe(false);
});
