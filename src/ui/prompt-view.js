import { h } from './dom.js';

// A terminal-style window around a prompt `pre`: a title bar with `name`, and
// `state` on the right (e.g. "live") when given.
export function consoleWindow(pre, state, name = 'kickoff-prompt.md') {
  return h('div', { class: `console${state ? ' live' : ''}` },
    h('div', { class: 'console-bar', 'aria-hidden': 'true' },
      h('span', { class: 'console-name' }, name),
      state && h('span', { class: 'console-state' }, state)),
    pre);
}

// A button that copies `text()` to the clipboard. Without a clipboard (or if it refuses), it
// selects `target()` instead and tells the user which keys copy it.
export function copyButton({ label, text, target, clipboard = globalThis.navigator?.clipboard, isMac, className = 'btn' }) {
  const mac = isMac ?? /Mac|iPhone|iPad/.test(globalThis.navigator?.platform || globalThis.navigator?.userAgent || '');
  let timer;
  const btn = h('button', {
    type: 'button', class: className,
    onClick: async () => {
      clearTimeout(timer);
      try {
        if (!clipboard?.writeText) throw new Error('no clipboard');
        await clipboard.writeText(text());
        btn.textContent = 'Copied ✓';
        timer = setTimeout(() => { btn.textContent = label; }, 2000);
      } catch {
        selectAll(target());
        btn.textContent = mac ? 'Press ⌘C to copy' : 'Press Ctrl+C to copy';
      }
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

// Fills `pre` with the prompt, one span per line. Heading lines get class `h`. Given the
// previous text, lines that are not in it get class `new`; the first such span is returned.
export function fillPrompt(pre, text, prev = null) {
  const old = new Map();
  for (const l of (prev ?? '').split('\n')) old.set(l, (old.get(l) ?? 0) + 1);
  let first = null;
  const spans = text.replace(/\n$/, '').split('\n').map(line => {
    const seen = old.get(line);
    if (seen) old.set(line, seen - 1);
    const isNew = prev !== null && !seen && line.trim() !== '';
    const span = h('span', { class: [line.startsWith('#') && 'h', isNew && 'new'].filter(Boolean).join(' ') || undefined }, line + '\n');
    if (isNew && !first) first = span;
    return span;
  });
  pre.replaceChildren(...spans);
  return first;
}
