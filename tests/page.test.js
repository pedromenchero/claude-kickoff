import { readFileSync } from 'node:fs';

test('the page loads nothing from third parties', () => {
  const html = readFileSync('index.html', 'utf8') + readFileSync('styles.css', 'utf8');
  expect(html).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);
});
