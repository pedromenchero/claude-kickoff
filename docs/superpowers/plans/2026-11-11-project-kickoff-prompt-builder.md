# Project Kickoff Prompt Builder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static, five-step wizard page that turns plain answers and per-task model choices into one copy-paste prompt that sets up a new Claude Code project (CLAUDE.md, agents, settings, UI rules file).

**Architecture:** Plain ES modules, no framework, no build step: `index.html` loads `src/main.js`. All logic that matters lives in pure modules (`models`, `catalog`, `state`, `prompt`, `storage`) tested in Node. The UI is a set of small render modules that build DOM with a safe `h()` helper and write changes into a tiny store, which persists to `localStorage`.

**Tech Stack:** HTML/CSS/vanilla JS (ES2022 modules). Dev only: Node ≥ 20, Vitest 2.1.x, jsdom 25.x. Fonts from Google Fonts with system fallbacks.

**Spec:** `docs/superpowers/specs/2026-11-11-project-kickoff-prompt-builder-design.md` (look and feel reference: `.superpowers/brainstorm/885339-1794433396/content/polished-v5.html`)

## Global Constraints

- Single static page; no server, no login, no network calls except loading fonts. Nothing the user types leaves the browser.
- Deployable by copying the repo root (`index.html`, `styles.css`, `src/`) to any static host; no build step.
- Questions are non-technical; every question is optional.
- `buildPrompt(state)` is a pure, deterministic function: same state → identical string.
- Unanswered questions are omitted from the prompt — never printed as blank, `undefined`, `null`, or `[]`.
- All user text is inserted into the DOM as text (`textContent`), never as HTML.
- The model list lives only in `src/models.js`.
- Fallback chain, written verbatim into the prompt: `Fable → Opus → Sonnet → Haiku`.
- Works with storage unavailable (private window, storage throwing) and at phone width (≤ 760px: rail becomes a row of numbered dots, no horizontal scroll).
- Visual direction from the mockup: warm paper background, vertical step rail, full-width question cards with chip choices, a color per model tier (Fable `#7a4fd1`, Opus `#2457a8`, Sonnet `#1f8a77`, Haiku `#b98a2e`), mono font for the prompt, light and dark modes.

## Review Focus

