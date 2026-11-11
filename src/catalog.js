// Questions, built-in UI rules, kinds of work and presets.

const opts = pairs => pairs.map(([value, label]) => ({ value, label }));

export const OPTIONS = {
  audience: opts([['me', 'Just me'], ['group', 'A small group I know'], ['public', 'The general public']]),
  feel: opts([['calm', 'Calm & minimal'], ['dense', 'Dense & powerful'], ['playful', 'Playful'], ['other', 'Something else']]),
  theme: opts([['light', 'Light'], ['dark', 'Dark'], ['both', 'Both']]),
  accessibility: opts([['basic', 'Basic'], ['strict', 'Strict (screen readers, keyboard-only)']]),
  appTypes: opts([['web', 'Web'], ['desktop', 'Desktop'], ['cli', 'CLI'], ['mobile', 'Mobile']]),
  os: opts([['linux', 'Linux'], ['macos', 'macOS'], ['windows', 'Windows'], ['ios', 'iOS'], ['android', 'Android']]),
  reach: opts([['local', 'Only this computer'], ['lan', 'My local network'], ['internet', 'Public internet']]),
  offline: opts([['no', 'No'], ['sometimes', 'Sometimes'], ['must', 'Must']]),
  accounts: opts([['none', 'None'], ['me', 'Just me'], ['many', 'Many users']]),
  data: opts([['none', 'None'], ['personal', 'Personal data'], ['payments', 'Payments']]),
  scale: opts([['handful', 'A handful'], ['hundreds', 'Hundreds'], ['thousands', 'Thousands or more']]),
};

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
    description: 'It becomes the shared UI rules file: colors, spacing, components, flows.',
    promptText: 'The first approved mockup sets up the shared UI rules file: visual tokens, components, and flows.',
  },
  {
    id: 'reuseFirst',
    title: 'Reuse first',
    description: 'Check what exists and reuse or extend it. Never build a duplicate.',
    promptText: 'Before building any component or flow, check the UI rules file and the codebase for an existing one, then reuse or extend it. Never create a duplicate.',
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
    description: 'Something truly new is added to the shared rules as part of its feature.',
    promptText: 'When a feature truly needs a new component or flow, add it to the shared UI rules file as part of that feature.',
  },
  {
    id: 'uiReview',
    title: 'UI review per feature',
    description: 'A reviewer checks only the feature being built — never the whole app.',
    promptText: 'Every UI-affecting feature passes the `ui-consistency-reviewer` agent before it counts as done. It reviews only that feature, never the whole app.',
  },
];

export const WORK_KINDS = [
  {
    id: 'main', group: 'Thinking', label: 'Main conversation', agentName: null, primary: 'opus',
    covers: 'Brainstorming, planning & debugging — they talk with you',
    purpose: 'Brainstorming and design, planning, and debugging — the work that needs to talk with the user, done in the main session.',
  },
  {
    id: 'implementerComplex', group: 'Building', label: 'Implementing, complex', agentName: 'implementer-complex', primary: 'fable',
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
    purpose: 'Reviews only the feature currently being built — changed files plus the shared components and flows they touch — for duplicated components, diverging flows, departures from the approved mockup, and a missing UI rules update.',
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
    covers: 'README, UI rules file, changelog',
    purpose: 'Updates the README, the UI rules file and the changelog after a change lands.',
  },
];

export const PRESETS = {
  balanced: Object.fromEntries(WORK_KINDS.map(k => [k.id, k.primary])),
  cheaper: {
    main: 'sonnet', implementerComplex: 'opus', implementerRoutine: 'haiku', specCheck: 'haiku',
    codeQuality: 'sonnet', uiReview: 'haiku', verification: 'haiku', gitChores: 'haiku', docs: 'haiku',
  },
  quality: {
    main: 'opus', implementerComplex: 'fable', implementerRoutine: 'opus', specCheck: 'sonnet',
    codeQuality: 'fable', uiReview: 'opus', verification: 'sonnet', gitChores: 'haiku', docs: 'sonnet',
  },
};
