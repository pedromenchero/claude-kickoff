import { forgetSavedAnswers } from './storage.js';
import { defaultState, hasAnswers } from './state.js';
import { createStore } from './store.js';
import { mountWizard } from './ui/wizard.js';

function safeLocalStorage() {
  try {
    const s = window.localStorage;
    s.getItem('kickoff:probe');
    return s;
  } catch {
    return null;
  }
}

// Every visit starts blank; a refresh clears the answers.
forgetSavedAnswers(safeLocalStorage());
const store = createStore(defaultState());
mountWizard(document.getElementById('app'), store);
// Answers live only in memory, so the browser asks before a refresh or a closed tab drops them.
window.addEventListener('beforeunload', e => { if (hasAnswers(store.get())) e.preventDefault(); });

// Offline support. Best effort: a page without a service worker still works online.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
