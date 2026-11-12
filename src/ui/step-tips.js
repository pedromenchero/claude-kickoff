import { h } from './dom.js';
import { stepHeader } from './fields.js';
import { consoleWindow, copyButton } from './prompt-view.js';

// Claude Code plugins that cut token use. For information only: nothing here goes into the prompt.
// Commands come from each project's README; Ponytail's repo is the author's (copies exist).
export const TIPS = [
  {
    id: 'caveman', name: 'Caveman', repo: 'https://github.com/JuliusBrussee/caveman',
    what: 'Makes Claude answer in short, blunt sentences. Code, commits and docs stay in plain prose.',
    commands: ['/plugin marketplace add JuliusBrussee/caveman', '/plugin install caveman@caveman'],
  },
  {
    id: 'ponytail', name: 'Ponytail', repo: 'https://github.com/DietrichGebert/ponytail',
    what: 'Makes Claude write less code: no extra layers, helpers or options nobody asked for.',
    commands: ['/plugin marketplace add DietrichGebert/ponytail', '/plugin install ponytail@ponytail'],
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

export function render(_store, pos) {
  return h('section', { class: 'step' },
    ...stepHeader(pos, 'Save tokens (optional)', 'Not part of your prompt. Two Claude Code plugins that cut token use. Install either, both or neither; they work together.'),
    ...TIPS.map(tipCard),
    h('p', { class: 'hint' }, 'Paste each line into Claude Code on its own, one after the other, then start a new session. Expect modest savings: most tokens are the conversation Claude re-reads, not its replies.'));
}
