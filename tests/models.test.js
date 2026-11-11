import { MODELS, getModel, nextDown, isModelId } from '../src/models.js';

test('models are ordered strongest first', () => {
  expect(MODELS.map(m => m.id)).toEqual(['fable', 'opus', 'sonnet', 'haiku']);
  expect(MODELS.map(m => m.rank)).toEqual([0, 1, 2, 3]);
});

test('nextDown follows the chain', () => {
  expect(nextDown('fable')).toBe('opus');
  expect(nextDown('sonnet')).toBe('haiku');
  expect(nextDown('haiku')).toBeNull();
});

test('getModel and isModelId', () => {
  expect(getModel('opus').label).toBe('Opus');
  expect(getModel('opus').modelId).toMatch(/^claude-opus/);
  expect(isModelId('gpt-4')).toBe(false);
  expect(isModelId(undefined)).toBe(false);
});
