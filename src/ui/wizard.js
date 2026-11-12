import { h } from './dom.js';
import { render as startStep } from './step-start.js';
import { render as projectStep } from './step-project.js';
import { render as platformStep } from './step-platform.js';
import { render as rulesStep } from './step-rules.js';
import { render as modelsStep } from './step-models.js';
import { render as promptStep, actions as promptActions } from './step-prompt.js';
import { render as tipsStep } from './step-tips.js';
import { includesPart, buildPrompt } from '../prompt.js';
import { fillPrompt, consoleWindow } from './prompt-view.js';

// A step with a `part` is greyed out and skipped when an existing project leaves that part out.
export const STEPS = [
  { id: 'start', title: 'Start', render: startStep },
  { id: 'project', title: 'Project', render: projectStep, part: 'project' },
  { id: 'platform', title: 'Where it runs', render: platformStep, part: 'platform' },
  { id: 'rules', title: 'Look and rules', render: rulesStep, part: 'ui' },
  { id: 'models', title: 'Models', render: modelsStep, part: 'models' },
  { id: 'prompt', title: 'Your prompt', render: promptStep, actions: promptActions, preview: false },
  { id: 'tips', title: 'Recommendations', render: tipsStep, preview: false },
];

export function mountWizard(root, store, steps = STEPS) {
  const rail = h('ol', { class: 'rail' });
  const content = h('main', { class: 'content', id: 'content' });
  const bar = h('div', { class: 'bar' });
  // The prompt as it stands, beside the questions; each answer shows up in it as it is given.
  const live = h('pre', { class: 'prompt', 'aria-label': 'Prompt so far' });
  const preview = h('aside', { class: 'preview', 'aria-label': 'Prompt so far: each answer shows up here as you give it' },
    consoleWindow(live, 'live'));
  const app = h('div', { class: 'app' },
    h('aside', { class: 'side' },
      h('div', { class: 'brand' }, 'kick', h('span', {}, 'off')),
      h('p', { class: 'tag' }, 'Set the rules before the first line of code.'),
      h('nav', { 'aria-label': 'Steps' }, rail)),
    content,
    preview);
  root.replaceChildren(app, bar);

  let shown = null;
  function updatePreview() {
    const text = buildPrompt(store.get()) || 'Nothing to set up yet. Pick at least one part on the Start step.';
    if (text === shown) return;
    const first = fillPrompt(live, text, shown);
    shown = text;
    if (first) live.scrollTop = Math.max(0, first.offsetTop - live.clientHeight / 3);
  }

  const skipped = s => s.part && !includesPart(store.get(), s.part);
  const inFlow = () => steps.filter(s => !skipped(s));
  const current = () => inFlow().find(s => s.id === store.get().step) ?? inFlow()[0];
  // The next (+1) or previous (-1) step in the flow, skipping greyed-out ones.
  const neighbour = dir => inFlow()[inFlow().indexOf(current()) + dir];
  const go = target => {
    if (!target) return;
    store.update(s => ({ ...s, step: target.id }), { rerender: true });
    content.querySelector('h1')?.focus();
    document.documentElement.scrollTop = 0;
  };

  function draw() {
    const step = current();
    const at = steps.indexOf(step);
    app.classList.toggle('with-preview', step.preview !== false);
    rail.replaceChildren(...steps.map((s, i) => h('li', { class: skipped(s) ? 'skipped' : i < at ? 'past' : i === at ? 'on' : '' },
      h('button', {
        type: 'button', 'aria-current': s === step ? 'step' : null, disabled: skipped(s),
        title: skipped(s) ? 'Not part of this setup. Pick it on the Start step to include it.' : null,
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
    content.replaceChildren(step.render(store, { n: at + 1, total: steps.length }));
    content.dataset.step = step.id;
    if (sameStep && was >= 0) focusables()[Math.min(was, focusables().length - 1)]?.focus();
    // Next leads on to the following step; a step's own actions sit beside it.
    const nextBtn = neighbour(1) && h('button', { type: 'button', class: 'btn primary', 'data-nav': 'next', onClick: () => go(neighbour(1)) }, 'Next');
    const right = step.actions
      ? h('div', { class: 'bar-actions' }, nextBtn, ...step.actions(store))
      : nextBtn || h('span');
    bar.replaceChildren(
      h('button', { type: 'button', class: 'btn', 'data-nav': 'back', disabled: !neighbour(-1), onClick: () => go(neighbour(-1)) }, 'Back'),
      right);
  }

  store.subscribe((_, { rerender }) => { if (rerender) draw(); updatePreview(); });
  draw();
  updatePreview();
}
