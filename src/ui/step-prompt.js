import { h } from './dom.js';
import { stepHeader } from './fields.js';
import { buildPrompt } from '../prompt.js';
import { downloadText } from './dom.js';
import { fillPrompt, consoleWindow } from './prompt-view.js';

export function render(store, pos) {
  return h('section', { class: 'step' },
    ...stepHeader(pos, 'Your kickoff prompt', store.get().project.kind === 'existing'
      ? 'Paste this into Claude Code in your project folder.'
      : 'Paste this into Claude Code in your new, empty project folder.'),
    buildPrompt(store.get())
      ? consoleWindow(filled(h('pre', { id: 'prompt-text', class: 'prompt', tabindex: 0, 'aria-label': 'Generated prompt' }), buildPrompt(store.get())))
      : h('p', { class: 'notice', role: 'note' }, 'Nothing to set up yet. Pick at least one part to set up on the Start step.'));
}

const filled = (pre, text) => { fillPrompt(pre, text); return pre; };

function selectPrompt() {
  const pre = document.getElementById('prompt-text');
  if (!pre) return;
  const range = document.createRange();
  range.selectNodeContents(pre);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

export function actions(store, opts = {}) {
  const clipboard = 'clipboard' in opts ? opts.clipboard : globalThis.navigator?.clipboard;
  const isMac = opts.isMac ?? /Mac|iPhone|iPad/.test(globalThis.navigator?.platform || globalThis.navigator?.userAgent || '');
  let timer;
  const copy = h('button', {
    type: 'button', class: 'btn primary',
    onClick: async () => {
      clearTimeout(timer);
      try {
        if (!clipboard?.writeText) throw new Error('no clipboard');
        await clipboard.writeText(buildPrompt(store.get()));
        copy.textContent = 'Copied ✓';
        timer = setTimeout(() => { copy.textContent = 'Copy prompt'; }, 2000);
      } catch {
        selectPrompt();
        copy.textContent = isMac ? 'Press ⌘C to copy' : 'Press Ctrl+C to copy';
      }
    },
  }, 'Copy prompt');
  const download = h('button', {
    type: 'button', class: 'btn', onClick: () => downloadText('kickoff-prompt.md', buildPrompt(store.get()), 'text/markdown'),
  }, 'Download .md');
  if (!buildPrompt(store.get())) { copy.disabled = true; download.disabled = true; }
  return [copy, download];
}
