import { h } from './dom.js';
import { stepHeader, sectionLabel, binders } from './fields.js';
import { OPTIONS } from '../catalog.js';
import { applicableRules } from '../prompt.js';
import { setBuiltinRule, addCustomRule, updateCustomRule, removeCustomRule, moveCustomRule } from '../state.js';

const toggle = (label, on, onClick) =>
  h('button', { type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(on), 'aria-label': label, onClick });

export function render(store, pos) {
  const { builtins, custom } = store.get().ui;
  const redraw = fn => store.update(fn, { rerender: true });

  const builtinCard = h('div', { class: 'card' },
    ...applicableRules(store.get()).map(r => h('div', { class: 'rule' },
      h('div', { class: 'body' }, h('div', { class: 't' }, r.title), h('div', { class: 'd' }, r.description)),
      toggle(r.title, builtins[r.id], () => redraw(s => setBuiltinRule(s, r.id, !s.ui.builtins[r.id]))))));

  // Focus follows the moved rule, so pressing again moves it further. At either end that
  // button is disabled, so focus goes to the opposite one.
  const move = (id, dir) => {
    redraw(s => moveCustomRule(s, id, dir));
    const [up, down] = document.querySelectorAll(`[data-rule-id="${id}"] .rule-tools button`);
    const [same, other] = dir < 0 ? [up, down] : [down, up];
    (same?.disabled ? other : same)?.focus();
  };

  const customRow = (r, i) => {
    const area = h('textarea', {
      'aria-label': `Rule ${i + 1}`, rows: 2, placeholder: 'Describe a rule every feature must follow…',
      onInput: e => store.update(s => updateCustomRule(s, r.id, { text: e.target.value })),
    });
    area.value = r.text;
    return h('div', { class: 'rule', 'data-rule-id': r.id },
      h('div', { class: 'body' }, area),
      toggle(`Rule ${i + 1} on`, r.enabled, () => redraw(s => updateCustomRule(s, r.id, { enabled: !r.enabled }))),
      h('div', { class: 'rule-tools' },
        h('button', { type: 'button', class: 'iconbtn', 'aria-label': `Move rule ${i + 1} up`, title: 'Move up', disabled: i === 0, onClick: () => move(r.id, -1) }, '↑'),
        h('button', { type: 'button', class: 'iconbtn', 'aria-label': `Move rule ${i + 1} down`, title: 'Move down', disabled: i === custom.length - 1, onClick: () => move(r.id, 1) }, '↓'),
        h('button', { type: 'button', class: 'iconbtn', 'aria-label': `Remove rule ${i + 1}`, title: 'Remove', onClick: () => redraw(s => removeCustomRule(s, r.id)) }, '✕')));
  };

  const add = () => {
    redraw(s => addCustomRule(s));
    const id = store.get().ui.custom.at(-1).id;
    document.querySelector(`[data-rule-id="${id}"] textarea`)?.focus();
  };

  return h('section', { class: 'step' },
    ...stepHeader(pos, 'How should we work?', 'The rules every feature must follow. The design rules go into DESIGN.md; add your own at the end.'),
    sectionLabel('Code'),
    binders(store, 'ui').single('yagni', 'Should we enforce YAGNI?', OPTIONS.yagni, 'YAGNI means "you aren\'t gonna need it". Yes: Claude builds only what the approved plan asks for, with no options, layers or code kept for later, and the code reviewer rejects anything extra.'),
    sectionLabel('Git'),
    binders(store, 'ui').single('autoMerge', 'Merge a feature as soon as you validate it?', OPTIONS.autoMerge, 'Every feature is built on its own branch, never on the main one, and you validate it on a test server, never in production. Yes: once you say it is good, Claude commits and merges it into the main branch without asking again. No: it stays on its branch until you ask for the merge.'),
    sectionLabel('Design rules every feature follows'),
    builtinCard,
    sectionLabel('Your own rules'),
    h('div', { class: 'card' },
      ...custom.map(customRow),
      h('button', { type: 'button', class: 'add', onClick: add }, '＋ Add a rule')));
}
