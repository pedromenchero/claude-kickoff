import { h } from './dom.js';
import { render as projectStep } from './step-project.js';
import { render as platformStep } from './step-platform.js';
import { render as rulesStep } from './step-rules.js';
import { render as modelsStep } from './step-models.js';
import { render as promptStep, actions as promptActions } from './step-prompt.js';
import { includesPart } from '../prompt.js';

export const STEPS = [
  { n: 1, title: 'Project', render: projectStep },
  { n: 2, title: 'Where it runs', render: platformStep },
  { n: 3, title: 'UI/UX rules', render: rulesStep, part: 'ui' },
  { n: 4, title: 'Models', render: modelsStep, part: 'models' },
  { n: 5, title: 'Your prompt', render: promptStep, actions: promptActions },
];

export function mountWizard(root, store, steps = STEPS) {
  const rail = h('ol', { class: 'rail' });
  const content = h('main', { class: 'content', id: 'content' });
  const bar = h('div', { class: 'bar' });
  root.replaceChildren(
    h('div', { class: 'app' },
      h('aside', { class: 'side' },
        h('div', { class: 'brand' }, 'kick', h('span', {}, 'off')),
        h('p', { class: 'tag' }, 'Set the rules before the first line of code.'),
        h('nav', { 'aria-label': 'Steps' }, rail)),
      content),
    bar);

  const current = () => steps.find(s => s.n === store.get().step) ?? steps[0];
  const go = n => {
    if (n < 1 || n > steps.length) return;
    store.update(s => ({ ...s, step: n }), { rerender: true });
    content.querySelector('h1')?.focus();
    document.documentElement.scrollTop = 0;
  };

  function draw() {
    const step = current();
    const left = s => s.part && !includesPart(store.get(), s.part);
    rail.replaceChildren(...steps.map(s => h('li', { class: [s.n < step.n ? 'done' : s.n === step.n ? 'on' : '', left(s) ? 'skipped' : ''].filter(Boolean).join(' ') },
      h('button', { type: 'button', 'aria-current': s.n === step.n ? 'step' : null, onClick: () => go(s.n) },
        h('span', { class: 'dot', 'aria-hidden': 'true' }, String(s.n)),
        h('span', { class: 'lbl' }, s.title, left(s) && h('small', {}, ' · not included'))))));
    // Keep keyboard focus on the same control when a choice re-renders the step.
    const focusables = () => [...content.querySelectorAll('button, input, select, textarea, [tabindex]')];
    const was = focusables().indexOf(document.activeElement);
    const sameStep = content.dataset.step === String(step.n);
    // Only animate the step in when it changes; a choice re-render must not replay it (flicker).
    content.classList.toggle('settled', sameStep);
    content.replaceChildren(step.render(store));
    content.dataset.step = String(step.n);
    if (sameStep && was >= 0) focusables()[Math.min(was, focusables().length - 1)]?.focus();
    const right = step.actions
      ? h('div', { class: 'bar-actions' }, ...step.actions(store))
      : h('button', { type: 'button', class: 'btn primary', 'data-nav': 'next', onClick: () => go(step.n + 1) }, 'Next →');
    bar.replaceChildren(
      h('button', { type: 'button', class: 'btn', 'data-nav': 'back', disabled: step.n === 1, onClick: () => go(step.n - 1) }, '← Back'),
      right);
  }

  store.subscribe((_, { rerender }) => rerender && draw());
  draw();
}
