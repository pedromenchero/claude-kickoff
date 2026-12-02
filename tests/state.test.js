import * as S from '../src/state.js';
import { WORK_KINDS, PRESETS } from '../src/catalog.js';

test('defaults: every builtin on except the costly UI review, merge once validated, balanced models, one model per kind of work', () => {
  const s = S.defaultState();
  const { uiReview, ...rest } = s.ui.builtins;
  expect(uiReview).toBe(false);
  expect(Object.values(rest).every(Boolean)).toBe(true);
  expect(s.ui.autoMerge).toBe('yes');
  expect(s.models.implementerComplex).toBe('opus');
  expect(s.models.finish).toBe('haiku');
  expect(Object.keys(s.models)).toEqual(WORK_KINDS.map(k => k.id));
});

test('operations do not mutate input', () => {
  const s = S.defaultState(); const snap = JSON.stringify(s);
  S.addCustomRule(s, 'x'); S.setModel(s, 'main', 'fable'); S.toggleMulti(s, 'platform', 'os', 'linux');
  expect(JSON.stringify(s)).toBe(snap);
});

test('data: none is exclusive', () => {
  let s = S.toggleMulti(S.defaultState(), 'platform', 'data', 'personal');
  s = S.toggleMulti(s, 'platform', 'data', 'none');
  expect(s.platform.data).toEqual(['none']);
  s = S.toggleMulti(s, 'platform', 'data', 'payments');
  expect(s.platform.data).toEqual(['payments']);
});

test('custom rules: add, update, move, remove', () => {
  let s = S.addCustomRule(S.addCustomRule(S.defaultState(), 'a'), 'b');
  expect(s.ui.custom.map(r => r.id)).toEqual(['r1', 'r2']);
  s = S.moveCustomRule(s, 'r2', -1);
  expect(s.ui.custom.map(r => r.text)).toEqual(['b', 'a']);
  expect(S.moveCustomRule(s, 'r2', -1)).toEqual(s);
  s = S.updateCustomRule(s, 'r1', { enabled: false });
  expect(s.ui.custom.find(r => r.id === 'r1').enabled).toBe(false);
  s = S.removeCustomRule(s, 'r2');
  s = S.addCustomRule(s, 'c');
  expect(s.ui.custom.map(r => r.id)).toEqual(['r1', 'r2']);
});

test('setModel clears preset; applyPreset sets all', () => {
  let s = S.setModel(S.defaultState(), 'main', 'sonnet');
  expect(s.models.main).toBe('sonnet');
  expect(s.preset).toBeNull();
  s = S.applyPreset(s, 'cheaper');
  expect(s.preset).toBe('cheaper');
  for (const k of WORK_KINDS) expect(s.models[k.id]).toBe(PRESETS.cheaper[k.id]);
});

test('presets: three different tiers, Fable only for the Quality main conversation, any model pickable by hand', () => {
  const rows = Object.values(PRESETS).map(p => WORK_KINDS.map(k => p[k.id]));
  const fable = Object.entries(PRESETS).flatMap(([name, p]) => WORK_KINDS.filter(k => p[k.id] === 'fable').map(k => `${name}.${k.id}`));
  expect(fable).toEqual(['quality.main']);
  expect(rows.flat()).not.toContain(undefined);
  expect(new Set(rows.map(r => r.join())).size).toBe(3);
  expect(PRESETS.cheaper.implementerComplex).toBe('sonnet');
  expect(PRESETS.balanced.implementerComplex).toBe('opus');
  expect(PRESETS.quality.implementerComplex).toBe('opus');
  expect(S.setModel(S.defaultState(), 'implementerComplex', 'fable').models.implementerComplex).toBe('fable');
});

test('hasAnswers ignores the step and goes back to false when an answer is undone', () => {
  const s = S.defaultState();
  expect(S.hasAnswers({ ...s, step: 'models' })).toBe(false);
  expect(S.hasAnswers(S.addCustomRule(s))).toBe(true);
  expect(S.hasAnswers(S.removeCustomRule(S.addCustomRule(s), 'r1'))).toBe(false);
});
