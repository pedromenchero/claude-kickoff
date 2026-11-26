import { h } from './dom.js';
import { render as projectStep } from './step-project.js';
import { render as platformStep } from './step-platform.js';
import { render as lookStep } from './step-look.js';
import { render as rulesStep } from './step-rules.js';
import { render as modelsStep } from './step-models.js';
import { render as promptStep, actions as promptActions } from './step-prompt.js';

export const STEPS = [
  { id: 'project', title: 'Project', render: projectStep },
  { id: 'platform', title: 'Where it runs', render: platformStep },
  { id: 'look', title: 'Look and feel', render: lookStep },
  { id: 'rules', title: 'Working rules', render: rulesStep },
  { id: 'models', title: 'Models', render: modelsStep },
  { id: 'prompt', title: 'Your prompt', render: promptStep, actions: promptActions },
];

export function mountWizard(root, store, steps = STEPS) {
  const rail = h('ol', { class: 'rail' });
  const content = h('main', { class: 'content', id: 'content' });
  const bar = h('div', { class: 'bar' });
  const app = h('div', { class: 'app' },
    h('aside', { class: 'side' },
      h('div', { class: 'brand' }, 'kick', h('span', {}, 'off')),
      h('p', { class: 'tag' }, 'Your project, your rules.'),
      h('nav', { 'aria-label': 'Steps' }, rail)),
    content);
  root.replaceChildren(app, bar);

  const current = () => steps.find(s => s.id === store.get().step) ?? steps[0];
  // The next (+1) or previous (-1) step.
  const neighbour = dir => steps[steps.indexOf(current()) + dir];
  const show = target => {
    store.update(s => ({ ...s, step: target.id }), { rerender: true });
    content.querySelector('h1')?.focus();
    // The page scrolls on wide screens; on phones the questions scroll inside the shell.
    document.documentElement.scrollTop = content.scrollTop = 0;
  };
  // Each step is a history entry, so the browser's Back button goes to the previous step
  // instead of leaving the page (and dropping the answers).
  const go = target => {
    if (!target || target === current()) return;
    show(target);
    history.pushState(null, '', '#' + target.id);
  };
  // Every step opens at the top; the browser must not put back an older scroll position.
  history.scrollRestoration = 'manual';
  // Back, Forward and "#step" links. pushState above does not fire this.
  window.addEventListener('hashchange', () => show(steps.find(s => s.id === location.hash.slice(1)) ?? steps[0]));

  function draw() {
    const step = current();
    const at = steps.indexOf(step);
    document.title = `${step.title} | Kickoff`;
    rail.replaceChildren(...steps.map((s, i) => h('li', { class: i < at ? 'past' : i === at ? 'on' : '' },
      h('button', {
        type: 'button', 'aria-current': s === step ? 'step' : null,
        onClick: () => go(s),
      },
        h('span', { class: 'dot', 'aria-hidden': 'true' }, String(i + 1)),
        h('span', { class: 'lbl' }, s.title)))));
    // Keep keyboard focus on the same control when a choice re-renders the step.
    const focusables = () => [...content.querySelectorAll('button, input, select, textarea, [tabindex]')];
    const was = focusables().indexOf(document.activeElement);
    const sameStep = content.dataset.step === step.id;
    // Only animate the step in when it changes; a choice re-render must not replay it (flicker).
    content.classList.toggle('settled', sameStep);
    const top = content.scrollTop;
    content.replaceChildren(step.render(store, { n: at + 1, total: steps.length }));
    content.dataset.step = step.id;
    if (sameStep && was >= 0) focusables()[Math.min(was, focusables().length - 1)]?.focus({ preventScroll: true });
    // A choice re-render must not move the questions under the finger.
    if (sameStep) content.scrollTop = top;
    // Next leads on to the following step; a step's own actions sit beside it.
    const nextBtn = neighbour(1) && h('button', { type: 'button', class: 'btn primary', 'data-nav': 'next', onClick: () => go(neighbour(1)) }, 'Next');
    const right = step.actions
      ? h('div', { class: 'bar-actions' }, nextBtn, ...step.actions(store))
      : nextBtn || h('span');
    bar.replaceChildren(
      h('button', { type: 'button', class: 'btn', 'data-nav': 'back', disabled: !neighbour(-1), onClick: () => go(neighbour(-1)) }, 'Back'),
      right);
  }

  store.subscribe((_, { rerender }) => { if (rerender) draw(); });
  draw();
}
