// Questions, built-in UI rules, kinds of work and presets.
// Presets use Fable only for the Quality main conversation; agents top out at Opus.
// Fable can still be picked by hand for any row.

const opts = pairs => pairs.map(([value, label]) => ({ value, label }));

export const OPTIONS = {
  kind: opts([['new', 'New, empty folder'], ['existing', 'Already has code']]),
  // One per wizard step an existing project can leave out; labels match the step titles.
  parts: opts([['project', 'Project'], ['platform', 'Where it runs'], ['ui', 'Look and rules'], ['models', 'Models']]),
  audience: opts([['me', 'Just me'], ['group', 'A small group I know'], ['public', 'The general public']]),
  feel: opts([['calm', 'Calm & minimal'], ['dense', 'Dense & powerful'], ['playful', 'Playful'], ['other', 'Something else']]),
  theme: opts([['light', 'Light'], ['dark', 'Dark'], ['both', 'Both']]),
  accessibility: opts([['basic', 'Basic'], ['strict', 'Strict (screen readers, keyboard-only)']]),
  appTypes: opts([['web', 'Web'], ['mobile', 'Mobile'], ['desktop', 'Desktop'], ['tui', 'Terminal UI'], ['cli', 'CLI']]),
  os: opts([['linux', 'Linux'], ['macos', 'macOS'], ['windows', 'Windows'], ['ios', 'iOS'], ['android', 'Android']]),
  reach: opts([['local', 'Only this computer'], ['lan', 'My local network'], ['internet', 'Public internet']]),
  offline: opts([['no', 'No'], ['sometimes', 'Sometimes'], ['must', 'Must']]),
  accounts: opts([['none', 'None'], ['me', 'Just me'], ['many', 'Many users']]),
  data: opts([['none', 'None'], ['personal', 'Personal data'], ['payments', 'Payments']]),
  scale: opts([['handful', 'A handful'], ['hundreds', 'Hundreds'], ['thousands', 'Thousands or more']]),
};

// Recommended Claude Code plugins. Each can be marked required: the prompt then has Claude install it if
// missing and always use it; otherwise Claude uses it only if it is already installed.
// Commands come from each project's README; Ponytail's repo is the author's (copies exist).
export const PLUGINS = [
  {
    id: 'superpowers', group: 'workflow', name: 'Superpowers', repo: 'https://github.com/obra/superpowers',
    what: 'Gives Claude the brainstorm → plan → test-first workflow this prompt is built around.',
    commands: ['/plugin install superpowers@claude-plugins-official'],
  },
  {
    id: 'caveman', group: 'tokens', name: 'Caveman', repo: 'https://github.com/JuliusBrussee/caveman',
    what: 'Makes Claude answer in short, blunt sentences. Code, commits and docs stay in plain prose.',
    commands: ['/plugin marketplace add JuliusBrussee/caveman', '/plugin install caveman@caveman'],
  },
  {
    id: 'ponytail', group: 'tokens', name: 'Ponytail', repo: 'https://github.com/DietrichGebert/ponytail',
    what: 'Makes Claude write less code: no extra layers, helpers or options nobody asked for.',
    commands: ['/plugin marketplace add DietrichGebert/ponytail', '/plugin install ponytail@ponytail'],
  },
];

// The shell form of a plugin's `/plugin` commands, which Claude can run itself.
export const shellCommands = plugin => plugin.commands.map(c => c.replace(/^\/plugin /, 'claude plugin '));

