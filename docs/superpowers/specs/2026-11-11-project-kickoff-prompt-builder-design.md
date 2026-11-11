# Project Kickoff Prompt Builder — Design

Date: 2026-11-11
Status: Approved 2026-11-11

## 1. Intent and the why

A single static web page that you open at the start of every new project. You answer plain, non-technical questions, adjust which Claude model handles each kind of work, and get back **one prompt** to paste into Claude Code at the start of a fresh project. Claude then writes that project's `CLAUDE.md`, its agent files, and its shared UI rules file. All later work, done the superpowers way (brainstorm → plan → test-first implementation → review), starts from that base.

It exists because of two recurring problems:

1. **UI/UX drift.** In the owner's projects the look comes out of mockups made while brainstorming with Claude, and nothing written keeps later features faithful to them. Features build their own versions of components that already exist, or invent a new flow for something an existing flow already does, and usability suffers.
2. **Token waste.** Hard work should go to the strongest models (Fable, Opus) and trivial work (git diffs, commit messages) to the cheapest (Haiku). Without explicit routing, Claude doesn't do this.

The main user is the owner. Friends and anyone else who finds it useful are secondary users.

## 2. Goals

- Produce a single copy-paste prompt that makes Claude set up a new project with:
  - a `CLAUDE.md` that enforces the superpowers/TDD workflow, the UI rules, and model routing;
  - one agent file per kind of work, each with its assigned model;
  - a shared UI rules file that grows as the project grows;
  - a suggested tech stack, derived from non-technical answers, which the user approves before anything is created.
- Make the generated rules **followed in practice**, not only written down (see §5.4, Enforcement).
- Keep every question non-technical and optional.

## 3. Non-goals

- The app does not create files and does not call any API. The output is text only.
- No accounts, no backend, no analytics.
- The app does not try to pick the stack itself. Claude does that when it reads the prompt.
- It does not generate the actual UI design or mockups. Those happen later, in brainstorming.

## 4. Anti-goals (failure even if it "works")

- The generated setup produces rules that Claude ignores.
- The wrong agent or model ends up doing a kind of work (for example, everything happens in the main conversation on one model).
- The UI reviewer re-reviews the whole codebase on every feature and burns tokens. It must review only the feature currently being built.
- A model running out of quota stops the work, or downgrades silently.
- Technical questions leak into the questionnaire.

## 5. What gets built

### 5.1 Layout and flow (decided: step by step)

A five-step wizard, one topic per screen, with Back/Next and a vertical step rail on the left (per the approved mockup; it collapses to a row of numbered dots at phone width):

① Project › ② Where it runs › ③ UI/UX › ④ Models › ⑤ Prompt

The user can jump to any step from the indicator. The finished prompt is shown only on step 5.

### 5.2 Step contents

All questions are optional. A blank answer is left out of the prompt, or the prompt tells Claude to decide or ask.

**Step 1 · Project**
- One-sentence description of the project (the only field strongly encouraged; Claude uses it to suggest a stack)
- Who uses it: just me / a small group I know / the general public
- What a user must be able to do on day one (2–3 key jobs, free text)
- How it should feel: calm & minimal / dense & powerful / playful / other (free text)
- Light mode, dark mode, or both
- Languages the interface needs
- Accessibility level: basic / strict (screen readers, keyboard-only)

**Step 2 · Where it runs**
- App type, multi-select: Web, Desktop, CLI, Mobile
- Operating systems, multi-select: Linux, macOS, Windows, iOS, Android
- Who can reach it: only this computer / local network / public internet
- Works offline: no / sometimes / must
- User accounts: none / just me / many users
- Data it keeps: none / personal data / payments (multi-select)
- Expected size: a handful / hundreds / thousands or more
- Things it must connect to (free text)
- Preferred language or tools (optional free text; if blank, Claude suggests)

**Step 3 · UI/UX rules**

Mostly switches, with the recommended rules on by default and a short plain explanation for each:
- Mockup first: any feature or bug fix that changes the UI needs a mockup approved by the user before implementation. Work with no UI impact skips this.
- The first approved mockup sets up the project's shared UI rules file: visual tokens, components, and flows.
- Reuse first: before building any component or flow, check the UI rules file and the codebase for an existing one, then reuse or extend it. Never create a duplicate.
- Similar tasks use the same flow: if a new workflow resembles an existing one, it follows the existing pattern.
- Rules grow: when a feature truly needs a new component or flow, it is added to the shared UI rules file as part of that feature.
- UI consistency review on every UI-affecting feature (§5.4).

