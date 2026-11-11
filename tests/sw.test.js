import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const sw = readFileSync('sw.js', 'utf8');
const SHELL = [...sw.match(/const SHELL = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);

const walk = dir => readdirSync(dir, { withFileTypes: true })
  .flatMap(e => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

test('the offline shell lists every page file', () => {
  const onDisk = ['./', 'index.html', 'styles.css', ...walk('src'), ...walk('fonts')].sort();
  expect([...SHELL].sort()).toEqual(onDisk);
});

test('sw.js loads nothing from third parties', () => {
  expect(sw).not.toMatch(/https?:\/\//);
});

test('main.js registers the service worker', () => {
  expect(readFileSync('src/main.js', 'utf8')).toMatch(/serviceWorker\.register\('sw\.js'\)/);
});

test('deploy ships sw.js', () => {
  expect(readFileSync('deploy/deploy.sh', 'utf8')).toMatch(/rsync -a --delete [^\n]*\bsw\.js\b/);
});

// Run sw.js against fakes so we can see what it asks the network for.
function loadSw() {
  const handlers = {}, fetched = [], cached = [];
  const cache = { put: async () => {}, addAll: async reqs => { cached.push(...reqs); } };
  const scope = {
    self: { addEventListener: (t, fn) => { handlers[t] = fn; }, location: { origin: 'https://kickoff.test' }, skipWaiting: async () => {}, clients: { claim: async () => {} } },
    caches: { open: async () => cache, match: async () => undefined },
    fetch: async req => { fetched.push(req); return new Response('ok'); },
    // Like a browser, resolve relative URLs against the worker's own address.
    Request: class extends Request {
      constructor(input, init) { super(typeof input === 'string' ? new URL(input, 'https://kickoff.test/sw.js') : input, init); }
    },
  };
  new Function(...Object.keys(scope), sw)(...Object.values(scope));
  return { handlers, fetched, cached };
}

test('page files are always revalidated, never taken stale from the browser cache', async () => {
  const { handlers, fetched } = loadSw();
  let done;
  handlers.fetch({ request: new Request('https://kickoff.test/src/main.js'), respondWith: p => { done = p; }, waitUntil: () => {} });
  await done;
  expect(fetched[0].url).toBe('https://kickoff.test/src/main.js');
  expect(fetched[0].cache).toBe('no-cache');
});

test('the offline copy is filled from the server, not the browser cache', async () => {
  const { handlers, cached } = loadSw();
  let done;
  handlers.install({ waitUntil: p => { done = p; } });
  await done;
  expect(cached.length).toBeGreaterThan(0);
  expect(cached.every(r => r instanceof Request && r.cache === 'reload')).toBe(true);
});
