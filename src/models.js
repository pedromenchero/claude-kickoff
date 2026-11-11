// The only place the model list lives. Edit here when models change.
//
// Verified 2026-11-11 against what Claude Code accepts:
// - Agent files (.claude/agents/*.md) take `model:` in frontmatter: an alias
//   (opus, sonnet, haiku, inherit) or a full model id. We write full ids so
//   every model, Fable included, is unambiguous.
// - .claude/settings.json takes a top-level "model" key for the session model.
// - What Claude Code does when an agent's model is unavailable is not
//   documented as an automatic fallback, so the generated prompt carries a
//   written fallback rule as the safety net.
export const MODELS = [
  { id: 'fable', label: 'Fable', modelId: 'claude-fable-5-2', rank: 0 },
  { id: 'opus', label: 'Opus', modelId: 'claude-opus-5-5', rank: 1 },
  { id: 'sonnet', label: 'Sonnet', modelId: 'claude-sonnet-5-5', rank: 2 },
  { id: 'haiku', label: 'Haiku', modelId: 'claude-haiku-5-5', rank: 3 },
];

export function getModel(id) {
  return MODELS.find(m => m.id === id);
}

export function isModelId(id) {
  return getModel(id) !== undefined;
}

export function nextDown(id) {
  const m = getModel(id);
  if (!m) return null;
  return MODELS[m.rank + 1]?.id ?? null;
}
