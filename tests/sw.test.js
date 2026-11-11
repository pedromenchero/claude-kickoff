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
