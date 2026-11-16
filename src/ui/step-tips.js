import { h } from './dom.js';
import { stepHeader } from './fields.js';
import { consoleWindow, copyButton } from './prompt-view.js';
import { PLUGINS } from '../catalog.js';
import { setPluginRequired } from '../state.js';

const GROUPS = [
  {
    id: 'tokens', title: 'Save tokens',
    note: 'Expect modest savings: most tokens are the conversation Claude re-reads, not its replies. The two work together.',
  },
  { id: 'workflow', title: 'Workflow' },
];

function tipCard(store, tip) {
  const pre = h('pre', { class: 'prompt', tabindex: 0, 'aria-label': `${tip.name} install commands` }, tip.commands.join('\n'));
  const required = store.get().plugins[tip.id];
  return h('div', { class: 'card tip', 'data-tip': tip.id },
    h('div', { class: 'tip-head' },
      h('p', { class: 'q' }, tip.name),
      h('div', { class: 'tip-tools' },
        h('span', { class: 'tip-req', 'aria-hidden': 'true' }, 'Required'),
        h('button', {
          type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(required), 'aria-label': `Require ${tip.name}`,
          onClick: () => store.update(s => setPluginRequired(s, tip.id, !s.plugins[tip.id]), { rerender: true }),
        }),
        copyButton({ label: 'Copy', text: () => tip.commands.join('\n'), target: () => pre }))),
    h('p', { class: 'hint' }, tip.what, ' ', h('a', { href: tip.repo, target: '_blank', rel: 'noopener' }, 'Project page')),
    consoleWindow(pre, 'claude code'));
}

const tipGroup = (store, g) => h('div', { class: 'tip-group', 'data-tip-group': g.id },
  h('h2', { class: 'section-label' }, g.title),
  ...PLUGINS.filter(t => t.group === g.id).map(t => tipCard(store, t)),
  ...(g.note ? [h('p', { class: 'hint' }, g.note)] : []));

export function render(store, pos) {
  return h('section', { class: 'step' },
    ...stepHeader(pos, 'Recommended plugins (optional)', 'Switch on Required and the prompt makes Claude install that plugin if it\'s missing and always use it. Left off, Claude uses a plugin only if it\'s already installed.'),
    ...GROUPS.map(g => tipGroup(store, g)),
    h('p', { class: 'hint' }, 'To install one yourself, paste each line into Claude Code on its own, one after the other, then start a new session.'));
}
