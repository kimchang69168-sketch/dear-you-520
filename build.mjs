// Run with Node. Bundle local assets into one offline-capable document.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const read = (path) => readFileSync(path, 'utf8').trim();
const data = (file, type) =>
  'data:' + type + ';base64,' + readFileSync('assets/' + file).toString('base64');
const bundle = read('src/shell.html')
  .replace('<!--art-->', () => read('src/art.svg'))
  .replace('<!--icons-->', () => read('src/icons.svg'))
  .replace('/*style*/', () => read('src/style.css') + '\n' + read('src/photos.css'))
  .replace('/*note*/', () =>
    ['puzzles', 'delivery', 'note'].map((name) => read('src/' + name + '.js')).join('\n\n'),
  )
  .replace('/*editor*/', () =>
    ['editor', 'photos', 'photo-storage', 'customize', 'inbox', 'links']
      .map((name) => read('src/' + name + '.js'))
      .join('\n\n'),
  )
  .replaceAll(/__([a-z]+)\.woff2__/g, (_, font) => data(font + '.woff2', 'font/woff2'))
  .replaceAll(/__([a-z]+)\.webp__/g, (_, animal) => data(animal + '.webp', 'image/webp'))
  .replace(
    '<!--licenses-->',
    () =>
      '<!--\n' +
      ['nunito', 'fredoka', 'pacifico']
        .map((font) => read('assets/' + font + '-LICENSE.txt'))
        .join('\n\n')
        .replaceAll('--', '—') +
      '\n-->',
  );
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', bundle + '\n');
console.log('Built dist/index.html (' + Math.round(Buffer.byteLength(bundle) / 1024) + ' KB)');

if (process.argv.includes('--vercel')) {
  // Keep Worker code and the hosting manifest outside Vercel's public directory.
  mkdirSync('public', { recursive: true });
  copyFileSync('dist/index.html', 'public/index.html');
  copyFileSync('docs/artwork/bunny.png', 'public/bunny.png');
  process.exit(0);
}

// Use the same complete HTML in the hosted Worker and the offline download.
mkdirSync('dist/server', { recursive: true });
mkdirSync('dist/.openai', { recursive: true });
writeFileSync('dist/.openai/hosting.json', read('.openai/hosting.json') + '\n');
const worker = read('worker/index.js').replace("'__APP__'", () => JSON.stringify(bundle));
writeFileSync('dist/server/index.js', worker + '\n');
