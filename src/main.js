import { forgetSavedAnswers } from './storage.js';
import { defaultState } from './state.js';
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

// Offline support. Best effort: a page without a service worker still works online.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