export const BUILTIN_RULES = [
  {
    id: 'mockupFirst',
    title: 'Mockup first',
    description: "Anything that changes the UI needs a mockup you approve before it's built.",
    promptText: 'Any feature or bug fix that changes the UI needs a mockup approved by the user before implementation. Work with no UI impact skips this.',
  },
  {
    id: 'firstMockupSetsRules',
    title: 'First mockup sets the rules',
    description: 'It fills in DESIGN.md: colors, type, spacing, components, flows.',
    promptText: 'The first approved mockup fills in `DESIGN.md`: design tokens, components and flows.',
    existingPromptText: '`DESIGN.md` records the existing UI; new mockups follow it, and real changes to it are written there.',
  },
  {
    id: 'uiKit',
    title: 'UI kit page',
    description: 'One page that shows every color, font and base component. Features build from it.',
    promptText: 'The first approved mockup also produces a UI kit: one page or screen in the app that shows every visual token and base component (buttons, inputs, cards, dialogs and the like) in every theme. Features build from these components; a new one is added to the UI kit as part of its feature.',
    existingPromptText: 'Build a UI kit from the existing UI: one page or screen in the app that shows every visual token and base component in every theme. Features build from these components; a new one is added to the UI kit as part of its feature.',
    review: 'Also checks that the feature uses the UI kit components and that any new component was added to the UI kit.',
    // A CLI has no components to show on one screen, so the rule is left out for CLI-only apps.
    notFor: ['cli'],
  },
  {
    id: 'reuseFirst',
    title: 'Reuse first',
    description: 'Check what exists and reuse or extend it. Never build a duplicate.',
    promptText: 'Before building any component or flow, check `DESIGN.md` and the codebase for an existing one, then reuse or extend it. Never create a duplicate.',
  },
  {
    id: 'sameFlow',
    title: 'Similar tasks, same flow',
    description: 'A new workflow that looks like an existing one follows the same pattern.',
    promptText: 'If a new workflow resembles an existing one, it follows the existing pattern.',
  },
  {
    id: 'rulesGrow',
    title: 'Rules grow',
    description: 'Something truly new is added to DESIGN.md as part of its feature.',
    promptText: 'When a feature truly needs a new component or flow, add it to `DESIGN.md` as part of that feature.',
  },
  {
    id: 'uiReview',
    title: 'UI review per feature',
    description: 'A reviewer checks only the feature being built — never the whole app.',
    promptText: 'Every UI-affecting feature passes the `ui-consistency-reviewer` agent before it counts as done. It reviews only that feature, never the whole app.',
  },
];

// Rules that follow from the answers themselves, so they outlive the stack proposal.
// `rule` goes into the prompt's rules; `review` is appended to the matching reviewer agent's purpose.
export const DERIVED_RULES = {
  a11y: {
    rule: 'Every screen is fully usable keyboard-only and with a screen reader: labelled controls, logical focus order, visible focus, WCAG AA contrast.',
    review: 'Also checks keyboard-only and screen-reader use on the changed screens.',
  },
  themes: {
    rule: 'Colors come only from the theme tokens in `DESIGN.md`; every screen is checked in both light and dark mode.',
    review: 'Also checks the changed screens in both light and dark mode and flags colors not taken from the theme tokens.',
  },
  i18n: {
    rule: 'No hard-coded user-facing text: every string goes through the translation layer.',
    review: 'Also flags hard-coded user-facing text that bypasses the translation layer.',
  },
  personal: {
    rule: 'Personal data: collect only what a feature needs, and never write it to logs.',
    review: 'Also checks that personal data is collected only when needed and never logged.',
  },
  payments: {
    rule: 'Payments go through a payment provider; never store or log card details.',
    review: 'Also checks that payments go through the provider and card details are never stored or logged.',
  },
  // Terminal apps have no light or dark choice: they follow the terminal's own colors.
  termColors: {
    rule: "Colors follow the terminal's own palette and stay readable on light and dark backgrounds; color is never the only signal, and setting `NO_COLOR` turns it off.",
    review: 'Also checks the changed output on light and dark terminal backgrounds and with `NO_COLOR` set.',
  },
  // Strict accessibility for a terminal app: keyboard-only is a given, screen readers are not.
  a11yTerminal: {
    rule: 'Works with a screen reader: meaning never depends on color or screen position alone, and status and progress are also written as plain text.',
    review: 'Also checks the changed commands or screens for meaning carried only by color or position.',
  },
  tui: {
    rule: 'Every full-screen view works in an 80×24 terminal, redraws when the terminal is resized, and shows its key bindings.',
    review: 'Also checks the changed screens at 80×24, after a resize, and that their key bindings are shown.',
  },
  // What "UI" means for a terminal-only app, by the terminal app types chosen.
  terminal: {
    cli: 'This is a terminal app: "UI" means its commands, flags, output and messages, and a mockup is a sample terminal session.',
    tui: 'This is a full-screen terminal app: "UI" means its screens, panes, key bindings and messages, and a mockup is a text drawing of a screen at a set terminal size.',
    both: 'This is a terminal app with commands and a full-screen mode: "UI" means its commands, flags, output, screens, key bindings and messages, and a mockup is a sample terminal session or a text drawing of a screen.',
  },
};

