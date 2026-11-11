import { h } from './dom.js';
import { stepHeader, skipNotice } from './fields.js';
import { BUILTIN_RULES } from '../catalog.js';
import { setBuiltinRule, addCustomRule, updateCustomRule, removeCustomRule, moveCustomRule } from '../state.js';

const toggle = (label, on, onClick) =>
  h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': label, onClick });

const grow = el => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; };

export function render(store) {
  const { builtins, custom } = store.get().ui;
  const redraw = fn => store.update(fn, { rerender: true });

  const builtinCard = h('div', { class: 'card' },
    ...BUILTIN_RULES.map(r => h('div', { class: 'rule' },
      h('div', { class: 'body' }, h('div', { class: 't' }, r.title), h('div', { class: 'd' }, r.description)),
      toggle(r.title, builtins[r.id], () => redraw(s => setBuiltinRule(s, r.id, !s.ui.builtins[r.id]))))));

  const customRow = (r, i) => {
    const area = h('textarea', {
      'aria-label': `Rule ${i + 1}`, rows: 2, placeholder: 'Describe a rule every feature must follow…',
      onInput: e => { grow(e.target); store.update(s => updateCustomRule(s, r.id, { text: e.target.value })); },
    });
    area.value = r.text;
    queueMicrotask(() => area.isConnected && grow(area));
    return h('div', { class: 'rule', 'data-rule-id': r.id },
      h('div', { class: 'body' }, area),
      toggle(`Rule ${i + 1} on`, r.enabled, () => redraw(s => updateCustomRule(s, r.id, { enabled: !r.enabled }))),
      h('div', { class: 'rule-tools' },
        h('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Move rule up', title: 'Move up', disabled: i === 0, onClick: () => redraw(s => moveCustomRule(s, r.id, -1)) }, '↑'),
        h('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Move rule down', title: 'Move down', disabled: i === custom.length - 1, onClick: () => redraw(s => moveCustomRule(s, r.id, 1)) }, '↓'),
        h('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Remove rule', title: 'Remove', onClick: () => redraw(s => removeCustomRule(s, r.id)) }, '✕')));
  };

  const add = () => {
    redraw(s => addCustomRule(s));
    const id = store.get().ui.custom.at(-1).id;
    document.querySelector(`[data-rule-id="${id}"] textarea`)?.focus();
  };

  return h('section', { class: 'step' },
    ...stepHeader(3, 'How should every screen behave?', 'These rules go into CLAUDE.md and every feature must follow them. Add your own below.'),
    skipNotice(store.get(), 'ui'),
    builtinCard,
    h('p', { class: 'section-label' }, 'Your own rules'),
    h('div', { class: 'card' },
      ...custom.map(customRow),
      h('button', { type: 'button', class: 'add', onClick: add }, '＋ Add a rule')));
}