**Custom rules (decided):** below the built-in rules, the user can add as many of their own rules as they like. Each is a multi-line entry that can be edited, removed, and reordered. Each custom rule has an on/off switch like the built-in ones, and all enabled rules go into the prompt as part of the UI rules. Custom rules are saved with the rest of the answers (§5.5). Whether built-in switches can actually be turned off is left to the builder; the defaults matter most.

**Look and feel (decided):** the owner wants this app to look polished and cared for, not like a bare form. See §9 for direction.

**Step 4 · Models per kind of work**

A table with one row per kind of work. Each row has a primary model dropdown and a fallback model dropdown. Proposed defaults:

| Group | Kind of work | Covers | Default |
|---|---|---|---|
| Thinking | Main conversation: brainstorming & design, planning, debugging | Everything that needs to talk with the user, done in the main session, not by an agent | Opus |
| Building | Implementing, complex | Tasks the plan marks as hard | Fable |
| Building | Implementing, routine | Small, well-specified tasks | Sonnet |
| Checking | Spec check | Did the task build what the plan said | Sonnet |
| Checking | Code quality review | Is the code sound and clean | Opus |
| Checking | UI consistency review | Current feature only (§5.4) | Sonnet |
| Checking | Verification | Running tests, confirming they pass | Haiku |
| Chores | Git chores | Diffs, commit messages, branches | Haiku |
| Chores | Docs & rule updates | README, UI rules file, changelog | Haiku |

- **Main conversation row (decided):** brainstorming, planning, and debugging need to talk with the user, so they can't be sent to an agent. They share one model, the main session's model, picked in a single row. *My call:* the prompt tells Claude to write that model into the project's `.claude/settings.json`, so it applies automatically whenever the project is opened, and the generated `CLAUDE.md` mentions that `/model` overrides it for a session. The builder should check the current settings key at build time. The fallback rule applies here as well.
- **Tests are written by the implementer** of each task, test first (my call, after review). There is no separate test-writing agent: a handoff per task would cost more tokens and break the superpowers TDD loop.
- **Complex vs routine** is the only split by difficulty. The generated rules tell the planner to label each task "complex" or "routine", and the matching implementer agent picks it up.
- **Fallback:** the default fallback for each row is the next model down the chain Fable → Opus → Sonnet → Haiku. The generated rules say: if the assigned model is unavailable (for example, out of quota), downgrade to the next available model in the chain, keep working, and add a short note telling the user it happened. Never stop, never downgrade silently.
- Two one-click presets: **Cheaper** and **Quality** (the builder defines the exact mappings and shows them).
- The list of available models (names and the identifiers written into agent files) must live in one easily edited place in the code, because models change often.

**Step 5 · Your prompt**
- The full generated prompt in a read-only, scrollable view
- **Copy prompt** (with clear "Copied" feedback) and **Download .md** sit in the bottom bar, where Next is on the other steps (decided by the owner), since this is the last step

### 5.3 What the generated prompt tells Claude to do

The prompt is addressed to Claude Code, opened in an empty or new project folder that uses the superpowers plugin. It must instruct Claude, in this order:

1. **Read the project answers** (included in the prompt) and **propose a tech stack** with a short reason for each choice, tied to the answers (app type, OS, reachability, offline, accounts, data, scale, integrations, preferences). **Wait for approval** before creating any files.
2. After approval, **create**:
   - `CLAUDE.md` containing:
     - the project summary and the approved stack;
     - workflow rules: superpowers process, test-first, no implementation before an approved design/plan;
     - the UI rules from step 3 (mockup first, reuse first, same flow for similar tasks, rules grow), pointing to the UI rules file;
     - model routing: which agent handles each kind of work, the instruction to delegate each kind of work to its agent instead of doing it in the main conversation, and the planner's complex/routine labelling;
     - the fallback rule (§5.2, step 4);
     - **how the agents plug into superpowers** (my call, after review): when executing a plan, always use superpowers' subagent-driven flow, never inline execution. At each point where superpowers dispatches its own general-purpose implementer, spec reviewer or code quality reviewer, use the matching named agent instead (complex/routine implementer, spec check, code quality review), and add the UI consistency reviewer for UI-affecting tasks. Verification and git chores go to their Haiku agents rather than being repeated by implementers. The named agents replace the superpowers defaults; they don't run alongside them, so no review happens twice.
   - The project's `.claude/settings.json` with the main conversation model (§5.2, step 4).
   - **One agent file per kind of work** except the main conversation row, in `.claude/agents/`, each with a focused description (so Claude Code delegates to it correctly), its model, and instructions scoped to that kind of work.
   - **The shared UI rules file** (path chosen by Claude, for example `docs/ui/ui-rules.md`), started as a skeleton with sections for visual tokens, components inventory, and flows inventory, plus a note that the first approved mockup fills it in.
