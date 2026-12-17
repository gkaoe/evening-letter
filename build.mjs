import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const file = name => new URL(name, import.meta.url);
const read = (name, encoding = 'utf8') => readFileSync(file(name), encoding);
const write = (name, value) => writeFileSync(file(name), value);
const encodeForScript = value => JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

function renderSite(data, page = 0) {
  return layout.replace('__PAGE__', () => String(page)).replace('__DATA__', () => encodeForScript(data));
}

const cryptoSource = read('src/crypto.js');
let layout = read('src/site.html')
  .replace('/*CSS*/', () => read('src/site.css'))
  .replace('/*CRYPTO*/', () => cryptoSource)
  .replace('/*APP*/', () => read('src/site.js'));
const art = {
  MOONCOVER: 'moon', MOONPHONE: 'moon-mobile', TICKET: 'ticket',
  ENDING: 'sunset', MENDING: 'sunset-mobile', STAMP_IMG: 'stamp',
};
for (const [placeholder, asset] of Object.entries(art)) {
  layout = layout.replace(placeholder, () => read('assets/' + asset + '.webp', 'base64'));
}

const sample = JSON.parse(read('src/sample.json'));
const definitions = [
  'const layout = ' + encodeForScript(layout) + ';',
  'const sample = ' + encodeForScript(sample) + ';',
  'const encodeForScript = ' + encodeForScript.toString() + ';',
  renderSite.toString(),
].join('\n');
const editor = read('src/editor.html')
  .replace('/*BUILDER*/', () => cryptoSource + '\n' + definitions)
  .replace('/*DRAFT STORAGE*/', () => read('src/draft-storage.js'));
mkdirSync(file('dist'), { recursive: true });
write('dist/index.html', renderSite(sample));
write('dist/editor.html', editor);
write('dist/worker.mjs', definitions + '\nconst editor = ' + JSON.stringify(editor) + ';\n' + read('backend/worker.js'));
console.log('已构建 dist/index.html、dist/editor.html 和 dist/worker.mjs');


