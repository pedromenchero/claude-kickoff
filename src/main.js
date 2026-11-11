import { loadState, saveState } from './storage.js';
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

const storage = safeLocalStorage();
const store = createStore(loadState(storage), { save: s => saveState(storage, s) });
mountWizard(document.getElementById('app'), store);

// Offline support. Best effort: a page without a service worker still works online.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
