import { h } from './dom.js';
import { stepHeader, binders, chipGroup, groupCard, sectionLabel, CLEAR_TIP } from './fields.js';
import { setAnswer } from '../state.js';
import { OPTIONS } from '../catalog.js';

export function render(store, pos) {
  const { single, text } = binders(store, 'project');
  const p = store.get().project;
  const game = p.type === 'game';
  return h('section', { class: 'step' },
    ...stepHeader(pos, 'What is the project about?', 'Plain words. The prompt works in an empty folder and in a project that already has code: Claude suggests a stack, or compares your answers with the code already there, and shapes the rules.' + CLEAR_TIP),
    chipGroup({
      label: 'What are we building?',
      hint: 'App: a tool people use to get something done. Game: something people play. A game gets its own questions (2D or 3D, input, players, art style) and its own rules: a playable prototype before polish, tuning values in one file, and a design document built around the core loop.',
      options: OPTIONS.type, selected: p.type,
      onPick: v => store.update(s => setAnswer(s, 'project', 'type', v), { rerender: true }),
    }),
    text('description', 'What is it, in one sentence?', 'The one answer that really matters: Claude bases the stack and the rules on it. Say what it is and who it is for. Left blank, Claude reads it from the code, or asks you first if there is none.', {
      placeholder: game ? 'A short roguelike where you explore a sunken city, one room at a time' : 'A shared shopping list for my family that works on our phones',
    }),
    sectionLabel(game ? 'Players and core loop' : 'Users and first version'),
    groupCard(
      single('audience', game ? 'Who plays it?' : 'Who uses it?', OPTIONS.audience, 'Sets how much polish and safety Claude plans for. A tool only you use can cut corners that an app for strangers cannot.'),
      !game && single('scale', 'How many people will use it?', OPTIONS.scale, 'A rough guess is fine. It keeps Claude from building for a crowd you do not have, or too small for the one you do.'),
      game
        ? text('keyJobs', 'What does the player do, minute to minute?', 'The core loop, one step per line, such as "explore a room", "fight" and "pick an upgrade". Add how the game is won or lost. It tells Claude what the first playable version must cover.', { multiline: true })
        : text('keyJobs', 'What must a user be able to do on day one?', 'Two or three things, one per line, such as "add an item" and "tick it off". They tell Claude what the first version must cover.', { multiline: true })),
    sectionLabel('Git'),
    text('remote', 'Where is the remote git repository?', 'Optional. The URL of a repository that already exists, for example on GitHub. Claude connects it as origin and never creates one. Left blank, Claude asks you during setup.', {
      placeholder: 'git@github.com:you/project.git',
    }),
  );
}
