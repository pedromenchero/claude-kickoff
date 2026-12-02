// Questions, built-in UI rules, kinds of work and presets.
// Presets use Fable only for the Quality main conversation; agents top out at Opus.
// Fable can still be picked by hand for any row.

const opts = pairs => pairs.map(([value, label]) => ({ value, label }));

export const OPTIONS = {
  // A game swaps the app questions and rules for game ones; everything else stays.
  type: opts([['app', 'App'], ['game', 'Game']]),
  yagni: opts([['yes', 'Yes'], ['no', 'No']]),
  autoMerge: opts([['yes', 'Yes'], ['no', 'No']]),
  audience: opts([['me', 'Just me'], ['group', 'A small group I know'], ['public', 'The general public']]),
  feel: opts([['calm', 'Calm & minimal'], ['dense', 'Dense & powerful'], ['playful', 'Playful'], ['other', 'Something else']]),
  theme: opts([['light', 'Light'], ['dark', 'Dark'], ['both', 'Both']]),
  accessibility: opts([['basic', 'Basic'], ['strict', 'Strict (screen readers, keyboard-only)']]),
  // A game's strict rule is about controls, subtitles and cues, not screen readers.
  accessibilityGame: opts([['basic', 'Basic'], ['strict', 'Strict (remappable controls, subtitles, no color-only cues)']]),
  appTypes: opts([['web', 'Web'], ['mobile', 'Mobile'], ['desktop', 'Desktop'], ['tui', 'Terminal UI'], ['cli', 'CLI']]),
  os: opts([['linux', 'Linux'], ['macos', 'macOS'], ['windows', 'Windows'], ['ios', 'iOS'], ['android', 'Android']]),
  screens: opts([['phone', 'Phone'], ['tablet', 'Tablet'], ['computer', 'Computer']]),
  reach: opts([['local', 'Only this computer'], ['lan', 'My local network'], ['internet', 'Public internet']]),
  offline: opts([['no', 'No'], ['sometimes', 'Sometimes'], ['must', 'Must']]),
  accounts: opts([['none', 'None'], ['me', 'Just me'], ['many', 'Many users']]),
  data: opts([['none', 'None'], ['personal', 'Personal data'], ['payments', 'Payments']]),
  scale: opts([['handful', 'A handful'], ['hundreds', 'Hundreds'], ['thousands', 'Thousands or more']]),
  dimension: opts([['2d', '2D'], ['3d', '3D']]),
  input: opts([['keyboard', 'Keyboard & mouse'], ['gamepad', 'Gamepad'], ['touch', 'Touch']]),
  players: opts([['single', 'Single player'], ['local', 'Local multiplayer'], ['online', 'Online multiplayer']]),
};

