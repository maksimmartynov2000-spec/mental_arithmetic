// Таблица всех фраз приложения на семи языках: docs/phrases.md. Словарь берётся из index.html (<script id="l10n">).
// Запуск: node tools/phrases.js          — собрать таблицу заново (после любой правки словаря)
//         node tools/phrases.js --check  — только проверить, что таблица свежая (код выхода 1, если нет)
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'phrases.md');

function dictionary() {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const m = html.match(/<script id="l10n">([\s\S]*?)<\/script>/);
  if (!m) throw new Error('index.html: нет <script id="l10n">');
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(m[1], ctx);
  return ctx.window.L10N;
}
const cell = (v) => {
  if (v === undefined) return '**нет**';
  if (typeof v === 'object') return ['one', 'few', 'many', 'other'].filter((k) => v[k] !== undefined).map((k) => k + ': ' + v[k]).join('<br>');
  return v;
};
const esc = (s) => String(s).replace(/\|/g, '\\|').replace(/\u00a0/g, '&nbsp;').replace(/\u202f/g, '&#8239;').replace(/\u2003/g, '&emsp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function build() {
  const L = dictionary();
  const keys = Object.keys(L.dict.ru);
  const lines = [
    '# Фразы «Устного счёта» на семи языках',
    '',
    'Собрано из `index.html` командой `node tools/phrases.js` — руками не править. `{app}` — название приложения («Устный счёт», не переводится),',
    'остальное в `{…}` подставляет приложение. Варианты по числу: `one` — 1, `few` — 2–4, `many` — 5–20 (по-русски), `other` — остальное.',
    'Обращение: русский — «вы», немецкий — du, французский — tu, испанский — tú, китайский — 你.',
    '',
    '## Запись примеров',
    '',
    '| Запись | Умножение | Деление | Пример |',
    '|---|---|---|---|',
    ...L.list.map((l) => `| ${l.name} | ${L.rules[l.id].mul} | ${L.rules[l.id].div} | 7 ${L.rules[l.id].mul} 6 = 42, 84 ${L.rules[l.id].div} 4 = 21 |`),
    '',
    '## Фразы',
    '',
    '| Ключ | ' + L.list.map((l) => l.name).join(' | ') + ' |',
    '|---|' + L.list.map(() => '---').join('|') + '|',
    ...keys.map((k) => '| `' + k + '` | ' + L.ids.map((id) => esc(cell(L.dict[id][k]))).join(' | ') + ' |'),
    '',
  ];
  return lines.join('\n');
}

const text = build();
if (process.argv.includes('--check')) {
  const old = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (old !== text) { console.log('docs/phrases.md устарела — запустите node tools/phrases.js'); process.exit(1); }
  console.log('docs/phrases.md свежая');
} else {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, text);
  console.log('docs/phrases.md: ' + text.split('\n').length + ' строк');
}
