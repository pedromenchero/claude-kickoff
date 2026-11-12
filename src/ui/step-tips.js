import { h } from './dom.js';
import { stepHeader } from './fields.js';
import { consoleWindow, copyButton } from './prompt-view.js';

// Recommended Claude Code plugins. The prompt's CLAUDE.md tells Claude how to use each one if it's installed.
// Commands come from each project's README; Ponytail's repo is the author's (copies exist).
export const TIPS = [
  {
    id: 'superpowers', group: 'workflow', name: 'Superpowers', repo: 'https://github.com/obra/superpowers',
    what: 'Gives Claude the brainstorm → plan → test-first workflow this prompt is built around. Recommended; the prompt works without it.',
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

const GROUPS = [
  { id: 'workflow', title: 'Workflow' },
  {
    id: 'tokens', title: 'Save tokens',
    note: 'Expect modest savings: most tokens are the conversation Claude re-reads, not its replies. The two work together.',
  },
];

function tipCard(tip) {
  const pre = h('pre', { class: 'prompt', tabindex: 0, 'aria-label': `${tip.name} install commands` }, tip.commands.join('\n'));
  return h('div', { class: 'card tip', 'data-tip': tip.id },
    h('div', { class: 'tip-head' },
      h('p', { class: 'q' }, tip.name),
      copyButton({ label: 'Copy', text: () => tip.commands.join('\n'), target: () => pre })),
    h('p', { class: 'hint' }, tip.what, ' ', h('a', { href: tip.repo, target: '_blank', rel: 'noopener' }, 'Project page')),
    consoleWindow(pre, null, 'claude code'));
}

const tipGroup = g => h('div', { class: 'tip-group', 'data-tip-group': g.id },
  h('h2', { class: 'section-label' }, g.title),
  ...TIPS.filter(t => t.group === g.id).map(tipCard),
  ...(g.note ? [h('p', { class: 'hint' }, g.note)] : []));

export function render(_store, pos) {
  return h('section', { class: 'step' },
    ...stepHeader(pos, 'Recommended plugins (optional)', 'The prompt tells Claude how to use each one if it\'s installed. Install any, all or none.'),
    ...GROUPS.map(tipGroup),
    h('p', { class: 'hint' }, 'Paste each line into Claude Code on its own, one after the other, then start a new session.'));
}
