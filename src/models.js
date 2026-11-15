// The only place the model list lives. Edit here when models change.
//
// Verified 2026-11-11 against what Claude Code accepts:
// - Agent files (.claude/agents/*.md) take `model:` in frontmatter: an alias
//   (opus, sonnet, haiku, inherit) or a full model id. We write full ids so
//   every model, Fable included, is unambiguous.
// - .claude/settings.json takes a top-level "model" key for the session model.
export const MODELS = [
  { id: 'fable', label: 'Fable', modelId: 'claude-fable-5-2' },
  { id: 'opus', label: 'Opus', modelId: 'claude-opus-5-5' },
  { id: 'sonnet', label: 'Sonnet', modelId: 'claude-sonnet-5-5' },
  { id: 'haiku', label: 'Haiku', modelId: 'claude-haiku-5-5' },
];

export function getModel(id) {
  return MODELS.find(m => m.id === id);
}