1. **A completely empty form** → step 5 still yields a valid prompt that tells Claude to ask for a one-sentence description first, with no empty bullets or stray words like `undefined`. (Task 3)
2. **Broken or missing saved data** (corrupted JSON, old shape, `localStorage` throwing) → app opens with defaults, no crash, no error dialog. (Task 5)
3. **Importing a wrong file** (not JSON, another app's JSON, unknown model ids) → clear inline error, current choices unchanged. (Task 5, Task 9)
4. **Free text containing markup or newlines** (`<img onerror>`, markdown, multi-line custom rules) → shown literally in the UI; in the prompt, multi-line rules stay inside their bullet (continuation lines indented). (Task 4, Task 8)
5. **Clipboard unavailable** (insecure context, permission denied) → the prompt text is selected and the button says "Press Ctrl+C to copy" instead of claiming success. (Task 10)

---

### Task 1: Project scaffold and model catalog

**Files:**
- Create: `package.json`, `vitest.config.js`, `.gitignore`, `index.html` (empty shell), `src/models.js`
- Test: `tests/models.test.js`

**Interfaces:**
- Produces:
  - `MODELS: Array<{ id: 'fable'|'opus'|'sonnet'|'haiku', label: string, modelId: string, rank: number }>` ordered strongest first (rank 0 = Fable).
  - `getModel(id: string): Model | undefined`
  - `nextDown(id: string): string | null` — next weaker model id, `null` for Haiku.
  - `isModelId(id: unknown): boolean`

- [ ] **Step 1: Initialise the repo**

`git init`; `.gitignore` contains `node_modules/` and `.superpowers/`. `package.json`: `"type": "module"`, scripts `"test": "vitest run"`, devDependencies `vitest@2.1.9`, `jsdom@25.0.1`. `vitest.config.js` sets `test.environment = 'node'` (UI tests opt in with `// @vitest-environment jsdom`). Run `npm install`.

- [ ] **Step 2: Verify model identifiers**

Check the current Claude Code docs (agent file frontmatter `model:` values and the `model` key in `.claude/settings.json`). Use the full model ids unless the docs say otherwise: Fable `claude-fable-5-2`, Opus `claude-opus-5-5`, Sonnet `claude-sonnet-5-5`, Haiku `claude-haiku-5-5`. Record what you found in a comment at the top of `src/models.js`, including what the docs say happens when an agent's model is unavailable.

- [ ] **Step 3: Write the failing test**

```js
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
```

- [ ] **Step 4: Run `npx vitest run tests/models.test.js`** — Expected: FAIL (module not found).
- [ ] **Step 5: Implement `src/models.js`** with the four exports above.
- [ ] **Step 6: Run `npx vitest run tests/models.test.js`** — Expected: PASS.
- [ ] **Step 7: Commit** `chore: scaffold project and model catalog`

---

### Task 2: Question catalog, default state, and state operations

**Files:**
- Create: `src/catalog.js`, `src/state.js`
- Test: `tests/state.test.js`

**Interfaces:**
- Consumes: `MODELS`, `nextDown`, `isModelId` (Task 1).
- Produces:
  - `catalog.js`:
    - `OPTIONS`: map of question key → `Array<{ value: string, label: string }>` (values and labels in the table below).
    - `BUILTIN_RULES: Array<{ id, title, description, promptText }>` (table below).
    - `WORK_KINDS: Array<{ id, group: 'Thinking'|'Building'|'Checking'|'Chores', label, covers, agentName: string|null, purpose: string, primary: ModelId }>` (table below; `main` has `agentName: null`).
    - `PRESETS: { cheaper, balanced, quality }`, each `Record<workKindId, ModelId>` (primary only).
  - `state.js` (all pure; each returns a new state and never mutates its input):
    - `defaultState(): State`
    - `setAnswer(state, section: 'project'|'platform', key: string, value): State`
    - `toggleMulti(state, section, key, value: string): State` — adds/removes `value` in the array; for `platform.data`, choosing `'none'` clears the others and choosing anything else removes `'none'`.
    - `setBuiltinRule(state, id, enabled: boolean): State`
    - `addCustomRule(state, text = ''): State` — appends `{ id, text, enabled: true }`; `id` is `'r' + n` with `n` one higher than the largest existing.
    - `updateCustomRule(state, id, patch: { text?, enabled? }): State`
    - `removeCustomRule(state, id): State`
    - `moveCustomRule(state, id, delta: -1|1): State` — no-op at the ends.
    - `setModel(state, kindId, primary: ModelId): State` — also sets `fallback = nextDown(primary)`.
    - `setFallback(state, kindId, fallback: ModelId|null): State`
    - `applyPreset(state, presetName): State` — sets every primary from the preset and every fallback to `nextDown(primary)`; sets `state.preset = presetName`. Any manual `setModel`/`setFallback` sets `state.preset = null`.

`State` shape:
```js
{
  version: 1,
  step: 1,
  project:  { description: '', audience: null, keyJobs: '', feel: null, feelOther: '', theme: null, languages: '', accessibility: null },
  platform: { appTypes: [], os: [], reach: null, offline: null, accounts: null, data: [], scale: null, integrations: '', preferences: '' },
  ui:       { builtins: { mockupFirst: true, firstMockupSetsRules: true, reuseFirst: true, sameFlow: true, rulesGrow: true, uiReview: true }, custom: [] },
  models:   { [kindId]: { primary: ModelId, fallback: ModelId|null } },
  preset: 'balanced'
}
```

`OPTIONS` (value → label):

| key | options |
|---|---|
| audience | `me` Just me · `group` A small group I know · `public` The general public |
| feel | `calm` Calm & minimal · `dense` Dense & powerful · `playful` Playful · `other` Something else |
| theme | `light` Light · `dark` Dark · `both` Both |
| accessibility | `basic` Basic · `strict` Strict (screen readers, keyboard-only) |
| appTypes | `web` Web · `desktop` Desktop · `cli` CLI · `mobile` Mobile |
| os | `linux` Linux · `macos` macOS · `windows` Windows · `ios` iOS · `android` Android |
| reach | `local` Only this computer · `lan` My local network · `internet` Public internet |
| offline | `no` No · `sometimes` Sometimes · `must` Must |
| accounts | `none` None · `me` Just me · `many` Many users |
| data | `none` None · `personal` Personal data · `payments` Payments |
| scale | `handful` A handful · `hundreds` Hundreds · `thousands` Thousands or more |

`BUILTIN_RULES` (`title` / `description` are the UI copy in the mockup; `promptText` is the line written into the prompt):

| id | title | promptText |
|---|---|---|
| mockupFirst | Mockup first | Any feature or bug fix that changes the UI needs a mockup approved by the user before implementation. Work with no UI impact skips this. |
| firstMockupSetsRules | First mockup sets the rules | The first approved mockup sets up the shared UI rules file: visual tokens, components, and flows. |
| reuseFirst | Reuse first | Before building any component or flow, check the UI rules file and the codebase for an existing one, then reuse or extend it. Never create a duplicate. |
| sameFlow | Similar tasks, same flow | If a new workflow resembles an existing one, it follows the existing pattern. |
| rulesGrow | Rules grow | When a feature truly needs a new component or flow, add it to the shared UI rules file as part of that feature. |
| uiReview | UI review per feature | Every UI-affecting feature passes the `ui-consistency-reviewer` agent before it counts as done. It reviews only that feature, never the whole app. |

`WORK_KINDS` (in this order):

| id | group | label | agentName | primary |
|---|---|---|---|---|
| main | Thinking | Main conversation | — | opus |
| implementerComplex | Building | Implementing, complex | implementer-complex | fable |
| implementerRoutine | Building | Implementing, routine | implementer-routine | sonnet |
| specCheck | Checking | Spec check | spec-checker | sonnet |
| codeQuality | Checking | Code quality review | code-quality-reviewer | opus |
| uiReview | Checking | UI consistency review | ui-consistency-reviewer | sonnet |
| verification | Checking | Verification | verifier | haiku |
| gitChores | Chores | Git chores | git-chores | haiku |
| docs | Chores | Docs & rule updates | docs-updater | haiku |

`covers` is the spec §5.2 step 4 "Covers" text; implementer rows also say "Writes its own tests first". `purpose` is one sentence for the agent's description, which Claude Code uses to decide when to delegate (for example uiReview: "Reviews only the feature currently being built — changed files plus the shared components and flows they touch — for duplicated components, diverging flows, departures from the approved mockup, and a missing UI rules update.").

Presets: `balanced` = the primaries above. `cheaper` = main sonnet, implementerComplex opus, implementerRoutine haiku, specCheck haiku, codeQuality sonnet, uiReview haiku, verification haiku, gitChores haiku, docs haiku. `quality` = main opus, implementerComplex fable, implementerRoutine opus, specCheck sonnet, codeQuality fable, uiReview opus, verification sonnet, gitChores haiku, docs sonnet.

- [ ] **Step 1: Write the failing tests**

```js
import * as S from '../src/state.js';
import { WORK_KINDS, PRESETS } from '../src/catalog.js';
test('defaults: all builtins on, balanced models, fallback one step down', () => {
  const s = S.defaultState();
  expect(Object.values(s.ui.builtins).every(Boolean)).toBe(true);
  expect(s.models.implementerComplex).toEqual({ primary: 'fable', fallback: 'opus' });
  expect(s.models.gitChores).toEqual({ primary: 'haiku', fallback: null });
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
test('setModel resets fallback and clears preset; applyPreset sets all', () => {
  let s = S.setModel(S.defaultState(), 'main', 'sonnet');
  expect(s.models.main).toEqual({ primary: 'sonnet', fallback: 'haiku' });
  expect(s.preset).toBeNull();
  s = S.applyPreset(s, 'cheaper');
  expect(s.preset).toBe('cheaper');
  for (const k of WORK_KINDS) expect(s.models[k.id].primary).toBe(PRESETS.cheaper[k.id]);
});
```

- [ ] **Step 2: Run `npx vitest run tests/state.test.js`** — Expected: FAIL (modules missing).
- [ ] **Step 3: Implement `src/catalog.js` and `src/state.js`** per the Interfaces block (use `structuredClone` for copies).
- [ ] **Step 4: Run `npx vitest run tests/state.test.js`** — Expected: PASS.
- [ ] **Step 5: Commit** `feat: question catalog and pure state operations`

---

### Task 3: Prompt builder — framing, project and platform sections

**Files:**
- Create: `src/prompt.js`
- Test: `tests/prompt.project.test.js`

**Interfaces:**
- Consumes: `defaultState`, `setAnswer`, `toggleMulti` (Task 2), `OPTIONS` (Task 2).
- Produces: `buildPrompt(state: State): string`. Task 4 adds sections to the same function.

Prompt skeleton (headings exact, in this order; Task 3 writes the parts marked ✱, Task 4 the rest):
```
# New project setup ✱
(intro: Claude Code is opening a brand-new project that uses the superpowers plugin and its test-first workflow; your job is to set the project's foundations, not to build features) ✱
## About the project ✱
## Where it runs ✱
## What to do ✱  (numbered steps 1–4, see below)
## CLAUDE.md
## UI rules
## Models and agents
## Enforcement
## Do not build features
```
`## What to do` steps: 1. Propose a tech stack with one short reason per choice, tied to the answers above. **Wait for my approval before creating any files.** 2. Create the files described below (`CLAUDE.md`, `.claude/settings.json`, `.claude/agents/*.md`, the UI rules file). 3. Show me a short summary of what you created. 4. Stop.

Answer lines are `- <Question>: <labels joined by ", ">`. Question labels: Description, Who uses it, Day-one jobs, How it should feel, Light or dark, Interface languages, Accessibility, App type, Operating systems, Who can reach it, Works offline, User accounts, Data it keeps, Must connect to, Preferred languages or tools. `feel: 'other'` prints `feelOther` (omitted if blank). Text answers are trimmed; a multi-line text answer keeps its line breaks with continuation lines indented two spaces. A section with no answer lines is omitted entirely.

Blank `description` → the `## About the project` section starts with: `No description was given. Before anything else, ask me for a one-sentence description of the project.` Blank `preferences` → `## Where it runs` ends with `- Preferred languages or tools: none — suggest what fits best.`

- [ ] **Step 1: Write the failing tests**

```js
import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';
test('empty state is valid and asks for a description', () => {
  const p = buildPrompt(S.defaultState());
  expect(p.startsWith('# New project setup')).toBe(true);
  expect(p).toContain('ask me for a one-sentence description');
  expect(p).toContain('Wait for my approval before creating any files');
  expect(p).not.toMatch(/undefined|null|\[\]|\[object/);
  expect(p).not.toMatch(/^- [^:]+:\s*$/m);
});
test('answers appear with labels; blanks omitted', () => {
  let s = S.setAnswer(S.defaultState(), 'project', 'description', '  A family shopping list  ');
  s = S.setAnswer(s, 'project', 'audience', 'group');
  s = S.toggleMulti(s, 'platform', 'appTypes', 'web');
  s = S.toggleMulti(s, 'platform', 'appTypes', 'mobile');
  const p = buildPrompt(s);
  expect(p).toContain('- Description: A family shopping list\n');
  expect(p).toContain('- Who uses it: A small group I know');
  expect(p).toContain('- App type: Web, Mobile');
  expect(p).not.toContain('Operating systems');
  expect(p).toContain('none — suggest what fits best');
});
test('feel other uses free text', () => {
  let s = S.setAnswer(S.defaultState(), 'project', 'feel', 'other');
  s = S.setAnswer(s, 'project', 'feelOther', 'retro terminal');
  expect(buildPrompt(s)).toContain('- How it should feel: retro terminal');
});
test('deterministic', () => {
  const s = S.setAnswer(S.defaultState(), 'project', 'keyJobs', 'add items\ntick items');
  expect(buildPrompt(s)).toBe(buildPrompt(structuredClone(s)));
  expect(buildPrompt(s)).toContain('- Day-one jobs: add items\n  tick items');
});
```

- [ ] **Step 2: Run `npx vitest run tests/prompt.project.test.js`** — Expected: FAIL.
- [ ] **Step 3: Implement `buildPrompt`** in `src/prompt.js` as a list of section builders, each returning `string[]` lines (empty = omitted), joined with blank lines between sections. Keep a shared `bullet(label, value)` helper that handles trimming, blanks and continuation indentation; Task 4 reuses it.
- [ ] **Step 4: Run `npx vitest run tests/prompt.project.test.js`** — Expected: PASS.
- [ ] **Step 5: Commit** `feat: prompt builder — project and platform sections`

---

### Task 4: Prompt builder — CLAUDE.md, UI rules, models, agents, enforcement

**Files:**
- Modify: `src/prompt.js`
- Test: `tests/prompt.setup.test.js`

**Interfaces:**
- Consumes: `buildPrompt`, `bullet` (Task 3); `BUILTIN_RULES`, `WORK_KINDS` (Task 2); `getModel` (Task 1).
- Produces: the complete `buildPrompt`.

Required contents (wording is the implementer's, within spec §5.3–5.4; tests pin the exact phrases quoted here):
- `## CLAUDE.md` — tells Claude what CLAUDE.md must contain: project summary and approved stack; workflow rules (superpowers process, test-first, nothing implemented before an approved design and plan); the UI rules (next section) with a pointer to the UI rules file; the routing table from `## Models and agents`; "Delegate each kind of work to its agent instead of doing it in the main conversation"; the planner labels every task `complex` or `routine`; the superpowers integration: "always use superpowers' subagent-driven flow, never inline execution" and "use the named agents instead of superpowers' default implementer and reviewer subagents", plus verification and git chores go to their agents; that `/model` overrides the session model.
- `## UI rules` — one bullet per enabled built-in rule (`promptText`), then one per enabled custom rule with non-blank text (multi-line → continuation lines indented two spaces). If none are enabled: `No UI rules were chosen; still create the UI rules file.` Then: create the UI rules file (suggested `docs/ui/ui-rules.md`) as a skeleton with sections `Visual tokens`, `Components`, `Flows`, noting the first approved mockup fills it in.
- `## Models and agents` —
  - `.claude/settings.json` gets `"model": "<main modelId>"`.
  - One line per agent kind: `` - `<agentName>` — model `<modelId>`, fallback `<modelId or none>` — <purpose> ``.
  - Ask Claude to create each as `.claude/agents/<agentName>.md` with frontmatter `name`, `description` (from purpose), `model`, and instructions limited to that kind of work.
  - Fallback rule: `If a model is unavailable (for example, out of quota), drop to the next available model in the chain Fable → Opus → Sonnet → Haiku, keep working, and tell me in one line that it happened. Never stop and never downgrade silently.`
- `## Enforcement` — the `ui-consistency-reviewer` scope ("only the feature currently being built … never the whole app"); "If Claude Code supports hooks, add one light hook that reminds when UI files change without a UI rules update or a UI review; if it can't be done reliably, skip it and say so."
- `## Do not build features` — `Do not implement any product feature. The setup ends here; the first feature starts with brainstorming.`
- If `state.ui.builtins.uiReview` is false, the `ui-consistency-reviewer` agent line and the Enforcement reviewer paragraph are omitted.

- [ ] **Step 1: Write the failing tests**

```js
import { buildPrompt } from '../src/prompt.js';
import * as S from '../src/state.js';
const sections = p => [...p.matchAll(/^## (.+)$/gm)].map(m => m[1]);
test('sections in order', () => {
  expect(sections(buildPrompt(S.defaultState()))).toEqual(
    ['What to do', 'CLAUDE.md', 'UI rules', 'Models and agents', 'Enforcement', 'Do not build features']);
});
test('agents and settings use model ids and fallbacks', () => {
  const p = buildPrompt(S.defaultState());
  expect(p).toContain('"model": "claude-opus-5-5"');
  expect(p).toMatch(/- `implementer-complex` — model `claude-fable-5-2`, fallback `claude-opus-5-5` — /);
  expect(p).toMatch(/- `git-chores` — model `claude-haiku-5-5`, fallback none — /);
  expect(p).toContain('Fable → Opus → Sonnet → Haiku');
  expect(p).toContain('never inline execution');
});
test('ui rules: disabled omitted, custom multi-line indented, blanks skipped', () => {
  let s = S.setBuiltinRule(S.defaultState(), 'sameFlow', false);
  s = S.addCustomRule(s, 'Destructive actions ask first\nand offer undo');
  s = S.addCustomRule(s, '   ');
  s = S.addCustomRule(s, 'Hidden'); s = S.updateCustomRule(s, 'r3', { enabled: false });
  const p = buildPrompt(s);
  expect(p).not.toContain('resembles an existing one');
  expect(p).toContain('- Destructive actions ask first\n  and offer undo');
  expect(p).not.toContain('Hidden');
  expect(p).not.toMatch(/^-\s*$/m);
});
test('no rules enabled still asks for the UI rules file', () => {
  let s = S.defaultState();
  for (const id of Object.keys(s.ui.builtins)) s = S.setBuiltinRule(s, id, false);
  const p = buildPrompt(s);
  expect(p).toContain('No UI rules were chosen');
  expect(p).not.toContain('ui-consistency-reviewer');
});
test('markup in custom rules is passed through literally', () => {
  const p = buildPrompt(S.addCustomRule(S.defaultState(), '<img src=x onerror=alert(1)>'));
  expect(p).toContain('- <img src=x onerror=alert(1)>');
});
```

- [ ] **Step 2: Run `npx vitest run tests/prompt.setup.test.js`** — Expected: FAIL.
- [ ] **Step 3: Add the five section builders** to `src/prompt.js`.
- [ ] **Step 4: Run `npx vitest run`** — Expected: all PASS (including Task 3 tests).
- [ ] **Step 5: Commit** `feat: prompt builder — setup, rules, agents, enforcement`

---

### Task 5: Persistence and preset files

**Files:**
- Create: `src/storage.js`
- Test: `tests/storage.test.js`

**Interfaces:**
- Consumes: `defaultState` (Task 2), `isModelId` (Task 1), `WORK_KINDS` (Task 2).
- Produces:
  - `STORAGE_KEY = 'kickoff:v1'`
  - `loadState(storage: Storage|null): State` — returns `defaultState()` on missing data, bad JSON, wrong `version`, or `storage` throwing; otherwise merges the saved state onto `defaultState()` per section, so new fields get defaults and unknown fields are dropped.
  - `saveState(storage: Storage|null, state: State): boolean` — `false` if it throws.
  - `exportPreset(state: State): string` — pretty JSON `{ "kind": "kickoff-models", "version": 1, "models": { [kindId]: { primary, fallback } } }`.
  - `importPreset(state: State, text: string): { ok: true, state: State } | { ok: false, error: string }` — rejects non-JSON, wrong `kind`, or any unknown model id with the error `That file isn't a kickoff model preset.`; missing kinds keep their current values; sets `preset = null`.

- [ ] **Step 1: Write the failing tests**

```js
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
```

- [ ] **Step 2: Run `npx vitest run tests/storage.test.js`** — Expected: FAIL.
- [ ] **Step 3: Implement `src/storage.js`.**
- [ ] **Step 4: Run `npx vitest run tests/storage.test.js`** — Expected: PASS.
- [ ] **Step 5: Commit** `feat: local persistence and preset import/export`

---

### Task 6: App shell — DOM helper, store, wizard rail, navigation, styles

**Files:**
- Create: `src/ui/dom.js`, `src/store.js`, `src/ui/wizard.js`, `src/main.js`, `styles.css`; Modify: `index.html`
- Test: `tests/ui/wizard.test.js`

**Interfaces:**
- Consumes: `loadState`, `saveState` (Task 5).
- Produces:
  - `h(tag: string, attrs?: object, ...children: (Node|string|null|false)[]): HTMLElement` — strings become text nodes; `attrs` supports `class`, `on<Event>` handlers, `aria-*`, `data-*`, boolean props.
  - `createStore(initial: State, { save?: (s) => void }): { get(): State, update(fn: (s) => State, { rerender = false } = {}): void, subscribe(fn: (s, { rerender }) => void): () => void }` — calls `save` after every update.
  - `STEPS = [{ n: 1, title: 'Project', render }, …]` with titles `Project`, `Where it runs`, `UI/UX rules`, `Models`, `Your prompt`; `render(store): HTMLElement`.
  - `mountWizard(root: HTMLElement, store, steps = STEPS): void` — renders the rail (`<ol>` of buttons with `aria-current="step"` on the active one, `done` class on earlier ones), the active step's section, and a fixed bottom bar: Back on the left, and on the right either Next or, if the step defines `actions(store): HTMLElement[]`, those elements instead of Next (step 5 uses this for Copy prompt and Download .md). Back is disabled on step 1. Changing step updates `state.step`, re-renders the section, moves focus to its `<h1>` and scrolls to top. A store update with `rerender: true` re-renders the current section; plain updates don't (so typing keeps focus).
  - Step modules in later tasks export `render(store)`; until then each is a placeholder section with its title as `<h1>`.

Styles: port the design tokens and components from `polished-v5.html` into `styles.css` (paper/card/ink/muted/line/accent tokens, model tier colors, dark mode via `prefers-color-scheme` guarded by `:root:not([data-theme="light"])`, cards full width of the content area, chips, switches, rail, fixed bottom bar, ≤ 760px layout). Visible focus rings on every control.

- [ ] **Step 1: Write the failing tests** (jsdom)

```js
// @vitest-environment jsdom
import { h } from '../../src/ui/dom.js';
import { createStore } from '../../src/store.js';
import { mountWizard } from '../../src/ui/wizard.js';
import { defaultState } from '../../src/state.js';
const steps = [1,2,3,4,5].map(n => ({ n, title: 'S' + n, render: () => h('section', {}, h('h1', { tabindex: -1 }, 'S' + n)),
  ...(n === 5 && { actions: () => [h('button', { 'data-action': 'final' }, 'Final')] }) }));
test('h never parses HTML', () => {
  const el = h('p', {}, '<img src=x onerror=alert(1)>');
  expect(el.querySelector('img')).toBeNull();
  expect(el.textContent).toBe('<img src=x onerror=alert(1)>');
});
test('navigation via Next, Back and rail', () => {
  const root = document.createElement('div'); const saved = [];
  const store = createStore(defaultState(), { save: s => saved.push(s.step) });
  mountWizard(root, store, steps);
  const back = root.querySelector('[data-nav=back]'), next = root.querySelector('[data-nav=next]');
  expect(back.disabled).toBe(true);
  next.click();
  expect(root.querySelector('h1').textContent).toBe('S2');
  expect(root.querySelector('[aria-current=step]').textContent).toContain('S2');
  root.querySelectorAll('.rail button')[4].click();
  expect(root.querySelector('h1').textContent).toBe('S5');
  expect(root.querySelector('[data-nav=next]')).toBeNull();
  expect(root.querySelector('.bar [data-action=final]')).not.toBeNull();
  root.querySelector('[data-nav=back]').click();
  expect(root.querySelector('[data-nav=next]')).not.toBeNull();
  expect(root.querySelector('[data-action=final]')).toBeNull();
  expect(saved.at(-1)).toBe(4);
});
test('opens on the saved step', () => {
  const root = document.createElement('div');
  mountWizard(root, createStore({ ...defaultState(), step: 3 }), steps);
  expect(root.querySelector('h1').textContent).toBe('S3');
});
```

- [ ] **Step 2: Run `npx vitest run tests/ui/wizard.test.js`** — Expected: FAIL.
- [ ] **Step 3: Implement** `dom.js`, `store.js`, `wizard.js`, `styles.css`, `index.html` (header with brand "kick**off**" and tagline "Set the rules before the first line of code.", `<main id="app">`, module script `src/main.js`), and `main.js` (`loadState(safeLocalStorage())` → `createStore` with `saveState` → `mountWizard`). `safeLocalStorage()` returns `null` if touching `window.localStorage` throws.
- [ ] **Step 4: Run `npx vitest run`** — Expected: all PASS.
- [ ] **Step 5: Manual check** — `npx serve .` (or `python -m http.server`), open the page: the rail moves between five placeholder steps, light and dark modes look like the mockup, no horizontal scroll at 375px.
- [ ] **Step 6: Commit** `feat: app shell, store and wizard navigation`

---

### Task 7: Steps 1 and 2 — question cards

**Files:**
- Create: `src/ui/fields.js`, `src/ui/step-project.js`, `src/ui/step-platform.js`; Modify: `src/ui/wizard.js` (wire steps 1–2)
- Test: `tests/ui/questions.test.js`

**Interfaces:**
- Consumes: `h`, store (Task 6); `setAnswer`, `toggleMulti`, `OPTIONS` (Task 2).
- Produces:
  - `chipGroup({ label, hint?, options, selected: string|string[], multi: boolean, onPick: (value) => void }): HTMLElement` — a card with a `role="group"` (`aria-label` = label) of `<button aria-pressed>` chips. In single mode, clicking the selected chip clears it (`onPick(null)` semantics handled by caller via `setAnswer(..., null)`).
  - `textField({ label, hint?, value, placeholder?, multiline?: boolean, onInput: (text) => void }): HTMLElement` — a card with a labelled `<input>` or `<textarea>`.
  - `step-project.js` / `step-platform.js` export `render(store)`, with the questions, order, and copy from spec §5.2 and the mockup (step 1 heading "What are you making?", step 2 "Where will it live?"). Description card hint: "The only answer that really matters. Everything else is optional." Step 1 "Something else" reveals a text field for `feelOther`. Chip clicks use `update(..., { rerender: true })`; typing uses plain `update`.

- [ ] **Step 1: Write the failing tests**

```js
// @vitest-environment jsdom
import { render as project } from '../../src/ui/step-project.js';
import { render as platform } from '../../src/ui/step-platform.js';
import { createStore } from '../../src/store.js';
import { defaultState } from '../../src/state.js';
const group = (root, label) => root.querySelector(`[role=group][aria-label="${label}"]`);
const chip = (g, text) => [...g.querySelectorAll('button')].find(b => b.textContent === text);
test('single-choice chip selects and deselects', () => {
  const store = createStore(defaultState()); let root = project(store);
  chip(group(root, 'Who uses it?'), 'Just me').click();
  expect(store.get().project.audience).toBe('me');
  root = project(store);
  expect(chip(group(root, 'Who uses it?'), 'Just me').getAttribute('aria-pressed')).toBe('true');
  chip(group(root, 'Who uses it?'), 'Just me').click();
  expect(store.get().project.audience).toBeNull();
});
test('multi-choice chips toggle', () => {
  const store = createStore(defaultState()); const root = platform(store);
  chip(group(root, 'What kind of app?'), 'Web').click();
  chip(group(root, 'What kind of app?'), 'CLI').click();
  expect(store.get().platform.appTypes).toEqual(['web', 'cli']);
});
test('typing updates state without rerender', () => {
  const store = createStore(defaultState()); const calls = [];
  store.subscribe((_, o) => calls.push(o.rerender));
  const input = project(store).querySelector('input, textarea');
  input.value = 'A shopping list'; input.dispatchEvent(new Event('input'));
  expect(store.get().project.description).toBe('A shopping list');
  expect(calls).toEqual([false]);
});
test('"Something else" reveals its text field', () => {
  const store = createStore(defaultState());
  chip(group(project(store), 'How should it feel?'), 'Something else').click();
  expect(project(store).querySelector('[data-field=feelOther]')).not.toBeNull();
});
```

- [ ] **Step 2: Run `npx vitest run tests/ui/questions.test.js`** — Expected: FAIL.
- [ ] **Step 3: Implement** `fields.js`, both step modules, and wire them in `STEPS`.
- [ ] **Step 4: Run `npx vitest run`** — Expected: all PASS.
- [ ] **Step 5: Commit** `feat: project and platform question steps`

---

### Task 8: Step 3 — UI/UX rules with custom rules

**Files:**
- Create: `src/ui/step-rules.js`; Modify: `src/ui/wizard.js`
- Test: `tests/ui/rules.test.js`

**Interfaces:**
- Consumes: `h`, store (Task 6); `setBuiltinRule`, `addCustomRule`, `updateCustomRule`, `removeCustomRule`, `moveCustomRule`, `BUILTIN_RULES` (Task 2).
- Produces: `render(store)`. Heading "How should every screen behave?", lead "These rules go into CLAUDE.md and every feature must follow them. Add your own below." A card listing built-in rules (title, description, switch); a "Your own rules" label and a card listing custom rules — each row: auto-growing `<textarea>` (placeholder "Describe a rule every feature must follow…"), switch, Move up / Move down buttons (`aria-label`s "Move rule up"/"Move rule down", disabled at the ends), Remove button (`aria-label` "Remove rule"); then a dashed "＋ Add a rule" button. Switches are `<button role="switch" aria-checked>`. Adding a rule re-renders and focuses the new textarea; text edits use plain updates. (Reordering by buttons instead of drag: my call, keyboard-accessible and simpler.)

- [ ] **Step 1: Write the failing tests**

```js
// @vitest-environment jsdom
import { render } from '../../src/ui/step-rules.js';
import { createStore } from '../../src/store.js';
import { defaultState } from '../../src/state.js';
const mount = store => { const r = render(store); document.body.replaceChildren(r); return r; };
test('builtin switch toggles', () => {
  const store = createStore(defaultState()); const root = mount(store);
  root.querySelector('[role=switch]').click();
  expect(store.get().ui.builtins.mockupFirst).toBe(false);
});
test('add, type, reorder and remove custom rules', () => {
  const store = createStore(defaultState()); store.subscribe((s, o) => o.rerender && mount(store));
  let root = mount(store);
  const add = () => [...document.querySelectorAll('button')].find(b => b.textContent.includes('Add a rule')).click();
  add();
  expect(document.activeElement.tagName).toBe('TEXTAREA');
  document.activeElement.value = 'First\nsecond line'; document.activeElement.dispatchEvent(new Event('input'));
  add();
  document.activeElement.value = 'Other'; document.activeElement.dispatchEvent(new Event('input'));
  expect(store.get().ui.custom.map(r => r.text)).toEqual(['First\nsecond line', 'Other']);
  document.querySelectorAll('[aria-label="Move rule up"]')[1].click();
  expect(store.get().ui.custom.map(r => r.text)).toEqual(['Other', 'First\nsecond line']);
  expect(document.querySelectorAll('[aria-label="Move rule up"]')[0].disabled).toBe(true);
  document.querySelectorAll('[aria-label="Remove rule"]')[0].click();
  expect(store.get().ui.custom.map(r => r.text)).toEqual(['First\nsecond line']);
});
test('rule text with markup renders literally', () => {
  let s = defaultState(); s.ui.custom = [{ id: 'r1', text: '<b>x</b>', enabled: true }];
  const root = mount(createStore(s));
  expect(root.querySelector('textarea').value).toBe('<b>x</b>');
  expect(root.querySelector('b')).toBeNull();
});
```

- [ ] **Step 2: Run `npx vitest run tests/ui/rules.test.js`** — Expected: FAIL.
- [ ] **Step 3: Implement `src/ui/step-rules.js`** and wire it in `STEPS`.
- [ ] **Step 4: Run `npx vitest run`** — Expected: all PASS.
- [ ] **Step 5: Commit** `feat: UI rules step with custom rules`

---

### Task 9: Step 4 — models table, presets, preset files

**Files:**
- Create: `src/ui/step-models.js`; Modify: `src/ui/wizard.js`
- Test: `tests/ui/models.test.js`

**Interfaces:**
- Consumes: `h`, store (Task 6); `setModel`, `setFallback`, `applyPreset`, `WORK_KINDS`, `PRESETS` (Task 2); `MODELS`, `getModel` (Task 1); `exportPreset`, `importPreset` (Task 5).
- Produces: `render(store)`. Heading "Who does what?", lead "Strong models for hard thinking, cheap ones for chores. If a model runs out, work drops to the dashed fallback and keeps going." Preset chips Cheaper / Balanced / Quality (`aria-pressed` reflects `state.preset`). A table grouped by `group`; each row: label + `covers`, a primary `<select>` (`aria-label` "<label> model") and a fallback `<select>` (`aria-label` "<label> fallback") whose options are only models weaker than the primary plus "None". Selects are styled as tier-colored pills (fallback dashed). Below the table: "Export choices" (downloads `kickoff-models.json` via a Blob URL) and "Import choices" (hidden file input); an import error shows in an `role="alert"` line under the buttons and leaves state unchanged.

- [ ] **Step 1: Write the failing tests**

```js
// @vitest-environment jsdom
import { render } from '../../src/ui/step-models.js';
import { createStore } from '../../src/store.js';
import { defaultState } from '../../src/state.js';
const pick = (sel, v) => { sel.value = v; sel.dispatchEvent(new Event('change')); };
test('changing primary resets fallback; fallback lists only weaker models', () => {
  const store = createStore(defaultState()); let root = render(store);
  pick(root.querySelector('[aria-label="Main conversation model"]'), 'sonnet');
  expect(store.get().models.main).toEqual({ primary: 'sonnet', fallback: 'haiku' });
  root = render(store);
  const opts = [...root.querySelector('[aria-label="Main conversation fallback"]').options].map(o => o.value);
  expect(opts).toEqual(['haiku', '']);
  expect(root.querySelector('[aria-pressed=true]')).toBeNull();
});
test('preset chip applies preset', () => {
  const store = createStore(defaultState()); const root = render(store);
  [...root.querySelectorAll('button')].find(b => b.textContent === 'Cheaper').click();
  expect(store.get().preset).toBe('cheaper');
  expect(store.get().models.implementerComplex.primary).toBe('opus');
});
test('bad import shows an alert and keeps state', async () => {
  const store = createStore(defaultState()); const root = render(store); const before = store.get();
  const input = root.querySelector('input[type=file]');
  Object.defineProperty(input, 'files', { value: [new File(['nope'], 'x.json')] });
  input.dispatchEvent(new Event('change'));
  await new Promise(r => setTimeout(r, 0));
  expect(root.querySelector('[role=alert]').textContent).toBe("That file isn't a kickoff model preset.");
  expect(store.get()).toBe(before);
});
```

- [ ] **Step 2: Run `npx vitest run tests/ui/models.test.js`** — Expected: FAIL.
- [ ] **Step 3: Implement `src/ui/step-models.js`** (read imported files with `file.text()`) and wire it in `STEPS`.
- [ ] **Step 4: Run `npx vitest run`** — Expected: all PASS.
- [ ] **Step 5: Commit** `feat: models step with presets and preset files`

---

### Task 10: Step 5 — prompt view, copy, download; README

**Files:**
- Create: `src/ui/step-prompt.js`, `README.md`; Modify: `src/ui/wizard.js`
- Test: `tests/ui/prompt-step.test.js`

**Interfaces:**
- Consumes: `buildPrompt` (Task 4); `h`, store (Task 6).
- Produces:
  - `render(store)` — heading "Your kickoff prompt", lead "Paste this into Claude Code in your new, empty project folder.", a read-only `<pre id="prompt-text" tabindex="0">` holding `buildPrompt(store.get())`.
  - `actions(store, { clipboard = navigator.clipboard } = {}): HTMLElement[]` — the bottom-bar buttons that replace Next on this step (owner's decision): **Copy prompt** (primary) and **Download .md** (secondary). Copy: on success the label is "Copied ✓" for 2 s; if `clipboard` is missing or rejects, select the contents of `#prompt-text` and set the label to "Press Ctrl+C to copy". Download: `kickoff-prompt.md`.

- [ ] **Step 1: Write the failing tests**

```js
// @vitest-environment jsdom
import { render, actions } from '../../src/ui/step-prompt.js';
import { createStore } from '../../src/store.js';
import { defaultState, setAnswer } from '../../src/state.js';
import { buildPrompt } from '../../src/prompt.js';
const btn = (root, t) => [...root.querySelectorAll('button')].find(b => b.textContent.startsWith(t));
const mount = (store, opts = {}) => { const bar = document.createElement('div'); bar.append(...actions(store, opts));
  document.body.replaceChildren(render(store), bar); return document.body; };
test('shows the built prompt; copy and download live in the actions', () => {
  const s = setAnswer(defaultState(), 'project', 'description', 'Shopping list');
  expect(render(createStore(s)).querySelector('pre').textContent).toBe(buildPrompt(s));
  expect(actions(createStore(s)).map(b => b.textContent)).toEqual(['Copy prompt', 'Download .md']);
  expect(btn(render(createStore(s)), 'Copy')).toBeUndefined();
});
test('copy success', async () => {
  const written = []; const root = mount(createStore(defaultState()), { clipboard: { writeText: async t => written.push(t) } });
  btn(root, 'Copy').click(); await new Promise(r => setTimeout(r, 0));
  expect(written[0]).toBe(buildPrompt(defaultState()));
  expect(btn(root, 'Copied')).toBeTruthy();
});
test.each([[undefined], [{ writeText: () => Promise.reject(new Error('denied')) }]])('copy fallback', async clipboard => {
  const root = mount(createStore(defaultState()), { clipboard });
  btn(root, 'Copy').click(); await new Promise(r => setTimeout(r, 0));
  expect(btn(root, 'Press Ctrl+C')).toBeTruthy();
  expect(String(window.getSelection())).toBe(buildPrompt(defaultState()));
});
```

- [ ] **Step 2: Run `npx vitest run tests/ui/prompt-step.test.js`** — Expected: FAIL.
- [ ] **Step 3: Implement `src/ui/step-prompt.js`**, wire it in `STEPS`, and write `README.md` (what it is, how to open it locally, how to publish on GitHub Pages from the repo root, `npm test`, where to change models: `src/models.js`).
- [ ] **Step 4: Run `npx vitest run`** — Expected: all PASS.
- [ ] **Step 5: End-to-end check in a real browser** — serve the folder, walk all five steps with Playwright (or by hand): fill a description, pick Web + Mobile, add a two-line custom rule, choose the Cheaper preset, copy the prompt; reload and confirm answers persist; open in a private window and confirm it works with nothing saved; check 375px width and dark mode against `polished-v5.html`. Expected: prompt contains the description, the custom rule with its indented second line, and `implementer-complex` on `claude-opus-5-5`.
- [ ] **Step 6: Commit** `feat: prompt step with copy and download`