export const BUILTIN_RULES = [
  {
    id: 'directions',
    title: 'Directions first',
    description: 'Claude shows three different looks side by side, and you pick one before anything is built.',
    promptText: 'Before the first mockup, ask the user for reference screenshots or images if they have any, then propose three clearly different visual directions on one page, side by side (swatches, a type sample and one sample component each, never three full mockups). Each has exact values: a named theme, a palette of 4 to 6 colors in hex, one or two typefaces, corner radius, spacing scale and motion timings. The user picks one; only that one is built, and its values become the design tokens in `DESIGN.md`. Where a UI already exists, skip this and record the existing direction.',
    // A terminal app has no palette, typefaces or motion to choose between.
    notFor: ['cli', 'tui'],
    game: {
      description: 'Claude shows three different art directions, and you pick one before any final art is made.',
      promptText: 'Before the first final art, ask the user for reference images if they have any, then propose three clearly different art directions on one page, side by side. Each has a palette in hex, a sample of one character or object and one background, the typeface for menus and the HUD, and how feedback to the player looks and sounds. The user picks one; only that one is built, and it is recorded under Art Style in `DESIGN.md`. Where a game already exists, skip this and record the existing direction.',
    },
  },
  {
    id: 'mockupFirst',
    title: 'Mockup first',
    description: "Anything that changes the UI needs a mockup you approve before it's built.",
    promptText: 'Any feature or bug fix that changes the UI needs a mockup approved by the user before implementation. Work with no UI impact skips this.',
    game: {
      title: 'Prototype first',
      description: 'A new mechanic is built playable with placeholder art, and you play it before it gets polish.',
      promptText: 'A new mechanic is first built playable with placeholder art and sound; the user plays and approves it before any final art, sound or polish. A change to a menu or the HUD needs a mockup approved first. Work the player cannot see, hear or feel skips this.',
    },
  },
  {
    id: 'firstMockupSetsRules',
    title: 'First mockup sets the rules',
    description: 'It fills in DESIGN.md: colors, type, spacing, components, flows.',
    promptText: 'The first approved mockup fills in `DESIGN.md`: design tokens, components and flows. Where a UI already exists, `DESIGN.md` records it instead; new mockups follow it, and real changes to it are written there.',
    game: {
      title: 'First prototype sets the rules',
      description: 'It fills in DESIGN.md: pillars, core loop, mechanics, controls, art style.',
      promptText: 'The first approved prototype fills in `DESIGN.md`: pillars, core loop, mechanics, controls, art style and where the tuning values live. Where a game already exists, `DESIGN.md` records it instead; new work follows it, and real changes to it are written there.',
    },
  },
  {
    id: 'uiKit',
    title: 'UI kit page',
    description: 'One page that shows every color, font and base component. Mockups and features build only from it; a new component needs your OK.',
    promptText: 'The first approved mockup also produces a UI kit: one page or screen in the app that shows every visual token and base component (buttons, inputs, cards, dialogs and the like) in every theme. Every later mockup and every feature is built only from these components. When one needs a component the UI kit lacks, ask the user to approve the new component before using it; once approved, it is added to the UI kit as part of its feature. Where a UI already exists, build the UI kit from it now.',
    review: 'the feature uses the UI kit components, and any new component was added to the UI kit',
    // A CLI has no components to show on one screen, so the rule is left out for CLI-only apps.
    notFor: ['cli'],
    game: null,
  },
  // What "looks good" means, so the reviewer has something to judge the look against. A game gets the feel rule instead.
  {
    id: 'craft',
    title: 'Designed, not default',
    description: 'Every screen has a clear focus and designs all its states. Nothing keeps a default look.',
    promptText: 'Every screen has one clear focal point, takes its colors, type and spacing only from the tokens in `DESIGN.md`, and designs its empty, loading, error, hover, focus and disabled states. Nothing is left at the default look of the platform or the framework.',
    review: 'the look of the changed screens, from the screenshots it already takes: unclear hierarchy, misalignment, uneven spacing, weak contrast, a missing empty, loading, error, hover, focus or disabled state, and anything left at a default look',
    // Judged from screenshots, so it has no place in a review of the code alone.
    reviewNeedsApp: true,
    notFor: ['cli', 'tui'],
    game: null,
  },
  {
    id: 'reuseFirst',
    title: 'Reuse first',
    description: 'Check what exists and reuse or extend it. Never build a duplicate.',
    promptText: 'Before building any component or flow, check `DESIGN.md` and the codebase for an existing one, then reuse or extend it. Never create a duplicate.',
    game: { promptText: 'Before building any mechanic, entity, screen or asset, check `DESIGN.md` and the codebase for an existing one, then reuse or extend it. Never create a duplicate.' },
  },
  {
    id: 'sameFlow',
    title: 'Similar tasks, same flow',
    description: 'A new workflow that looks like an existing one follows the same pattern.',
    promptText: 'If a new workflow resembles an existing one, it follows the existing pattern.',
    game: {
      title: 'Similar mechanics, same pattern',
      description: 'A new mechanic that looks like an existing one uses the same controls and feedback.',
      promptText: 'If a new mechanic or screen resembles an existing one, it follows the existing pattern: the same controls, the same feedback to the player and the same code structure.',
    },
  },
  {
    id: 'rulesGrow',
    title: 'Rules grow',
    description: 'Something truly new is added to DESIGN.md as part of its feature.',
    promptText: 'When a feature truly needs a new component or flow, add it to `DESIGN.md` as part of that feature.',
    game: { promptText: 'When a feature truly needs a new mechanic, entity or control, add it to `DESIGN.md` as part of that feature.' },
  },
  {
    id: 'uiReview',
    title: 'UI review per feature',
    description: 'An agent opens the running app and checks the look of each feature. It costs a lot: left off, you check the look yourself when you validate the feature.',
    // Off unless the user turns it on: a visual review by an agent is expensive.
    off: true,
    promptText: 'Every UI-affecting feature passes the `ui-consistency-reviewer` agent before it counts as done.',
    game: {
      title: 'Consistency review per feature',
      promptText: 'Every feature that changes what the player sees, hears or controls passes the `ui-consistency-reviewer` agent before it counts as done.',
    },
  },
];