// Terminal app types: a CLI (commands and printed output) and a terminal UI (a full-screen app inside the terminal).
export const TERMINAL_TYPES = ['cli', 'tui'];
export const isTerminalOnly = appTypes => appTypes.length > 0 && appTypes.every(t => TERMINAL_TYPES.includes(t));
// A built-in rule with `notFor` is left out when every chosen app type is in that list.
export const ruleApplies = (rule, appTypes) => !(rule.notFor && appTypes.length && appTypes.every(t => rule.notFor.includes(t)));

export const WORK_KINDS = [
  {
    id: 'main', group: 'Thinking', label: 'Main conversation', agentName: null, primary: 'opus',
    covers: 'Brainstorming, planning & debugging — they talk with you',
    purpose: 'Brainstorming and design, planning, and debugging — the work that needs to talk with the user, done in the main session.',
  },
  {
    id: 'implementerComplex', group: 'Building', label: 'Implementing, complex', agentName: 'implementer-complex', primary: 'opus',
    covers: 'Tasks the plan marks as hard. Writes its own tests first',
    purpose: 'Implements plan tasks labelled complex, test first: writes the failing test, then the minimal code to pass it.',
  },
  {
    id: 'implementerRoutine', group: 'Building', label: 'Implementing, routine', agentName: 'implementer-routine', primary: 'sonnet',
    covers: 'Small, well-specified tasks. Writes its own tests first',
    purpose: 'Implements plan tasks labelled routine, test first: writes the failing test, then the minimal code to pass it.',
  },
  {
    id: 'specCheck', group: 'Checking', label: 'Spec check', agentName: 'spec-checker', primary: 'sonnet',
    covers: 'Did the task build what the plan said?',
    purpose: 'Checks that a finished task built exactly what its plan task and the design asked for — nothing missing, nothing extra.',
  },
  {
    id: 'codeQuality', group: 'Checking', label: 'Code quality review', agentName: 'code-quality-reviewer', primary: 'opus',
    covers: 'Is the code sound and clean?',
    purpose: 'Reviews a finished task for correctness, clarity, test quality and maintainability.',
  },
  {
    id: 'uiReview', group: 'Checking', label: 'UI consistency review', agentName: 'ui-consistency-reviewer', primary: 'sonnet',
    covers: 'Current feature only',
    purpose: 'Reviews only the feature currently being built — changed files plus the shared components and flows they touch — for duplicated components, diverging flows, departures from the approved mockup, and a missing `DESIGN.md` update.',
  },
  {
    id: 'verification', group: 'Checking', label: 'Verification', agentName: 'verifier', primary: 'haiku',
    covers: 'Running tests, confirming they pass',
    purpose: 'Runs the test suite and other checks and reports the real output before any work is called done.',
  },
  {
    id: 'gitChores', group: 'Chores', label: 'Git chores', agentName: 'git-chores', primary: 'haiku',
    covers: 'Diffs, commit messages, branches',
    purpose: 'Handles git chores: reading diffs, writing commit messages, creating and cleaning up branches.',
  },
  {
    id: 'docs', group: 'Chores', label: 'Docs & rule updates', agentName: 'docs-updater', primary: 'haiku',
    covers: 'README, DESIGN.md, changelog',
    purpose: 'Updates the README, `DESIGN.md` (if the project has one) and the changelog after a change lands.',
  },
];

export const PRESETS = {
  balanced: Object.fromEntries(WORK_KINDS.map(k => [k.id, k.primary])),
  cheaper: {
    main: 'sonnet', implementerComplex: 'sonnet', implementerRoutine: 'haiku', specCheck: 'haiku',
    codeQuality: 'sonnet', uiReview: 'haiku', verification: 'haiku', gitChores: 'haiku', docs: 'haiku',
  },
  quality: {
    main: 'fable', implementerComplex: 'opus', implementerRoutine: 'opus', specCheck: 'opus',
    codeQuality: 'opus', uiReview: 'opus', verification: 'sonnet', gitChores: 'haiku', docs: 'sonnet',
  },
};

// Systems that make sense for the chosen app types: desktop and terminal apps run on desktop
// systems, mobile apps on phones, and a web app alone needs none. No app type yet → all.
export function osFor(appTypes) {
  if (!appTypes.length) return OPTIONS.os;
  const wanted = [
    ...(['desktop', ...TERMINAL_TYPES].some(t => appTypes.includes(t)) ? ['linux', 'macos', 'windows'] : []),
    ...(appTypes.includes('mobile') ? ['ios', 'android'] : []),
  ];
  return OPTIONS.os.filter(o => wanted.includes(o.value));
}
