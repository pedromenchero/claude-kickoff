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

test('fallback must be weaker than primary (load and import)', () => {
  const bad = S.defaultState(); bad.models.docs = { primary: 'haiku', fallback: 'fable' };
  expect(St.loadState(mem({ [St.STORAGE_KEY]: JSON.stringify(bad) })).models.docs).toEqual({ primary: 'haiku', fallback: null });
  const text = JSON.stringify({ kind: 'kickoff-models', version: 1, models: { docs: { primary: 'haiku', fallback: 'fable' } } });
  expect(St.importPreset(S.defaultState(), text).ok).toBe(false);
});

test('preset with no known kinds is rejected', () => {
  expect(St.importPreset(S.defaultState(), JSON.stringify({ kind: 'kickoff-models', version: 1, models: {} })).ok).toBe(false);
  expect(St.importPreset(S.defaultState(), JSON.stringify({ kind: 'kickoff-models', version: 1, models: { nope: { primary: 'opus', fallback: null } } })).ok).toBe(false);
});

test('duplicate custom rule ids are re-numbered on load', () => {
  const s = S.defaultState();
  s.ui.custom = [{ id: 'r1', text: 'a', enabled: true }, { id: 'r1', text: 'b', enabled: true }];
  const ids = St.loadState(mem({ [St.STORAGE_KEY]: JSON.stringify(s) })).ui.custom.map(r => r.id);
  expect(new Set(ids).size).toBe(2);
});

test('project kind round-trips, and older saves without it load as unanswered', () => {
  const m = mem(); const s = S.setAnswer(S.defaultState(), 'project', 'kind', 'existing');
  St.saveState(m, s);
  expect(St.loadState(m).project.kind).toBe('existing');
  const old = S.defaultState(); delete old.project.kind; delete old.ui.builtins.uiKit;
  const loaded = St.loadState(mem({ [St.STORAGE_KEY]: JSON.stringify(old) }));
  expect(loaded.project.kind).toBeNull();
  expect(loaded.ui.builtins.uiKit).toBe(true);
});
