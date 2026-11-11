// Stamp a built copy of the site with a version, so browsers never run stale files.
// Cloudflare stretches browser caching of .js/.css to hours, but index.html is always
// fetched fresh. So index.html names every file with ?v=<version>: the stylesheets and
// entry script directly, and every module import through an import map.
//
// Usage: node deploy/stamp.mjs <site-dir> <version>
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const swap = (html, from, to) => {
  if (!html.includes(from)) throw new Error(`index.html has no ${from}; not stamping.`);
  return html.replace(from, to);
};

// `files` are the module paths relative to the site root, like 'src/main.js'.
export function stampHtml(html, files, version) {
  const v = `?v=${encodeURIComponent(version)}`;
  const imports = Object.fromEntries(files.map(f => [`./${f}`, `./${f}${v}`]));
  const map = `<script type="importmap">${JSON.stringify({ imports })}</script>\n  `;
  let out = swap(html, 'href="fonts/fonts.css"', `href="fonts/fonts.css${v}"`);
  out = swap(out, 'href="styles.css"', `href="styles.css${v}"`);
  return swap(out, '<script type="module" src="src/main.js"></script>', `${map}<script type="module" src="src/main.js${v}"></script>`);
}

const walk = dir => readdirSync(dir, { withFileTypes: true })
  .flatMap(e => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dir, version] = process.argv.slice(2);
  if (!dir || !version) { console.error('Usage: node deploy/stamp.mjs <site-dir> <version>'); process.exit(2); }
  const files = walk(join(dir, 'src')).filter(f => f.endsWith('.js')).map(f => relative(dir, f).split('\\').join('/')).sort();
  const page = join(dir, 'index.html');
  writeFileSync(page, stampHtml(readFileSync(page, 'utf8'), files, version));
  console.log(`Stamped ${files.length} modules with version ${version}.`);
}
