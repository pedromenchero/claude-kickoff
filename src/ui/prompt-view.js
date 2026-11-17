import { h } from './dom.js';

// A terminal-style window around a prompt `pre`, with a title bar showing `name`.
export function consoleWindow(pre, name = 'kickoff-prompt.md') {
  return h('div', { class: 'console' },
    h('div', { class: 'console-bar', 'aria-hidden': 'true' },
      h('span', { class: 'console-name' }, name)),
    pre);
}

// Says `msg` through the page's live region (index.html). A button's own text change is not
// reliably announced by screen readers.
let lastSaid = '';
function say(msg) {
  const el = document.getElementById('status');
  if (!el) return;
  // VoiceOver skips a message identical to the last one; a no-break space makes it differ.
  if (msg) lastSaid = msg === lastSaid ? msg + '\u00A0' : msg;
  el.textContent = msg && lastSaid;
}

// A button that copies `text()` to the clipboard. Without a clipboard (or if it refuses), it
// selects `target()` instead and tells the user which keys copy it. `name` is its accessible
// name, for pages with several copy buttons.
export function copyButton({ label, name, text, target, clipboard = globalThis.navigator?.clipboard, isMac, className = 'btn' }) {
  const mac = isMac ?? /Mac|iPhone|iPad/.test(globalThis.navigator?.platform || globalThis.navigator?.userAgent || '');
  let timer;
  const btn = h('button', {
    type: 'button', class: className, 'aria-label': name,
    onClick: async () => {
      let msg = 'Copied ✓';
      try {
        if (!clipboard?.writeText) throw new Error('no clipboard');
        await clipboard.writeText(text());
      } catch {
        selectAll(target());
        msg = mac ? 'Press ⌘C to copy' : 'Press Ctrl+C to copy';
      }
      clearTimeout(timer);
      btn.textContent = msg;
      say(msg);
      timer = setTimeout(() => { btn.textContent = label; say(''); }, 4000);
    },
  }, label);
  return btn;
}

function selectAll(el) {
  if (!el) return;
  const range = document.createRange();
  range.selectNodeContents(el);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(range);
}

// Fills `pre` with the prompt, one span per line. Heading lines get class `h`.
export function fillPrompt(pre, text) {
  pre.replaceChildren(...text.replace(/\n$/, '').split('\n').map(line =>
    h('span', { class: line.startsWith('#') ? 'h' : undefined }, line + '\n')));
}
