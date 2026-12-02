import { buildPrompt } from '../src/prompt.js';
import { DERIVED_RULES, BUILTIN_RULES, OPTIONS } from '../src/catalog.js';
import * as S from '../src/state.js';

const section = (p, title) => p.split(/\n(?=##+ )/).find(s => s.replace(/^##+ (Step \d+: )?/, '').startsWith(title)) ?? '';
// An agent's own block of rules, under its `#### name` heading.
const agentLine = (p, name) => p.split(/\n(?=#+ )/).find(s => s.startsWith(`#### \`${name}\``)) ?? '';
const game = () => S.setAnswer(S.defaultState(), 'project', 'type', 'game');
// The UI reviewer is off by default: these tests turn it on.
const reviewed = (s = S.defaultState()) => S.setBuiltinRule(s, 'uiReview', true);

const G = DERIVED_RULES.game;

test('an app prompt has nothing of the game setup', () => {
  const p = buildPrompt(S.defaultState());
  for (const t of [G.note, G.tuning.rule, G.feel.rule, G.assets.rule, G.logic, 'Game Feel', 'game']) expect(p).not.toContain(t);
});

test('a game gets game wording, a game design document and the game rules', () => {
  let s = S.setAnswer(reviewed(game()), 'project', 'keyJobs', 'explore\nfight');
  s = S.setAnswer(s, 'ui', 'artStyle', 'pixel art');
  const p = buildPrompt(s);
  expect(p).toContain('setting up a game project');
  expect(p).toContain('- Core loop: explore');
  expect(p).toContain('an established game engine or framework included');
  const d = section(p, 'DESIGN.md');
  for (const t of [G.note, G.tuning.rule, G.feel.rule, G.assets.rule, 'Game Feel', 'Pillars', '- Art style: pixel art', 'first prototype']) expect(d).toContain(t);
  expect(d).not.toContain('impeccable');
  // Keeping game logic apart is the implementers' rule, not one for CLAUDE.md.
  expect(agentLine(p, 'implementer-complex')).toContain(`- ${G.logic}`);
  expect(section(p, 'CLAUDE.md')).not.toContain(G.logic);
  expect(agentLine(p, 'reviewer')).toContain(G.tuning.review);
  for (const t of [G.assets.review, G.feel.review, 'playing the changed feature']) expect(agentLine(p, 'ui-consistency-reviewer')).toContain(t);
  expect(p).not.toContain(BUILTIN_RULES.find(r => r.id === 'craft').promptText);
});

test('a game swaps each built-in rule for its game wording and has no UI kit', () => {
  const d = section(buildPrompt(reviewed(game())), 'DESIGN.md');
  for (const r of BUILTIN_RULES) {
    if (r.game) expect(d).toContain(r.game.promptText);
    if (r.game !== undefined) expect(d).not.toContain(r.promptText);
  }
  expect(buildPrompt(game())).not.toContain('UI kit');
});

test('a game asks about dimensions, input and players, keeps accounts, offline and data, and drops reach and size', () => {
  let s = S.setAnswer(game(), 'platform', 'dimension', '2d');
  s = S.setAnswer(s, 'platform', 'players', 'single');
  s = S.toggleMulti(s, 'platform', 'input', 'gamepad');
  s = S.toggleMulti(s, 'platform', 'data', 'payments');
  s = S.setAnswer(s, 'platform', 'accounts', 'many');
  s = S.setAnswer(s, 'platform', 'offline', 'must');
  s = S.setAnswer(s, 'platform', 'reach', 'internet');
  s = S.setAnswer(s, 'project', 'scale', OPTIONS.scale[0].value);
  s = S.setAnswer(s, 'ui', 'theme', 'both');
  s = S.setAnswer(s, 'ui', 'accessibility', 'strict');
  s = S.toggleMulti(S.toggleMulti(s, 'platform', 'appTypes', 'cli'), 'platform', 'appTypes', 'web');
  const p = buildPrompt(s);
  const where = section(p, 'Where it runs');
  for (const t of ['- 2D or 3D: 2D', '- Input: Gamepad', '- Players: Single player', '- Ships as: Web', '- User accounts: Many users', '- Works offline: Must', '- Data it keeps: Payments']) expect(where).toContain(t);
  for (const t of ['Who can reach it', 'CLI']) expect(where).not.toContain(t);
  expect(p).not.toContain('Expected size');
  const d = section(p, 'DESIGN.md');
  expect(d).toContain(G.input('Gamepad').rule);
  expect(d).toContain(G.a11y.rule);
  for (const t of [DERIVED_RULES.themes.rule, DERIVED_RULES.a11y.rule, DERIVED_RULES.termColors.rule]) expect(p).not.toContain(t);
  expect(section(p, 'CLAUDE.md')).toContain(DERIVED_RULES.payments.rule);
});