// Rules that follow from the answers themselves, so they outlive the stack proposal.
// `rule` goes into the prompt's rules; `review` joins the matching reviewer agent's "Also checks:" list.
export const DERIVED_RULES = {
  a11y: {
    rule: 'Every screen is fully usable keyboard-only and with a screen reader: labelled controls, logical focus order, visible focus, WCAG AA contrast.',
    review: 'keyboard-only and screen-reader use on the changed screens',
  },
  themes: {
    rule: 'Colors come only from the theme tokens in `DESIGN.md`; every screen is checked in both light and dark mode.',
    review: 'the changed screens in light and dark mode, and colors not taken from the theme tokens',
  },
  i18n: {
    rule: 'No hard-coded user-facing text: every string goes through the translation layer.',
    review: 'hard-coded user-facing text that bypasses the translation layer',
  },
  personal: {
    rule: 'Personal data: collect only what a feature needs, and never write it to logs.',
    review: 'personal data is collected only when needed and never logged',
  },
  payments: {
    rule: 'Payments go through a payment provider; never store or log card details.',
    review: 'payments go through the provider, and card details are never stored or logged',
  },
  // Terminal apps have no light or dark choice: they follow the terminal's own colors.
  termColors: {
    rule: "Colors follow the terminal's own palette and stay readable on light and dark backgrounds; color is never the only signal, and setting `NO_COLOR` turns it off.",
    review: 'the changed output on light and dark terminal backgrounds and with `NO_COLOR` set',
  },
  // Strict accessibility for a terminal app: keyboard-only is a given, screen readers are not.
  a11yTerminal: {
    rule: 'Works with a screen reader: meaning never depends on color or screen position alone, and status and progress are also written as plain text.',
    review: 'meaning carried only by color or position in the changed commands or screens',
  },
  tui: {
    rule: 'Every full-screen view works in an 80×24 terminal, redraws when the terminal is resized, and shows its key bindings.',
    review: 'the changed screens at 80×24 and after a resize, with their key bindings shown',
  },
  // The screen sizes picked, as their labels joined ("Phone, Tablet").
  screens: sizes => ({
    rule: `The interface is designed for these screen sizes: ${sizes}. Every screen is laid out for each of them, and no other size needs support.`,
    review: `the changed screens at each supported screen size (${sizes})`,
  }),
  // A game: what "UI" means, and the rules every game gets.
  game: {
    note: 'This is a game: "UI" means its menus, HUD, controls and the feedback the player gets (visual and audio), and a mockup is a playable prototype with placeholder art, or a drawing for a menu or the HUD.',
    tuning: {
      rule: 'Tuning values (speeds, damage, costs, timings, spawn rates) live in one data file, never as numbers scattered through the code.',
      review: 'tuning values written into the code instead of the tuning data file',
    },
    // The reviewer cannot hear or judge fun: it checks that feedback exists, and the user judges how it feels.
    feel: {
      rule: 'Once a prototype is approved, the feature gets a polish pass before it counts as done: every player action and game event gets immediate feedback, both visual and audio, taken from the Game Feel list in `DESIGN.md` (easing on every movement, particles, screen shake, hit pause, knockback, flashes, sound). Controls forgive near misses (input buffering, grace frames). Then the user plays it and says how it feels; fix the feeling they describe.',
      review: 'player actions and game events in the changed feature that trigger no visual or no audio feedback, and movement without easing (whether feedback exists, never how it sounds or feels)',
    },
    assets: {
      rule: 'Assets live in one folder with one naming scheme, both recorded in `DESIGN.md`. Placeholder assets are named as placeholders, and every final asset matches the art style. Final art is never drawn in code, unless the art style is one that code draws (flat shapes, vector lines): it comes from an asset pack or from generated images, and the source or the generation prompt of each is recorded so later assets match.',
      review: 'new assets follow the asset folder, the naming scheme and the art style',
    },
    a11y: {
      rule: 'Controls can be remapped, meaning never depends on color or sound alone, text is readable at the smallest supported screen size, and spoken lines have subtitles.',
      review: 'meaning carried only by color or sound, and unreadable text, in the changed screens',
    },
    // The inputs picked, as their labels joined ("Gamepad, Touch").
    input: inputs => ({
      rule: `Every action works with each supported input: ${inputs}. On-screen prompts show the input in use.`,
      review: `the changed actions with each supported input (${inputs})`,
    }),
    testing: '  - Game logic: rules, state and maths are kept apart from rendering, input and audio as far as the approved engine allows, and they are what the tests cover. How the game feels cannot be tested: the user plays each feature and approves it before it counts as done.',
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
// A game is not a terminal app: it ships as web, mobile or desktop.
export const appTypesFor = type => (type === 'game' ? OPTIONS.appTypes.filter(o => !TERMINAL_TYPES.includes(o.value)) : OPTIONS.appTypes);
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
    purpose: "Implements `complex` plan tasks test first: all the task's tests in one pass, seen failing once, then the code to pass them. Runs only the task's test files, never lint, type checks or the build, and reports a short summary, never test output.",
  },
  {
    id: 'implementerRoutine', group: 'Building', label: 'Implementing, routine', agentName: 'implementer-routine', primary: 'sonnet',
    covers: 'Small, well-specified tasks. Writes its own tests first',
    purpose: "Implements `routine` plan tasks test first: all the task's tests in one pass, seen failing once, then the code to pass them. Runs only the task's test files, never lint, type checks or the build, and reports a short summary, never test output.",
  },
  // Optional: only when the user hands design approval to an agent (`designApprover` in the state).
  {
    id: 'designApproval', group: 'Checking', label: 'Design approval', agentName: 'design-approver', primary: 'opus', optional: true,
    covers: 'Approves designs, plans and mockups for you',
    purpose: "Approves a feature's design, plan and mockups in the user's place: checks them against the project description, the project's rules and docs, and the features already built, then replies approved, or lists the changes needed. Passes on to the user any decision that changes what the project is for, its scope or its cost.",
  },
  // One reviewer for spec and code: both read the same plan and diff.
  {
    id: 'review', group: 'Checking', label: 'Review', agentName: 'reviewer', primary: 'opus',
    covers: 'Did it build what the plan said, and is the code sound? Once per feature',
    purpose: 'Reviews a finished feature once and reports in two parts. Spec: the feature against its plan and the design, nothing missing, nothing extra. Code: the whole diff for correctness, clarity, test quality and maintainability.',
  },
  {
    id: 'uiReview', group: 'Checking', label: 'UI consistency review', agentName: 'ui-consistency-reviewer', primary: 'sonnet',
    covers: 'Current feature only',
    purpose: 'Reviews only the current feature (changed files plus the shared components and flows they touch) for duplicated components, diverging flows, departures from the approved mockup and a missing `DESIGN.md` update.',
    gamePurpose: 'Reviews only the current feature (changed files plus the shared mechanics and screens they touch) for duplicated mechanics, entities and assets, controls and feedback that break an existing pattern, departures from the approved prototype and a missing `DESIGN.md` update.',
  },
  // One agent for the mechanical end of a feature: the full suite, then docs, then the commit.
  {
    id: 'finish', group: 'Chores', label: 'Finishing a feature', agentName: 'finisher', primary: 'haiku',
    covers: 'Full test suite, then docs, then the commit and the merge',
    purpose: "Finishes a feature once its reviews pass, in this order. First runs the full test suite and the project's other checks (lint, types, build) once; if any fails, reports only the failures with their errors and stops there. Then updates the README and the changelog: writes only what the code cannot show, never what the code already explains. Never edits `CLAUDE.md`: proposes changes to it in its report. Last, reads the diff, writes the commit message and commits on the feature's branch, never on the main branch. Merges a feature's branch into the main branch only when asked to, after the user validated the feature, and then deletes the branch. Commits, merges and pushes as the user, with the git identity already configured: never sets or overrides the author, and never names a model or an agent in a commit.",
  },
];

export const PRESETS = {
  balanced: Object.fromEntries(WORK_KINDS.map(k => [k.id, k.primary])),
  cheaper: {
    main: 'sonnet', implementerComplex: 'sonnet', implementerRoutine: 'haiku', designApproval: 'sonnet', review: 'sonnet',
    uiReview: 'haiku', finish: 'haiku',
  },
  quality: {
    main: 'fable', implementerComplex: 'opus', implementerRoutine: 'opus', designApproval: 'opus', review: 'opus',
    uiReview: 'opus', finish: 'sonnet',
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

// Screen sizes worth asking about: a web app can target any, a mobile app phones and tablets,
// and a mobile app that also ships for a computer any again. Desktop and terminal apps alone run
// on a computer, so there is nothing to ask. No app type yet → all.
export function screensFor(appTypes) {
  if (!appTypes.length || appTypes.includes('web')) return OPTIONS.screens;
  if (!appTypes.includes('mobile')) return [];
  return appTypes.length > 1 ? OPTIONS.screens : OPTIONS.screens.filter(o => o.value !== 'computer');
}
