import { h } from './dom.js';

// A terminal-style window around a prompt `pre`: a title bar with the file name, and
// `state` on the right (e.g. "live") when given.
export function consoleWindow(pre, state) {
  return h('div', { class: `console${state ? ' live' : ''}` },
    h('div', { class: 'console-bar', 'aria-hidden': 'true' },
      h('span', { class: 'console-name' }, 'kickoff-prompt.md'),
      state && h('span', { class: 'console-state' }, state)),
    pre);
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
