import { MODELS, getModel } from '../src/models.js';

test('models are ordered strongest first', () => {
  expect(MODELS.map(m => m.id)).toEqual(['fable', 'opus', 'sonnet', 'haiku']);
});

test('getModel', () => {
  expect(getModel('opus').label).toBe('Opus');
  expect(getModel('opus').modelId).toMatch(/^claude-opus/);
});
