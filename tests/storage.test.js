import * as St from '../src/storage.js';
import * as S from '../src/state.js';

const mem = (init = {}) => { const d = { ...init }; return {
  getItem: k => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); }, removeItem: k => { delete d[k]; } }; };
const throwing = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };

test('round trip', () => {
  const m = mem(); const s = S.addCustomRule(S.defaultState(), 'keep me');
  expect(St.saveState(m, s)).toBe(true);
  expect(St.loadState(m)).toEqual(s);
});

test.each([['not json{'], [JSON.stringify({ version: 99 })], [JSON.stringify(null)]])('bad data → defaults: %s', raw => {
  expect(St.loadState(mem({ [St.STORAGE_KEY]: raw }))).toEqual(S.defaultState());
});

test('storage throwing or missing never crashes', () => {
  expect(St.loadState(throwing)).toEqual(S.defaultState());
  expect(St.saveState(throwing, S.defaultState())).toBe(false);
  expect(St.loadState(null)).toEqual(S.defaultState());
});

test('old saved shape gains new defaults', () => {
  const old = S.defaultState(); delete old.platform.scale; delete old.models.docs;
  const s = St.loadState(mem({ [St.STORAGE_KEY]: JSON.stringify(old) }));
  expect(s.platform.scale).toBeNull();
  expect(s.models.docs).toEqual({ primary: 'haiku', fallback: null });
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

test('wrong field types fall back to defaults', () => {
  const bad = { ...S.defaultState(), project: { description: null, audience: 5 }, platform: { os: 'linux' } };
  const s = St.loadState(mem({ [St.STORAGE_KEY]: JSON.stringify(bad) }));
  expect(s.project.description).toBe('');
  expect(s.project.audience).toBeNull();
  expect(s.platform.os).toEqual([]);
});
