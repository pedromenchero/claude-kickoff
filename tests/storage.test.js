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
