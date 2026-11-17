import { h } from './dom.js';
import { stepHeader } from './fields.js';
import { buildPrompt } from '../prompt.js';
import { defaultState, hasAnswers } from '../state.js';
import { downloadText } from './dom.js';
import { fillPrompt, consoleWindow, copyButton } from './prompt-view.js';

export function render(store, pos) {
  const p = store.get().project;
  return h('section', { class: 'step' },
    ...stepHeader(pos, 'Your kickoff prompt', store.get().project.kind === 'existing'
      ? 'Paste this into Claude Code in your project folder.'
      : 'Paste this into Claude Code in your new, empty project folder.'),
    p.kind !== 'existing' && !p.description.trim() && h('p', { class: 'notice', role: 'note' },
      'You left the description blank, so Claude will ask what you are making before it does anything else. ',
      h('a', { href: '#project' }, 'Add it now')),
    buildPrompt(store.get())
      ? consoleWindow(filled(h('pre', { id: 'prompt-text', class: 'prompt', role: 'region', tabindex: 0, 'aria-label': 'Generated prompt' }), buildPrompt(store.get())))
      : h('p', { class: 'notice', role: 'note' }, 'Nothing to set up yet. Pick at least one part to set up on the Start step.'));
}

const filled = (pre, text) => { fillPrompt(pre, text); return pre; };

export function actions(store, opts = {}) {
  const copy = copyButton({
    label: 'Copy prompt', className: 'btn primary', text: () => buildPrompt(store.get()),
    target: () => document.getElementById('prompt-text'),
    clipboard: 'clipboard' in opts ? opts.clipboard ?? null : undefined, isMac: opts.isMac,
  });
  const download = h('button', {
    type: 'button', class: 'btn', onClick: () => downloadText('kickoff-prompt.md', buildPrompt(store.get()), 'text/markdown'),
  }, 'Download .md');
  if (!buildPrompt(store.get())) { copy.disabled = true; download.disabled = true; }
  // Clearing lands back on the first step, since the default state starts there.
  const reset = h('button', {
    type: 'button', class: 'btn', 'data-action': 'reset', disabled: !hasAnswers(store.get()),
    onClick: () => { if (confirm('Clear every answer and start again?')) store.update(() => defaultState(), { rerender: true }); },
  }, 'Start over');
  return [copy, download, reset];
}
