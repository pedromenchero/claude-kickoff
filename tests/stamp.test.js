import { readFileSync } from 'node:fs';
import { stampHtml } from '../deploy/stamp.mjs';

const html = readFileSync('index.html', 'utf8');
const files = ['src/main.js', 'src/state.js', 'src/ui/wizard.js'];
const out = stampHtml(html, files, 'abc123');
const importMap = () => JSON.parse(out.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]);

test('the entry script and stylesheets carry the version', () => {
  expect(out).toContain('<script type="module" src="src/main.js?v=abc123"></script>');
  expect(out).toContain('href="styles.css?v=abc123"');
  expect(out).toContain('href="fonts/fonts.css?v=abc123"');
});

test('every module is versioned through an import map, so imports skip stale copies', () => {
  expect(importMap()).toEqual({ imports: {
    './src/main.js': './src/main.js?v=abc123',
    './src/state.js': './src/state.js?v=abc123',
    './src/ui/wizard.js': './src/ui/wizard.js?v=abc123',
  } });
});

test('the import map comes before the module script', () => {
  expect(out.indexOf('type="importmap"')).toBeLessThan(out.indexOf('type="module"'));
});

test('nothing else in the page changes', () => {
  const strip = s => s.replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, '').replace(/\?v=abc123/g, '');
  expect(strip(out)).toBe(html);
});

test('a page missing an expected tag is refused rather than half stamped', () => {
  expect(() => stampHtml(html.replace('href="styles.css"', 'href="x.css"'), files, 'v')).toThrow(/styles\.css/);
});

test('deploy stamps a copy of the site before shipping it', () => {
  const sh = readFileSync('deploy/deploy.sh', 'utf8');
  expect(sh).toMatch(/node deploy\/stamp\.mjs/);
});