3. **Do not implement any product feature.** The setup ends there. The first feature starts with brainstorming as usual.

### 5.4 Enforcement (the builder's own call, approved by the owner as "if needed")

So the rules aren't just written down, the prompt also asks Claude to set up:

- A **UI consistency reviewer agent** that runs before any UI-affecting feature counts as done. Its scope is **only the feature currently being built**: the files it changed plus the shared components and flows those files touch. It never re-reviews the whole app. It checks for duplicated components, flows that diverge from existing similar ones, departures from the approved mockup, and whether the UI rules file was updated when something new was introduced.
- Clear rules in `CLAUDE.md` that each kind of work goes to its agent and model.
- Where Claude Code supports it, an automatic check (for example, a hook) that reminds or blocks when a UI-affecting change lands without an updated UI rules file or a UI review. The builder should check what Claude Code currently supports and keep this light. If it isn't reliably possible, written rules plus the reviewer agent are enough.

### 5.5 Remembering and sharing (builder's own call)

- The page remembers the last answers and model choices in the browser, so the owner doesn't start from zero each time. No "start fresh" action (owner's decision); answers are simply edited.
- Model choices can be saved as a preset and exported and imported as a small file, so friends can share setups.
- Nothing leaves the browser.

## 6. Constraints

- **A single static page**, with no server and no login, everything running in the browser, hostable for free (GitHub Pages or similar) so friends just open a link. (Decided.)
- Works offline once loaded, and works with no stored data (for example, in a private window).
- Usable at phone width, but desktop is the main target.
- Prompt generation must be deterministic and testable in isolation: the same answers always produce the same prompt. The builder follows TDD, so this part should be a pure function of the answers with its own tests.
- The prompt must stay readable for a person and be a reasonable size. Unanswered questions are left out instead of printed as blanks.

## 7. Decided by the owner

- Output is one prompt; Claude creates the files in each project.
- The prompt includes a one-sentence description, and Claude suggests the stack from it plus the step 2 answers.
- Questions are non-technical; the step 1 and 2 question sets above are approved.
- Model assignment is per kind of work, with proposed defaults the user can change.
- Fallback: downgrade to the next available model and continue.
- Mockup first for any UI-affecting feature or bug fix; the first mockup sets up the UI rules.
- The UI reviewer reviews only the current feature.
- Step-by-step wizard layout.
- Single static page, no server.
- Users can add any number of their own multi-line UI rules in step 3.
- The app itself should look polished (direction per the approved mockup).
- Brainstorming, planning and debugging share one "main conversation" model row.
- No separate test-writing agent; our named agents replace superpowers' built-in helpers.
- Main user is the owner; friends and others may use it too.

## 8. Calls I made (open to change)

- Splitting implementing into complex and routine, with the planner labelling tasks.
- The exact default model per row and the Fable → Opus → Sonnet → Haiku chain.
- Including Mobile and iOS/Android in step 2.
- The extra step 1 and step 2 questions beyond the owner's examples (all approved as "good").
- Remembering answers in the browser; preset export and import.
- An optional hook-based check, only if Claude Code supports it reliably.

## 9. Left to the builder

- The framework or plain JS, and build tooling (it must output static files).
- The app's own visual design, within the direction set by the approved mockup (`.superpowers/brainstorm/885339-1794433396/content/polished-v5.html`). That direction: warm paper-like background, a vertical step rail, card-based questions that span the full width of the content area with chip choices, a color per model tier, a mono font for the prompt. Light and dark modes.
- The exact wording of the generated prompt, within §5.3.
- Preset mappings for Cheaper and Quality.
- Agent file names and descriptions, and the exact model identifiers. Verify the current Claude Code agent file format and the accepted model values (including how Fable is referenced) at build time.
- How Claude Code behaves when an agent's model is unavailable. Verify this; the written fallback rule is the safety net whatever the answer.
