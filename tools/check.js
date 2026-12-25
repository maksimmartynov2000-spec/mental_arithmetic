// Проверка: вид на ширине 393 (iPhone 15) и 744 (iPad mini), светлая и тёмная тема; список файлов в sw.js;
// номер версии, старые сохранения, обновление в фоне, стёртая копия, работа без интернета, два приложения на одном адресе.
// Плюс своё для «Устного счёта»: заставка, appBusy и appScreen настоящего приложения; полировка версии 3; языки версии 4; облако версии 5.
// Запуск: node tools/check.js   (нужен Playwright; скриншоты — в .work/)
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
// Самые мелкие подписи приложения (рекорд, даты, номер версии) — 14 px (версия 3); в шаблоне порог 15.
const MIN_FONT = 14;
const WORK = path.join(ROOT, '.work');

// Что лежит в репозитории, но самому приложению не нужно. Всё остальное должно быть в списке FILES в sw.js.
const NOT_SITE = [/^sw\.js$/, /^tools\//, /(^|\/)\./, /\.md$/i, /^LICENSE/i, /^CNAME$/];

const PAGE = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const SW = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const RX_META = /(<meta name="app-build" content=")([^"]*)/, RX_BUILD = /^(const BUILD = ')([^']*)/m, RX_FILES = /^const FILES = \[([\s\S]*?)\];$/m;
const FILES = [...((SW.match(RX_FILES) || [])[1] || '').matchAll(/(['"])(.+?)\1/g)].map((m) => m[2]);

// Сайт на время проверок — в памяти: адрес → содержимое. Приложения лежат в папках, как на github.io.
const site = new Map();
let down = false; // «интернета нет»
let slow = 0;     // на сколько мс задерживать файлы, которые качает sw.js (у них ?v= в адресе)
const V = (n) => `2026-01-0${n}·${String(n).repeat(8)}`;
const putPage = (app, n) => site.set(app, PAGE.replace(RX_META, (_, a) => a + V(n)));
const putSw = (app, n, more = []) => site.set(app + 'sw.js', SW.replace(RX_BUILD, (_, a) => a + V(n)).replace(RX_FILES, () => 'const FILES = ' + JSON.stringify([...FILES, ...more]) + ';'));
const put = (app, n, more) => {
  for (const f of FILES) if (f !== './' && fs.existsSync(path.join(ROOT, f))) site.set(app + f, fs.readFileSync(path.join(ROOT, f)));
  putPage(app, n); putSw(app, n, more);
};
const TYPES = { js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', json: 'application/json', webmanifest: 'application/manifest+json', txt: 'text/plain; charset=utf-8' };
const SYNC = require('./fake-sync.js').fakeSync(); // учебный сервер облака: проверки к настоящему не обращаются
const server = http.createServer(async (req, res) => {
  if (req.url.startsWith('/v1/')) { let body = ''; req.on('data', (c) => { body += c; }); req.on('end', () => SYNC.handle(req, res, body)); return; }
  if (slow && req.url.includes('?v=')) await new Promise((r) => setTimeout(r, slow));
  if (down) { req.socket.destroy(); return; }
  const p = decodeURIComponent(req.url.split('?')[0]).replace(/\/index\.html$/, '/');
  if (!site.has(p)) { res.writeHead(404); res.end(); return; }
  // как GitHub Pages: браузеру разрешено держать файл 10 минут. В /fix/ — нельзя: иначе он откроет страницу без сети и без нашей копии
  res.writeHead(200, { 'Content-Type': TYPES[p.split('.').pop()] || 'text/html; charset=utf-8', 'Cache-Control': p.startsWith('/fix/') ? 'no-store' : 'max-age=600' });
  res.end(site.get(p));
});

let fails = 0;
const ok = (cond, what) => { console.log((cond ? '  ✓ ' : '  ✗ ') + what); if (!cond) fails++; };

(async () => {
  fs.mkdirSync(WORK, { recursive: true });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  // По умолчанию проверки идут у «нынешнего ученика»: устройство уже настроено, русский интерфейс и знаки «·» «:».
  // setup: false — чистое устройство (первый запуск на языке устройства).
  const newContext = browser.newContext.bind(browser);
  browser.newContext = async (o = {}) => {
    const { setup, ...rest } = o;
    const c = await newContext(rest);
    await c.addInitScript((u) => { window.__cloudUrl = u; }, origin + '/v1/sync'); // облако — учебное
    if (setup !== false) await c.addInitScript(() => {
      if (localStorage.getItem('ustny-schet-setup') !== null) return;
      localStorage.setItem('ustny-schet-setup', '"done"'); localStorage.setItem('ustny-schet-langUi', '"ru"'); localStorage.setItem('ustny-schet-langTask', '"ru"');
    });
    return c;
  };

  console.log('Файлы:');
  const repo = execFileSync('git', ['-c', 'core.quotePath=false', 'ls-files', '-co', '--exclude-standard', '-z'], { cwd: ROOT, encoding: 'utf8' })
    .split('\0').filter((f) => f && fs.existsSync(path.join(ROOT, f)) && !NOT_SITE.some((rx) => rx.test(f)));
  const lost = repo.filter((f) => !FILES.includes(f === 'index.html' ? './' : f));
  const extra = FILES.filter((f) => f !== './' && !repo.includes(f));
  ok(lost.length === 0, 'все файлы сайта есть в списке FILES в sw.js' + (lost.length ? ' — нет: ' + lost.join(', ') : ''));
  ok(extra.length === 0, 'в списке FILES нет лишнего' + (extra.length ? ' — лишние: ' + extra.join(', ') : ''));
  const mark = (PAGE.match(RX_META) || [])[2];
  ok(mark && mark === (SW.match(RX_BUILD) || [])[2], `метка в index.html и sw.js одна и та же (${mark})`);

  // ---------- номер версии: целое число, +1 в каждом PR, который меняет приложение ----------
  console.log('Версия:');
  const git = (...a) => { try { return execFileSync('git', ['-c', 'core.quotePath=false', ...a], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 }).trimEnd(); } catch (e) { return null; } };
  const RX_VER = /<meta name="app-version" content="([^"]*)">/;
  const verOf = (html) => Number(((html || '').match(RX_VER) || [])[1]) || 0;
  const rawVer = (PAGE.match(RX_VER) || [])[1], ver = verOf(PAGE);
  ok(/^[1-9]\d*$/.test(rawVer || ''), `номер версии — целое число (${rawVer})`);
  const base = git('merge-base', 'origin/main', 'HEAD');
  if (!base) console.log('  – сравнить с main не с чем (нет origin/main)');
  else {
    // метки и номер сами по себе — не изменение приложения
    const bare = (t) => (t || '').replace(RX_META, '$1').replace(RX_BUILD, '$1').replace(/<meta name="app-version"[^>]*>\n?/, '').trimEnd();
    const names = (git('diff', '--name-only', base) || '').split('\n').concat(repo.filter((f) => git('cat-file', '-e', base + ':' + f) === null));
    const changed = names.some((f) => f === 'index.html' || f === 'sw.js'
      ? bare(git('show', base + ':' + f)) !== bare(fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f), 'utf8') : '')
      : f && !NOT_SITE.some((rx) => rx.test(f)));
    const was = verOf(git('show', base + ':index.html')), main = verOf(git('show', 'origin/main:index.html'));
    // приложение только что создано из шаблона: в main один коммит, номер в нём — от шаблона
    const first = git('rev-list', '--count', base) === '1' && git('rev-parse', '--is-shallow-repository') === 'false';
    if (!main) ok(ver >= 1, 'в main номера ещё нет — начинаем отсчёт');
    else if (!changed) ok(ver === was, `приложение не менялось — номер прежний (${was})`);
    else if (first) ok(ver === 1, 'первый PR нового приложения — версия 1');
    else ok(ver === main + 1, `приложение изменилось — номер на 1 больше, чем в main (${main} → ${main + 1})`);
  }

  put('/', 1);
  const url = origin + '/';

  console.log('Вид:');
  for (const [name, w, h] of [['iphone15', 393, 852], ['ipadmini', 744, 1133], ['ipadmini-land', 1133, 744]]) {
    for (const scheme of ['light', 'dark']) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, deviceScaleFactor: 1, hasTouch: true, serviceWorkers: 'block' });
      const page = await ctx.newPage();
      const errs = [];
      page.on('pageerror', (e) => errs.push(String(e)));
      await page.goto(url + '?splash=0');
      await page.waitForTimeout(300);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      const small = await page.evaluate((min) => [...document.querySelectorAll('body *')].filter((el) => el.offsetParent && el.childNodes.length && parseFloat(getComputedStyle(el).fontSize) < min).length, MIN_FONT);
      ok(sw <= w, `${name} ${scheme}: нет прокрутки вбок (${sw} ≤ ${w})`);
      ok(small === 0, `${name} ${scheme}: нет текста мельче ${MIN_FONT}px`);
      ok(errs.length === 0, `${name} ${scheme}: без ошибок JS ${errs.join('; ')}`);
      await page.screenshot({ path: path.join(WORK, `${name}-${scheme}.png`), fullPage: true });
      await ctx.close();
    }
  }

  // ---------- обновление: приложение само по себе, без опоры на его содержимое ----------
  // busy и экран подменяем, чтобы проверка подходила любому приложению; страницу удлиняем, чтобы было что прокручивать
  const phone = async () => {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 } });
    await ctx.addInitScript(() => {
      window.__busy = false; window.__screen = { tab: 'первая' }; window.__restored = null;
      window.__noSplash = true; // заставка анимирует экран — здесь она не нужна (её проверяет раздел «Приложение»)
      const fix = (k, v) => Object.defineProperty(window, k, { get: () => v, set() {} });
      fix('appBusy', () => window.__busy);
      // как настоящий appScreen приложения: прокрутку возвращать, когда применился встроенный шрифт (иначе съезжает на 1 px)
      fix('appScreen', { save: () => window.__screen, restore: (s) => { window.__restored = s; return document.fonts.ready; } });
      document.addEventListener('readystatechange', () => { document.documentElement.style.minHeight = '4000px'; });
      new MutationObserver((_, o) => {
        if (!document.body) return;
        window.__early = window.appUpdated; // каким был признак, пока на экране ещё ничего нет
        document.body.style.minHeight = '4000px'; o.disconnect();
      }).observe(document, { childList: true, subtree: true });
    });
    return ctx;
  };
  const open = async (ctx, addr) => {
    const page = await ctx.newPage();
    await page.goto(origin + addr);
    await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(200);
    await page.evaluate(() => { window.__same = true; }); // пропадёт, если страница перезагрузится
    return page;
  };
  const build = (page) => page.evaluate(() => window.__upd.build);
  const found = (page) => page.evaluate(() => window.__upd.found);
  const same = (page) => page.evaluate(() => window.__same === true);
  const caches_ = (page) => page.evaluate(async () => (await caches.keys()).sort());
  const check = (page) => page.evaluate(() => window.__upd.check());
  const till = (page, key, v) => page.waitForFunction(([k, v]) => window.__upd && window.__upd[k] === v, [key, v], { timeout: 6000 }).then(() => true, () => false);
  const vis = async (page, state) => {
    await page.evaluate((s) => {
      Object.defineProperty(document, 'visibilityState', { get: () => s, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state).catch(() => {}); // страница могла уже уйти на новую версию
    await page.waitForTimeout(1000);
  };
  const saved = (page) => page.evaluate(() => Object.keys(localStorage).sort());
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const updated = async (page, v) => eq(await page.evaluate(() => [window.__early, window.appUpdated]), [v, v]); // и до первого экрана, и потом

  console.log('Старые сохранения:');
  put('/saves/', 1);
  for (const s of JSON.parse(fs.readFileSync(path.join(__dirname, 'saves.json'), 'utf8'))) {
    const c = await browser.newContext({ viewport: { width: 393, height: 852 }, serviceWorkers: 'block', setup: false }); // как у ученика: по сохранениям
    // «данные» — ключи localStorage как есть (у приложения свой ключ ustny-schet-v1); переименуют его — прогресс у людей пропадёт, и проверка это покажет
    await c.addInitScript((d) => { for (const k in d) localStorage.setItem(k, JSON.stringify(d[k])); }, s['данные']);
    const p = await c.newPage(), bad = [];
    p.on('pageerror', (e) => bad.push(String(e)));
    await p.goto(origin + '/saves/?splash=0');
    await p.waitForTimeout(300);
    for (const [sel, want] of Object.entries(s['видно'])) {
      const got = await p.evaluate((q) => { const el = document.querySelector(q); return el && (el.matches('input, textarea, select') ? el.value : el.textContent.trim()); }, sel);
      if (got !== want) bad.push(`${sel}: «${got}» вместо «${want}»`);
    }
    ok(bad.length === 0, s['что'] + (bad.length ? ' — ' + bad.join('; ') : ''));
    await c.close();
  }

  console.log('Приложение:');
  put('/app/', 1);
  {
    const c = await browser.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true });
    const p = await c.newPage(), bad = [];
    p.on('pageerror', (e) => bad.push(String(e)));
    await p.goto(origin + '/app/');
    await p.waitForTimeout(500);
    ok(await p.evaluate(() => !!document.getElementById('splash') && window.appBusy() === true), 'обычный запуск — заставка есть, appBusy: true');
    ok(await p.evaluate(() => /^(round|pair|almost|split|divide|ten)$/.test(window.__splash.scene())), 'заставка показывает одну из шести сцен');
    await p.goto(origin + '/app/?splash=0');
    await p.waitForTimeout(300);
    ok(await p.evaluate(() => window.appBusy() === false), 'главный экран — appBusy: false');
    await p.click('#tiles [data-t="add"]');
    ok(await p.evaluate(() => window.appBusy() === true), 'решают карточку — appBusy: true, обновление ждёт');
    await p.click('#quit');
    ok(await p.evaluate(() => window.appBusy() === true), 'открыто окно «Прервать карточку?» — appBusy: true');
    await p.click('#mYes');
    await p.click('#seg [data-n="5"]'); await p.click('#tiles [data-t="add"]');
    for (let j = 0; j < 5; j++) { await p.click('[data-k="1"]'); await p.click('#go'); }
    ok(await p.evaluate(() => window.appBusy() === false && document.getElementById('result').classList.contains('on')), 'карточка решена — appBusy: false, на экране результат');
    await p.click('.rtabs [data-m="err"]');
    const saved = await p.evaluate(() => window.appScreen.save());
    await p.click('#toHome');
    await p.evaluate((b) => window.appScreen.restore(b), saved);
    ok(await p.evaluate(() => document.getElementById('result').classList.contains('on') && document.querySelector('.rtabs .on').dataset.m === 'err'), 'appScreen: результат карточки и вкладка «Ошибки» вернулись');
    await p.click('#toHome'); await p.click('#toHist');
    const h = await p.evaluate(() => window.appScreen.save());
    await p.click('#histBack');
    await p.evaluate((b) => window.appScreen.restore(b), h);
    ok(await p.evaluate(() => document.getElementById('hist').classList.contains('on')), 'appScreen: история вернулась');
    await p.evaluate(() => window.appScreen.restore({ s: 'что-то новое', tab: 7 }));
    ok(await p.evaluate(() => document.getElementById('hist').classList.contains('on')), 'appScreen: незнакомый экран пропускается');
    ok(bad.length === 0, 'без ошибок JS ' + bad.join('; '));
    await c.close();
  }

  console.log('Полировка (версия 3):');
  put('/v3/', 1);
  {
    const errs = [];
    const mk = async (vp, more = {}) => {
      const c = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true, deviceScaleFactor: 1, serviceWorkers: 'block', ...more });
      const p = await c.newPage();
      p.on('pageerror', (e) => errs.push(String(e)));
      await p.goto(origin + '/v3/?splash=0');
      await p.waitForTimeout(250);
      return { c, p };
    };
    const scr = (p) => p.evaluate(() => (document.querySelector('.screen.on') || {}).id);
    // карточка на len примеров касаниями; ответ всегда «1» (верность не важна)
    const playTaps = async (p, len) => {
      await p.tap(`#seg [data-n="${len}"]`); await p.tap('#tiles [data-t="add"]');
      for (let i = 0; i < len; i++) { await p.tap('[data-k="1"]'); await p.tap('#go'); }
      await p.waitForTimeout(400);
    };
    const contrast = (p, sel, bgSel) => p.evaluate(([sel, bgSel]) => {
      const rgb = (c) => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
      const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const el = document.querySelector(sel), bg = document.querySelector(bgSel || sel);
      if (!el || !bg) return 0;
      const a = lum(rgb(getComputedStyle(el).color)), b = lum(rgb(getComputedStyle(bg).backgroundColor));
      return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100;
    }, [sel, bgSel]);

    // E1: касание, которым закончили карточку, не нажимает «Ещё раз» под пальцем
    for (const [w, h] of [[430, 932], [834, 1194], [1194, 834]]) {
      const res = [];
      for (const len of [5, 10, 30]) {
        const { c, p } = await mk({ width: w, height: h });
        await playTaps(p, len);
        const s1 = await scr(p);
        let s2 = '—';
        if (s1 === 'result') { await p.tap('#again'); await p.waitForTimeout(200); s2 = await scr(p); }
        res.push(len + ':' + s1 + (s1 === 'result' ? '→' + s2 : ''));
        await c.close();
      }
      ok(res.every((r) => r.endsWith('result→run')), `${w}×${h}: после последнего «→» виден результат, а новое касание «Ещё раз» работает (${res.join(', ')})`);
    }
    {
      const { c, p } = await mk({ width: 1440, height: 900 }, { hasTouch: false, isMobile: false });
      await p.click('#seg [data-n="5"]'); await p.click('#tiles [data-t="add"]');
      for (let i = 0; i < 5; i++) { await p.click('[data-k="1"]'); await p.click('#go'); }
      await p.waitForTimeout(300);
      ok(await scr(p) === 'result', 'компьютер, мышь: после последнего «→» виден результат');
      await c.close();
    }

    // E1 + п. 6: Enter с клавиатуры, удержание Enter, Enter и Esc на результате
    {
      const { c, p } = await mk({ width: 834, height: 1194 });
      await p.tap('#seg [data-n="5"]'); await p.tap('#tiles [data-t="add"]');
      for (let i = 0; i < 4; i++) { await p.keyboard.press('1'); await p.keyboard.press('Enter'); }
      await p.keyboard.press('1'); await p.keyboard.down('Enter');
      for (let i = 0; i < 6; i++) await p.keyboard.down('Enter'); // автоповтор при удержании
      await p.waitForTimeout(200);
      ok(await scr(p) === 'result', 'карточку закончили Enter и держат его — остаётся результат, новая карточка не началась');
      await p.keyboard.up('Enter');
      const was = await scr(p);
      await p.keyboard.press('Enter'); await p.waitForTimeout(200);
      ok(was === 'result' && await scr(p) === 'run', 'на результате новое нажатие Enter — «Ещё раз»');
      await p.goto(origin + '/v3/?splash=0'); await p.waitForTimeout(250);
      await p.tap('#tiles [data-t="add"]');
      for (let i = 0; i < 5; i++) { await p.keyboard.press('1'); await p.keyboard.press('Enter'); }
      await p.waitForTimeout(200);
      const was2 = await scr(p);
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      ok(was2 === 'result' && await scr(p) === 'home', 'на результате Esc — «К выбору»');
      await p.evaluate(() => { const v = document.getElementById('veil'); if (v.classList.contains('on')) document.getElementById('mYes').click(); });
      if (await scr(p) !== 'home') { await p.goto(origin + '/v3/?splash=0'); await p.waitForTimeout(250); }
      await p.tap('#toHist'); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      ok(await scr(p) === 'home', 'в истории Esc — «Назад»');
      await c.close();
    }

    // E2: телефон боком — пример и вся клавиатура без прокрутки
    for (const [w, h] of [[852, 393], [932, 430], [568, 320]]) {
      const { c, p } = await mk({ width: w, height: h });
      await p.tap('#tiles [data-t="add"]'); await p.waitForTimeout(250);
      const r = await p.evaluate(() => {
        const b = (q) => document.querySelector(q).getBoundingClientRect();
        const keys = [...document.querySelectorAll('.k')].map((k) => k.getBoundingClientRect());
        return { vh: innerHeight, vw: innerWidth, doc: document.documentElement.scrollHeight, expr: b('#expr').bottom, ans: b('#ans').bottom, keys: Math.max(...keys.map((k) => k.bottom)), keyH: Math.min(...keys.map((k) => k.height)), right: Math.max(...keys.map((k) => k.right)) };
      });
      ok(r.doc <= r.vh + 1 && r.keys <= r.vh && r.ans <= r.vh && r.right <= r.vw && r.keyH >= 44, `${w}×${h} боком: пример, ответ и клавиатура на экране без прокрутки (низ клавиш ${Math.round(r.keys)} ≤ ${r.vh}, клавиша ${Math.round(r.keyH)} px)`);
      await c.close();
    }

    // п. 1 и 5: на 320 px подписи и числа в одну строку, весь текст не мельче 14 px, серый темнее
    {
      const { c, p } = await mk({ width: 320, height: 568 });
      const lines = (sels) => p.evaluate((sels) => {
        const bad = [];
        for (const q of sels) for (const el of document.querySelectorAll(q)) {
          if (!el.offsetParent) continue;
          const r = document.createRange(); r.selectNodeContents(el);
          const rects = [...r.getClientRects()].filter((x) => x.width > 0).sort((a, b) => a.top - b.top);
          let n = 0, bottom = -1e9;
          for (const x of rects) { if (x.top >= bottom - 2) { n++; bottom = x.bottom; } else bottom = Math.max(bottom, x.bottom); }
          if (n > 1) bad.push(q + ' «' + el.textContent.trim().slice(0, 24) + '»');
        }
        return bad;
      }, sels);
      const tiny = () => p.evaluate((min) => [...document.querySelectorAll('.screen.on *, .veil.on *')].filter((el) => el.offsetParent && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < min).map((el) => el.className || el.tagName), 14);
      const bad = [], small = [];
      bad.push(...await lines(['#home .head h1', '.linkbtn', '.lenbox .cap', '.seg button', '.tile b', '.rec strong', '.rec em', '.foot'])); small.push(...await tiny());
      await p.tap('#seg [data-n="10"]'); await p.tap('#tiles [data-t="mix"]');
      bad.push(...await lines(['.prog .lbl', '.clock', '#expr'])); small.push(...await tiny());
      for (let i = 0; i < 10; i++) { await p.tap('[data-k="1"]'); await p.tap('#go'); }
      await p.waitForTimeout(400);
      bad.push(...await lines(['.rhead', '.stat span', '.stat strong', '.badge', '.rtabs button', '.erow span', '.btn'])); small.push(...await tiny());
      await p.tap('#toHome'); await p.tap('#toHist');
      bad.push(...await lines(['.hrow b', '.hrow small', '.hrow .s', '.danger'])); // в .hrow .t время и среднее — две строки нарочно, каждая в одну small.push(...await tiny());
      ok(bad.length === 0, '320 px: подписи и числа не переносятся' + (bad.length ? ' — ' + [...new Set(bad)].join('; ') : ''));
      ok(small.length === 0, 'на всех экранах текст не мельче 14 px' + (small.length ? ' — ' + [...new Set(small)].join(', ') : ''));
      const cm = await contrast(p, '.hrow small', 'body');
      ok(cm >= 5.5, `серые подписи темнее: контраст с фоном ${cm} ≥ 5,5`);
      await c.close();
    }

    // п. 2: iPad и компьютер — колонка шире, пример и клавиатура одной группой, клавиши крупнее
    for (const [w, h, more] of [[834, 1194, {}], [1440, 900, { hasTouch: false, isMobile: false }]]) {
      const { c, p } = await mk({ width: w, height: h }, more);
      await p.click('#tiles [data-t="add"]'); await p.waitForTimeout(250);
      const r = await p.evaluate(() => {
        const b = (q) => document.querySelector(q).getBoundingClientRect();
        return { vh: innerHeight, app: b('.app').width, gap: b('#pad').top - b('#ans').bottom, key: b('.k').height, expr: parseFloat(getComputedStyle(document.getElementById('expr')).fontSize), padB: b('#pad').bottom };
      });
      ok(r.app >= 600 && r.gap <= 0.12 * r.vh && r.key >= 80 && r.expr >= 80 && r.padB <= r.vh, `${w}×${h}: колонка ${Math.round(r.app)} px, между ответом и клавиатурой ${Math.round(r.gap)} px, клавиша ${Math.round(r.key)} px, пример ${r.expr} px`);
      await c.close();
    }

    // п. 3, 4, 7: переходы, момент результата, отклик клавиш; время карточки — как раньше
    {
      const { c, p } = await mk({ width: 393, height: 852 });
      await p.tap('#toHist');
      ok(await p.evaluate(() => document.getElementById('hist').getAnimations().length > 0), 'экран истории появляется мягко');
      await p.tap('#histBack');
      await p.tap('#seg [data-n="5"]');
      ok(await p.evaluate(() => document.getElementById('home').getAnimations().length === 0), 'выбор длины карточки главный экран не «перезапускает»');
      const t0 = await p.evaluate(() => performance.now());
      await p.tap('#tiles [data-t="add"]');
      ok(await p.evaluate(() => document.getElementById('run').getAnimations().length === 0), 'экран решения — без перехода, время идёт с первого кадра');
      await p.evaluate(() => { const k = document.querySelector('[data-k="1"]'); k.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); window.__ans = document.getElementById('ansText').textContent; });
      ok(await p.evaluate(() => window.__ans === '1'), 'цифра появляется сразу по касанию');
      await p.waitForTimeout(100);
      ok(await p.evaluate(() => document.querySelector('[data-k="1"]').classList.contains('down')), 'нажатая клавиша видна дольше (≥ 100 мс)');
      await p.waitForTimeout(1300);
      await p.tap('#go');
      for (let i = 0; i < 4; i++) { await p.tap('[data-k="1"]'); await p.tap('#go'); }
      const t1 = await p.evaluate(() => performance.now());
      const ms = await p.evaluate(() => JSON.parse(localStorage.getItem('ustny-schet-v1')).hist[0].ms);
      ok(ms <= t1 - t0 + 30 && ms >= t1 - t0 - 400, `время карточки считается как раньше (${ms} мс, касания заняли ${Math.round(t1 - t0)} мс)`);
      await p.waitForTimeout(50);
      ok(await p.evaluate(() => document.querySelector('#result .stat').getAnimations().length > 0 && document.querySelector('#resBadge').getAnimations().length > 0), 'результат появляется по очереди: итог, плашка, разбор');
      const cb = await contrast(p, '#resBadge');
      ok(cb >= 4.5, `плашка «Новый рекорд!» читается: контраст ${cb} ≥ 4,5`);
      await c.close();
    }
    {
      const { c, p } = await mk({ width: 393, height: 852 }, { reducedMotion: 'reduce' });
      await p.tap('#toHist'); await p.waitForTimeout(50);
      const a1 = await p.evaluate(() => document.getElementById('hist').getAnimations().length);
      await p.tap('#histBack'); await p.tap('#seg [data-n="5"]'); await p.tap('#tiles [data-t="add"]');
      for (let i = 0; i < 5; i++) { await p.tap('[data-k="1"]'); await p.tap('#go'); }
      await p.waitForTimeout(50);
      const a2 = await p.evaluate(() => document.querySelectorAll('#result *').length && [...document.querySelectorAll('#result, #result *')].reduce((n, el) => n + el.getAnimations().length, 0));
      ok(a1 === 0 && a2 === 0, '«уменьшение движения» — без переходов и появления результата');
      await c.close();
    }
    ok(errs.length === 0, 'без ошибок JS ' + errs.join('; '));
  }

  console.log('Языки (версия 4):');
  put('/v4/', 1);
  {
    const errs = [];
    const LANGS = ['ru', 'en-GB', 'en-US', 'de', 'fr', 'es', 'zh'];
    const SIGN = { ru: ['·', ':'], 'en-GB': ['×', '÷'], 'en-US': ['×', '÷'], de: ['·', ':'], fr: ['×', '÷'], es: ['·', ':'], zh: ['×', '÷'] };
    // ui, task — выбранные языки; с ними устройство «уже настроено»
    const mk = async (vp, ui, task, more = {}, q = '?splash=0') => {
      const c = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true, deviceScaleFactor: 1, serviceWorkers: 'block', setup: false, ...more });
      if (ui) await c.addInitScript(([ui, task]) => {
        if (localStorage.getItem('ustny-schet-setup') !== null) return;
        localStorage.setItem('ustny-schet-setup', '"done"'); localStorage.setItem('ustny-schet-langUi', JSON.stringify(ui)); localStorage.setItem('ustny-schet-langTask', JSON.stringify(task));
      }, [ui, task]);
      const p = await c.newPage();
      p.on('pageerror', (e) => errs.push(String(e)));
      await p.goto(origin + '/v4/' + q);
      await p.waitForTimeout(250);
      return { c, p };
    };
    const scr = (p) => p.evaluate(() => (document.querySelector('.screen.on') || {}).id);
    const missing = (p) => p.evaluate(() => window.L10N.missing.slice());
    // видимый текст, подписи для чтения с экрана и заголовок вкладки: кириллицы нет, если интерфейс не русский (название тоже переведено)
    const cyr = (p) => p.evaluate(() => {
      // названия языков на кнопках выбора — на самих языках («Русский»), их не считаем
      const t = [...document.querySelectorAll('.screen.on, .veil.on, #lsheet:not([hidden]), #splash')].map((e) => { const x = e.cloneNode(true); x.querySelectorAll('.lang b').forEach((b) => b.remove()); document.body.appendChild(x); const s = x.innerText; x.remove(); return s; }).join('\n');
      const a = [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).join('\n');
      const m = [...document.querySelectorAll('meta[name="apple-mobile-web-app-title"], meta[name="application-name"]')].map((e) => e.content).join('\n');
      return ((t + '\n' + a + '\n' + document.title + '\n' + m).match(/[А-Яа-яЁё]+/g) || []).slice(0, 5);
    });
    const hscroll = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const play = async (p, len, t = 'mix', wrongEvery = 3) => {
      await p.tap(`#seg [data-n="${len}"]`); await p.tap(`#tiles [data-t="${t}"]`);
      for (let i = 0; i < len; i++) {
        const v = await p.evaluate(() => { const m = document.getElementById('expr').textContent.match(/(\d+) (\S) (\d+)/); const a = +m[1], b = +m[3], o = m[2]; return o === '+' ? a + b : o === '−' ? a - b : /[·×]/.test(o) ? a * b : a / b; });
        for (const ch of String(wrongEvery && i % wrongEvery === 1 ? v + 1 : v)) await p.tap(`[data-k="${ch}"]`);
        await p.tap('#go');
      }
      await p.waitForTimeout(450);
    };
    const shots = async (p, name) => p.screenshot({ path: path.join(WORK, 'v4-' + name + '.png') });

    // все экраны на семи языках интерфейса (запись — своей страны)
    for (const id of LANGS) {
      const { c, p } = await mk({ width: 393, height: 852 }, id, id);
      const bad = [];
      const look = async (what) => {
        const m = await missing(p); if (m.length) bad.push(what + ': нет перевода ' + m.join(', '));
        if (id !== 'ru') { const r = await cyr(p); if (r.length) bad.push(what + ': по-русски «' + r.join(' ') + '»'); }
        if (await hscroll(p) > 0) bad.push(what + ': прокрутка вбок');
        await shots(p, id + '-' + what);
      };
      await look('home');
      const NAME = { ru: ['Устный счёт', 'Счёт'], 'en-GB': ['Mental Maths', 'Mental Maths'], 'en-US': ['Mental Math', 'Mental Math'], de: ['Kopfrechnen', 'Kopfrechnen'], fr: ['Calcul mental', 'Calcul mental'], es: ['Cálculo mental', 'Cálculo mental'], zh: ['心算', '心算'] }[id];
      const nm = await p.evaluate(() => [document.getElementById('appTitle').textContent, document.title, document.querySelector('meta[name="apple-mobile-web-app-title"]').content, document.querySelector('meta[name="application-name"]').content]);
      if (nm[0] !== NAME[0] || !nm[1].startsWith(NAME[0]) || nm[2] !== NAME[1] || nm[3] !== NAME[1]) bad.push('название: ' + nm.join(' / '));
      await p.tap('#tiles [data-t="mul"]'); await p.waitForTimeout(250);
      const ex = await p.textContent('#expr');
      if (!ex.includes(' ' + SIGN[id][0] + ' ')) bad.push('знак умножения в «' + ex + '»');
      await look('run');
      await p.tap('#quit'); await p.waitForTimeout(150); await look('quit'); await p.tap('#mYes');
      await play(p, 10);
      await look('result');
      await p.tap('.rtabs [data-m="err"]'); await look('errors');
      const rows = await p.evaluate(() => [...document.querySelectorAll('.erow span:nth-child(2)')].map((e) => e.textContent).join(' '));
      if (/[·×]/.test(rows) && !rows.includes(SIGN[id][0])) bad.push('в разборе не тот знак: ' + rows.slice(0, 40));
      await p.tap('#toHome'); await p.tap('#toHist'); await p.waitForTimeout(250); await look('hist');
      await p.tap('.hrow.open'); await p.waitForTimeout(250); await look('hist-item');
      await p.tap('#toHome'); await p.tap('#clearBtn'); await look('clear'); await p.tap('#mNo');
      await p.tap('#histBack'); await p.tap('#toMe'); await p.waitForTimeout(250); await p.tap('[data-act="settings"]'); await p.waitForTimeout(300); await look('langs');
      await p.tap('[data-act="install"]'); await p.waitForTimeout(250);
      const it = await p.evaluate(() => document.querySelector('#lsheet h2').textContent);
      if (!it.includes(NAME[0])) bad.push('установка: «' + it + '»');
      await look('install');
      await c.close();
      const sp = await mk({ width: 393, height: 852 }, id, id, {}, '?scene=5');
      await sp.p.waitForTimeout(8300);
      const spx = await sp.p.evaluate(() => [...document.querySelectorAll('#spEx text')].map((t) => t.textContent).join(' '));
      const st = await sp.p.evaluate(() => [document.getElementById('spTitle').textContent, document.getElementById('spSub').textContent, document.getElementById('splash').getAttribute('aria-label')]);
      const NAME0 = { ru: 'Устный счёт', 'en-GB': 'Mental Maths', 'en-US': 'Mental Math', de: 'Kopfrechnen', fr: 'Calcul mental', es: 'Cálculo mental', zh: '心算' }[id];
      if (st[0] !== NAME0 || !st[2].includes(NAME0)) bad.push('заставка: название «' + st[0] + '», «' + st[2] + '»');
      // подпись под названием его не повторяет: ни одного общего слова (китайский — ни одного общего знака)
      const words = (x) => (id === 'zh' ? [...x] : x.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length > 3));
      const rep2 = words(st[0]).filter((w) => words(st[1]).some((v) => v === w || v.startsWith(w) || w.startsWith(v)));
      if (rep2.length) bad.push('заставка: подпись повторяет название «' + rep2.join(' ') + '»');
      if (!spx.includes(SIGN[id][1])) bad.push('заставка: нет знака деления ' + SIGN[id][1]);
      const m = await missing(sp.p); if (m.length) bad.push('заставка: нет перевода ' + m.join(', '));
      if (id !== 'ru') { const r = await cyr(sp.p); if (r.length) bad.push('заставка: по-русски «' + r.join(' ') + '»'); }
      await sp.p.screenshot({ path: path.join(WORK, 'v4-' + id + '-splash.png') });
      await sp.c.close();
      ok(bad.length === 0, `${id}: все экраны переведены, знаки ${SIGN[id].join(' ')}, без прокрутки вбок` + (bad.length ? ' — ' + bad.join('; ') : ''));
    }

    // 49 пар «интерфейс × запись»: знаки в примере, на плитках и в разборе, без пропусков в словаре
    {
      const bad = [];
      for (const ui of LANGS) for (const task of LANGS) {
        const { c, p } = await mk({ width: 393, height: 852 }, ui, task);
        const g = await p.evaluate(() => [...document.querySelectorAll('.glyph')].map((e) => e.textContent).join(''));
        if (!g.includes(SIGN[task][0]) || !g.includes(SIGN[task][1])) bad.push(ui + '/' + task + ' плитки «' + g + '»');
        await p.tap('#tiles [data-t="div"]'); await p.waitForTimeout(100);
        const ex = await p.textContent('#expr');
        if (!ex.includes(' ' + SIGN[task][1] + ' ')) bad.push(ui + '/' + task + ' «' + ex + '»');
        const m = await missing(p); if (m.length) bad.push(ui + '/' + task + ' нет ' + m.join(','));
        await c.close();
      }
      ok(bad.length === 0, '49 пар интерфейс × запись: знаки верные, словарь полный' + (bad.length ? ' — ' + bad.slice(0, 6).join('; ') : ''));
    }

    // 320 px, телефон боком, iPad — на всех языках
    {
      const lines = (p, sels) => p.evaluate((sels) => {
        const bad = [];
        for (const q of sels) for (const el of document.querySelectorAll(q)) {
          if (!el.offsetParent) continue;
          const r = document.createRange(); r.selectNodeContents(el);
          const rects = [...r.getClientRects()].filter((x) => x.width > 0).sort((a, b) => a.top - b.top);
          let n = 0, bottom = -1e9;
          for (const x of rects) { if (x.top >= bottom - 2) { n++; bottom = x.bottom; } else bottom = Math.max(bottom, x.bottom); }
          if (n > 1) bad.push(q + ' «' + el.textContent.trim().slice(0, 30) + '»');
        }
        return bad;
      }, sels);
      const tiny = (p) => p.evaluate(() => [...document.querySelectorAll('.screen.on *, #lsheet *')].filter((el) => el.offsetParent && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < 14).map((el) => el.className || el.tagName));
      for (const id of LANGS) {
        const { c, p } = await mk({ width: 320, height: 568 }, id, id);
        const bad = [];
        bad.push(...await lines(p, ['#home .head h1', '.linkbtn', '.lenbox .cap', '.seg button', '.tile b', '.rec strong', '.rec em', '.foot']));
        bad.push(...await tiny(p));
        await play(p, 10);
        bad.push(...await lines(p, ['.rhead', '.stat strong', '.stat.wide span', '.badge', '.rtabs button', '.erow span', '.btn']));
        await p.tap('#toHome'); await p.tap('#toHist'); await p.waitForTimeout(250);
        bad.push(...await lines(p, ['.hrow b', '.hrow small', '.hrow .s', '.head .linkbtn', '.danger']));
        await p.tap('#histBack'); await p.tap('#toMe'); await p.waitForTimeout(250); await p.tap('[data-act="settings"]'); await p.waitForTimeout(300);
        bad.push(...await lines(p, ['.lang b', '.lang small', '.lg h3', '.sh-in h2']));
        if (await hscroll(p) > 0) bad.push('прокрутка вбок');
        await shots(p, id + '-320-langs');
        ok(bad.length === 0, `320 px, ${id}: подписи, числа и кнопки языков в одну строку, текст не мельче 14 px` + (bad.length ? ' — ' + [...new Set(bad)].join('; ') : ''));
        await c.close();
      }
      for (const [w, h, name] of [[852, 393, 'боком'], [568, 320, 'маленький боком'], [834, 1194, 'iPad']]) {
        const bad = [];
        for (const id of LANGS) {
          const { c, p } = await mk({ width: w, height: h }, id, id);
          if (await hscroll(p) > 0) bad.push(id + ' главный: прокрутка вбок');
          await p.tap('#tiles [data-t="mul"]'); await p.waitForTimeout(250);
          const r = await p.evaluate(() => ({ vh: innerHeight, doc: document.documentElement.scrollHeight, keys: Math.max(...[...document.querySelectorAll('.k')].map((k) => k.getBoundingClientRect().bottom)), lbl: document.querySelector('.prog .lbl').scrollWidth - document.querySelector('.prog .lbl').clientWidth }));
          if (r.doc > r.vh + 1 || r.keys > r.vh) bad.push(id + ' решение не помещается');
          if (r.lbl > 0) bad.push(id + ' название над полосой не влезает');
          if (id === 'de' || id === 'zh') await shots(p, id + '-' + w + 'x' + h + '-run');
          await c.close();
        }
        ok(bad.length === 0, `${name} (${w}×${h}): на всех языках главный экран без прокрутки вбок, решение помещается` + (bad.length ? ' — ' + bad.join('; ') : ''));
      }
    }

    // первый запуск на чистом устройстве: язык устройства → выбор языков → установка → главный экран
    {
      const want = { 'de-DE': 'de', 'fr-FR': 'fr', 'en-US': 'en-US', 'en-AU': 'en-GB', 'es-MX': 'es', 'zh-CN': 'zh', 'ru-RU': 'ru', 'ja-JP': 'en-GB' };
      const bad = [];
      for (const [loc, id] of Object.entries(want)) {
        const { c, p } = await mk({ width: 393, height: 852 }, null, null, { locale: loc });
        const r = await p.evaluate(() => ({ ui: LANG.ui, task: LANG.task, sheet: !document.getElementById('lsheet').hidden, lang: document.documentElement.lang }));
        if (r.ui !== id || r.task !== id || !r.sheet) bad.push(loc + ' → ' + JSON.stringify(r));
        await c.close();
      }
      ok(bad.length === 0, 'первый запуск — на языке устройства (незнакомый — English (UK)), сразу окно выбора языков' + (bad.length ? ' — ' + bad.join('; ') : ''));
      const { c, p } = await mk({ width: 393, height: 852 }, null, null, { locale: 'de-DE' }, '');
      await p.waitForTimeout(2500);
      ok(await p.evaluate(() => !!document.getElementById('splash') && document.getElementById('lsheet').hidden), 'на чистом устройстве сначала заставка, окно языков — после неё');
      await p.waitForTimeout(8500);
      ok(await p.evaluate(() => !document.getElementById('splash') && !document.getElementById('lsheet').hidden && document.querySelector('#lsheet h2').textContent === 'Wähle deine Sprachen' && window.appBusy() === true), 'после заставки — «Wähle deine Sprachen», обновление ждёт (appBusy)');
      await shots(p, 'first-1-lang');
      await p.tap('[data-which="ui"][data-lang="es"]'); await p.tap('[data-which="task"][data-lang="fr"]');
      ok(await p.evaluate(() => localStorage.getItem('ustny-schet-langUi') === null && document.querySelector('#lsheet h2').textContent === 'Elige tus idiomas'), 'выбор сразу виден, а записывается только по «Дальше»');
      await p.tap('[data-act="langnext"]'); await p.waitForTimeout(300);
      ok(await p.evaluate(() => !document.getElementById('lsheet').hidden && /Añade/.test(document.querySelector('#lsheet h2').textContent) && document.querySelectorAll('#lsheet .steps li').length > 0), '«Siguiente» — подсказка про установку на экран, по-испански');
      await shots(p, 'first-2-install');
      await p.tap('[data-act="instnext"]'); await p.waitForTimeout(300);
      ok(await p.evaluate(() => /código personal/i.test(document.querySelector('#lsheet h2').textContent)), '«Más tarde» — дальше личный код, по-испански');
      await p.tap('[data-act="nocode"]'); await p.waitForTimeout(200); await p.fill('#inName', 'Ana'); await p.tap('[data-act="named"]'); await p.waitForTimeout(300);
      const st = await p.evaluate(() => ({ s: localStorage.getItem('ustny-schet-setup'), ui: localStorage.getItem('ustny-schet-langUi'), t: localStorage.getItem('ustny-schet-langTask'), hist: document.getElementById('toHist').textContent, g: document.querySelector('#tiles [data-t="mul"] .glyph').textContent, busy: window.appBusy() }));
      ok(st.s === '"done"' && st.ui === '"es"' && st.t === '"fr"' && st.hist === 'Historial' && st.g === '×' && st.busy === false, '«Sin código» → имя → главный экран по-испански, знаки — французские, выбор сохранён');
      await shots(p, 'first-3-home');
      await p.goto(origin + '/v4/?splash=0'); await p.waitForTimeout(250);
      ok(await p.evaluate(() => document.getElementById('lsheet').hidden && LANG.ui === 'es'), 'следующий запуск — без экранов первого запуска');
      await c.close();
    }

    // нынешний ученик (версия 3, есть рекорды и история): ничего не меняется, тексты буква в букву
    {
      // часы закреплены: иначе «сегодня, 14:39» в двух прогонах может разойтись на минуту
      const T0 = Date.UTC(2026, 11, 24, 6, 30, 0);
      const old = { len: 10, rec: { 'add:10': { ok: 9, ms: 61234 } }, hist: [{ t: 'add', n: 10, ms: 61234, ok: 9, at: T0 - 3600e3, items: [[23, '+', 48, 71, 71], [37, '+', 45, 82, 81], [84, ':', 4, 21, 21], [6, '·', 7, 42, 42]] }] };
      const V3 = git('show', '4d65e69:index.html');
      if (!V3) console.log('  – сравнить с версией 3 не с чем (нет коммита 4d65e69)');
      else {
        site.set('/v3base/', V3);
        const texts = async (addr) => {
          const c = await browser.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', setup: false, locale: 'en-US' });
          await c.addInitScript(([d, T0]) => {
            if (!localStorage.getItem('ustny-schet-v1')) localStorage.setItem('ustny-schet-v1', JSON.stringify(d));
            let s = 7; Math.random = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
            const D = Date;
            window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(T0); } static now() { return T0; } };
            // время карточки тоже закреплено: касания в двух прогонах идут с разной скоростью
            let pn = 1000; performance.now = () => (pn += 37);
          }, [old, T0]);
          const p = await c.newPage();
          await p.goto(origin + addr + '?splash=0'); await p.waitForTimeout(300);
          const out = [];
          const grab = async (n) => out.push(n + ': ' + (await p.evaluate(() => [document.title, document.documentElement.lang, document.querySelector('.screen.on').innerText, document.getElementById('veil').innerText,
            [...document.querySelectorAll('[aria-label]')].filter((e) => !e.closest('#lsheet') && e.id !== 'toLang' && e.id !== 'toMe').map((e) => e.getAttribute('aria-label')).join('|')].join('\n'))).replace(/Версия\s*\d+/, 'Версия N'));
          await grab('главный');
          await p.tap('#tiles [data-t="mix"]'); await p.waitForTimeout(250); await grab('решение');
          await p.tap('#quit'); await p.waitForTimeout(150); await grab('окно'); await p.tap('#mNo');
          for (let i = 0; i < 10; i++) { await p.tap('[data-k="' + (i % 10) + '"]'); await p.tap('#go'); }
          await p.waitForTimeout(450); await grab('итог');
          await p.tap('.rtabs [data-m="err"]'); await grab('ошибки');
          await p.tap('#toHome'); await p.tap('#toHist'); await p.waitForTimeout(250); await grab('история');
          await p.tap('.hrow.open:last-child'); await p.waitForTimeout(250); await grab('карточка из истории');
          await p.tap('#toHome'); await p.tap('#clearBtn'); await grab('очистить'); await p.tap('#mNo');
          const keep = await p.evaluate(() => [localStorage.getItem('ustny-schet-setup'), localStorage.getItem('ustny-schet-langUi'), localStorage.getItem('ustny-schet-langTask'), !document.getElementById('lsheet') || document.getElementById('lsheet').hidden]);
          await c.close();
          return { out, keep };
        };
        const a = await texts('/v3base/'), b = await texts('/v4/');
        const V4 = git('show', '261fd10:index.html');
        if (V4) {
          site.set('/v4base/', V4);
          const a4 = await texts('/v4base/');
          const d4 = a4.out.map((t, i) => t === b.out[i] ? null : t.split('\n').find((l, j) => l !== b.out[i].split('\n')[j]) + ' ≠ ' + b.out[i].split('\n').find((l, j) => l !== t.split('\n')[j])).filter(Boolean);
          ok(d4.length === 0 && JSON.stringify(a4.keep) === JSON.stringify(b.keep), 'нынешний ученик версии 4: все экраны буква в букву как в версии 4 (261fd10), экранов входа нет' + (d4.length ? ' — ' + d4.slice(0, 3).join('; ') : ''));
        } else console.log('  – сравнить с версией 4 не с чем (нет коммита 261fd10)');
        const diff = a.out.map((t, i) => t === b.out[i] ? null : t.split('\n').find((l, j) => l !== b.out[i].split('\n')[j]) + ' ≠ ' + b.out[i].split('\n').find((l, j) => l !== t.split('\n')[j])).filter(Boolean);
        ok(diff.length === 0, 'нынешний ученик: все экраны буква в букву как в версии 3 (устройство на английском)' + (diff.length ? ' — ' + diff.slice(0, 3).join('; ') : ''));
        ok(JSON.stringify(b.keep) === JSON.stringify(['"done"', '"ru"', '"ru"', true]), 'нынешний ученик: русский интерфейс и знаки «·» «:», экранов первого запуска нет');
      }
      // переход после обновления в фоне: ключей языка ещё нет, но страница открыта с app-v
      const { c, p } = await mk({ width: 393, height: 852 }, null, null, { locale: 'fr-FR' }, '?splash=0&app-v=x');
      ok(await p.evaluate(() => LANG.ui === 'ru' && LANG.task === 'ru' && document.getElementById('lsheet').hidden), 'открылось после обновления в фоне — тоже нынешний ученик');
      await c.close();
    }

    // смена языка между карточками: рекорды и история те же, знаки и подписи — новые
    {
      const { c, p } = await mk({ width: 393, height: 852 }, 'ru', 'ru');
      await play(p, 5, 'mul', 0);
      await p.tap('#toHome');
      const before = await p.evaluate(() => localStorage.getItem('ustny-schet-v1'));
      await p.tap('#toMe'); await p.waitForTimeout(250); await p.tap('[data-act="settings"]'); await p.waitForTimeout(250);
      await p.tap('[data-which="ui"][data-lang="en-GB"]'); await p.tap('[data-which="task"][data-lang="en-GB"]');
      const live = await p.evaluate(() => [document.getElementById('toHist').textContent, document.querySelector('#tiles [data-t="mul"] b').textContent, document.querySelector('#tiles [data-t="mul"] .rec strong').textContent]);
      await p.tap('[data-act="me"]'); await p.waitForTimeout(200); await p.tap('[data-act="close"]'); await p.waitForTimeout(200);
      const after = await p.evaluate(() => localStorage.getItem('ustny-schet-v1'));
      ok(JSON.stringify(live) === JSON.stringify(['History', 'Multiplication', '5/5']) && before === after, 'сменили язык — главный экран перерисован на месте, рекорд тот же, сохранения не тронуты');
      await p.tap('#tiles [data-t="mul"]'); await p.waitForTimeout(200);
      ok((await p.textContent('#expr')).includes(' × '), 'следующая карточка — со знаком «×»');
      await p.tap('#quit'); await p.tap('#mYes');
      await p.tap('#toHist'); await p.waitForTimeout(250);
      const h = await p.evaluate(() => [document.querySelector('.hrow b').textContent, document.querySelector('.hrow small').textContent]);
      await p.tap('.hrow.open'); await p.waitForTimeout(250);
      const rv = await p.evaluate(() => [document.getElementById('resName').textContent, document.querySelector('.erow span:nth-child(2)').textContent, document.getElementById('resBadge').textContent]);
      ok(h[0] === 'Multiplication' && /^today, /.test(h[1]) && rv[0] === 'Multiplication · 5 questions' && / × /.test(rv[1]) && /^Today, .*Card from your history$/.test(rv[2]), 'карточка, решённая по-русски, в истории — по-английски и со знаком «×»' + ` (${h.join(' / ')}; ${rv.join(' / ')})`);
      await c.close();
    }

    // клавиатура одинакова на всех языках
    {
      const bad = [];
      for (const id of LANGS) {
        const { c, p } = await mk({ width: 834, height: 1194 }, id, id);
        await p.tap('#seg [data-n="5"]'); await p.tap('#tiles [data-t="add"]');
        for (let i = 0; i < 5; i++) { await p.keyboard.press('4'); await p.keyboard.press('2'); await p.keyboard.press('Backspace'); await p.keyboard.press('Enter'); }
        await p.waitForTimeout(300);
        const r = await p.evaluate(() => [document.querySelector('.screen.on').id, JSON.parse(localStorage.getItem('ustny-schet-v1')).hist[0].items.map((x) => x[4]).join(',')]);
        if (r[0] !== 'result' || r[1] !== '4,4,4,4,4') bad.push(id + ' ' + r.join(' '));
        await c.close();
      }
      ok(bad.length === 0, 'цифры, Backspace и Enter работают одинаково на всех языках' + (bad.length ? ' — ' + bad.join('; ') : ''));
    }

    // в Onest есть все буквы европейских языков (китайский — системным шрифтом)
    {
      const { c, p } = await mk({ width: 393, height: 852 }, 'ru', 'ru');
      const lost = await p.evaluate(async () => {
        await document.fonts.ready;
        const D = window.L10N.dict, chars = new Set();
        const walk = (v) => { if (typeof v === 'string') [...v.replace(/<[^>]+>/g, '').replace(/\[\w+\]|\{\w+\}/g, '')].forEach((ch) => chars.add(ch)); else if (v) Object.values(v).forEach(walk); };
        for (const id of Object.keys(D)) if (id !== 'zh') walk(D[id]);
        window.L10N.list.forEach((l) => { if (l.id !== 'zh') [...l.name].forEach((ch) => chars.add(ch)); });
        '×÷·:−±→✓'.split('').forEach((ch) => chars.add(ch)); // ⌫ и ✕ в Onest нет и не было — их рисует системный шрифт
        await document.fonts.load('600 40px Onest', [...chars].join('')); // части шрифта грузятся по мере надобности
        const cv = document.createElement('canvas').getContext('2d'), out = [];
        for (const ch of chars) {
          if (!ch.trim()) continue;
          const w = (f) => { cv.font = '600 40px ' + f; return cv.measureText(ch.repeat(4)).width; };
          if (Math.abs(w('Onest, serif') - w('Onest, monospace')) > 0.5) out.push(ch);
        }
        return out;
      });
      ok(lost.length === 0, 'во встроенном Onest есть все буквы и знаки европейских языков' + (lost.length ? ' — нет: ' + lost.join(' ') : ''));
      await c.close();
    }

    // таблица фраз свежая
    let fresh = true;
    try { execFileSync('node', [path.join(__dirname, 'phrases.js'), '--check'], { stdio: 'ignore' }); } catch (e) { fresh = false; }
    ok(fresh, 'docs/phrases.md собрана из нынешнего словаря (node tools/phrases.js)');
    ok(errs.length === 0, 'без ошибок JS ' + errs.join('; '));
  }

  console.log('Облако (версия 5):');
  put('/v5/', 1);
  {
    const errs = [];
    const CODE = 'ABCD2345', CODE2 = 'WXYZ6789';
    // устройство: seed — что лежит в localStorage до запуска; null — чистое устройство
    const dev = async (seed, more = {}, vp = { width: 393, height: 852 }) => {
      const c = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true, deviceScaleFactor: 1, serviceWorkers: 'block', setup: false, locale: 'ru-RU', ...more });
      if (seed) await c.addInitScript((d) => { if (localStorage.getItem('ustny-schet-setup') !== null) return; for (const k in d) localStorage.setItem(k, JSON.stringify(d[k])); }, seed);
      const p = await c.newPage();
      p.on('pageerror', (e) => errs.push(String(e)));
      await p.goto(origin + '/v5/?splash=0'); await p.waitForTimeout(300);
      return { c, p };
    };
    const ruOld = (data) => ({ 'ustny-schet-setup': 'done', 'ustny-schet-langUi': 'ru', 'ustny-schet-langTask': 'ru', 'ustny-schet-v1': data });
    const scr = (p) => p.evaluate(() => (document.querySelector('.screen.on') || {}).id);
    const hist = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('ustny-schet-v1') || '{"hist":[]}').hist.map((h) => h.at));
    const recs = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('ustny-schet-v1') || '{"rec":{}}').rec);
    const server = (code, acc) => { const r = SYNC.get(code, acc); if (!r || !r.data) return null; const j = JSON.parse(Buffer.from(r.data.slice(5), 'base64url').toString('utf8')); return { rev: r.rev, len: r.data.length, c: j.c, h: j.h.map((e) => e[4]), r: j.r, text: r.data }; };
    const vis = async (p, st) => { await p.evaluate((s) => { Object.defineProperty(document, 'visibilityState', { get: () => s, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, st); await p.waitForTimeout(700); };
    const settle = async (p, ms = 1500) => { await p.waitForTimeout(ms); };
    const play = async (p, len = 5, t = 'add') => {
      await p.tap(`#seg [data-n="${len}"]`); await p.tap(`#tiles [data-t="${t}"]`);
      for (let i = 0; i < len; i++) {
        const v = await p.evaluate(() => { const m = document.getElementById('expr').textContent.match(/(\d+) (\S) (\d+)/); const a = +m[1], b = +m[3], o = m[2]; return o === '+' ? a + b : o === '−' ? a - b : /[·×]/.test(o) ? a * b : a / b; });
        for (const ch of String(v)) await p.tap(`[data-k="${ch}"]`);
        await p.tap('#go');
      }
      await p.waitForTimeout(350); await p.tap('#toHome'); await p.waitForTimeout(150);
    };
    // войти по коду из окна «Ученик»
    const linkMe = async (p, code, acc) => {
      await p.tap('#toMe'); await p.waitForTimeout(250);
      await p.fill('#inCode', code); await p.tap('[data-act="login"]'); await p.waitForTimeout(900);
      if (acc && !(await cs(p)) && await p.$('#lsheet .accb')) { await p.tap('#lsheet [data-acc="' + acc + '"]'); await p.waitForTimeout(900); }
      if (await p.$('[data-act="close"]')) await p.tap('[data-act="close"]');
      await p.waitForTimeout(200);
    };
    const cs = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('ustny-schet-cloud') || 'null'));
    const fresh = () => { SYNC.rec.clear(); SYNC.log.length = 0; SYNC.down = false; SYNC.drop = 0; SYNC.old = false; };

    // 1. нынешний ученик версии 4: ничем не встречаем; ввёл код — история и рекорды в «Самостоятельно», имя — «Ученик»
    {
      fresh();
      const v4 = { len: 10, rec: { 'add:10': { ok: 9, ms: 61234 } }, hist: [{ t: 'add', n: 10, ms: 61234, ok: 9, at: Date.now() - 864e5, items: [[23, '+', 48, 71, 71], [37, '+', 45, 82, 81]] }] };
      const { c, p } = await dev(Object.assign(ruOld(v4), { 'ustny-schet-splash': 3 }));
      ok(await p.evaluate(() => document.getElementById('lsheet').hidden && !window.appBusy()) && SYNC.log.length === 0, 'нынешний ученик: никаких окон, в облако ничего не уходит');
      await p.tap('#toMe'); await p.waitForTimeout(250);
      const me = await p.evaluate(() => [document.querySelector('.me-name h2').textContent, [...document.querySelectorAll('.st1 b')].map((b) => b.textContent).join(','), !!document.getElementById('inCode'), document.querySelector('.cl').textContent]);
      ok(me[0] === 'Ученик' && me[1] === '1,9,1' && me[2] && /Без личного кода/.test(me[3]), '«Ученик»: имя «Ученик», числа 1 карточка · 9 верно · 1 рекорд, поле личного кода, строка про облако (' + me.join(' / ') + ')');
      await p.screenshot({ path: path.join(WORK, 'v5-me-nocode.png') });
      await p.fill('#inCode', 'abcd-2345'); await p.tap('[data-act="login"]'); await p.waitForTimeout(1500);
      const s3 = server(CODE, 3), st = await cs(p);
      ok(st && st.acc === 3 && s3 && s3.h.length === 1 && s3.r['add:10'] && !server(CODE, 1), 'ввёл код: история и рекорды ушли в «Самостоятельно», выбор аккаунта не спрашивали');
      ok(!SYNC.log.some((x) => /Ученик|Маша/.test(JSON.stringify(x))) && !/Ученик/.test(s3.text), 'имя ученика на сервер не уходит');
      await p.screenshot({ path: path.join(WORK, 'v5-me-code.png') });
      await c.close();
    }

    // 2. чистое устройство: язык → установка → код → аккаунт → имя; обрыв связи на каждом шаге — «У меня нет кода» работает
    {
      fresh();
      const { c, p } = await dev(null);
      await p.tap('[data-act="langnext"]'); await p.tap('[data-act="instnext"]'); await p.waitForTimeout(200);
      ok(await p.evaluate(() => document.querySelector('#lsheet h2').textContent === 'Введите личный код' && window.appBusy()), 'после языков и установки — «Введите личный код», обновление ждёт');
      await p.tap('[data-act="login"]'); const e0 = await p.textContent('#shMsg');
      await p.fill('#inCode', 'ABC'); await p.tap('[data-act="login"]'); const e1 = await p.textContent('#shMsg');
      await p.fill('#inCode', 'ZZZZ9999'); await p.tap('[data-act="login"]'); await p.waitForTimeout(500); const e2 = await p.textContent('#shMsg');
      await p.fill('#inCode', 'QFFF2222'); await p.tap('[data-act="login"]'); await p.waitForTimeout(500); const e3 = await p.textContent('#shMsg');
      SYNC.down = true; await p.fill('#inCode', 'abcd 2345'); await p.tap('[data-act="login"]'); await p.waitForTimeout(800); const e4 = await p.textContent('#shMsg'); SYNC.down = false;
      ok(/Введите код/.test(e0) && /8 букв/.test(e1) && /Такого личного кода нет/.test(e2) && /отключён/.test(e3) && /Нет связи с сервером/.test(e4), 'ошибки входа: пусто, не код, нет кода, код отключён, нет связи — каждая своей фразой');
      ok(await p.inputValue('#inCode') === 'abcd 2345', 'после ошибки введённое не стирается');
      await p.reload(); await p.waitForTimeout(400);
      ok(await p.evaluate(() => document.querySelector('#lsheet h2').textContent === 'Введите личный код' && document.getElementById('inCode').value === 'abcd 2345'), 'закрыли на шаге кода — открылось там же, код на месте');
      await p.tap('[data-act="login"]'); await p.waitForTimeout(800);
      const accs = await p.evaluate(() => [...document.querySelectorAll('.accb')].map((b) => b.textContent));
      ok(accs.length === 3 && accs.every((t) => /Пока пусто/.test(t)), 'выбор аккаунта: три аккаунта, все пусты');
      await p.screenshot({ path: path.join(WORK, 'v5-entry-acc.png') });
      SYNC.down = true; await p.tap('[data-acc="2"]'); await p.waitForTimeout(1200);
      ok(await p.evaluate(() => document.querySelector('#lsheet h2').textContent === 'Как вас зовут?' && /не загрузился/.test(document.getElementById('lsheet').textContent)), 'связь пропала после выбора аккаунта — всё равно дальше, к имени, с пометкой «загрузится сам»');
      SYNC.down = false;
      await p.tap('[data-act="named"]'); const e5 = await p.textContent('#shMsg');
      await p.fill('#inName', 'Маша'); await p.tap('[data-act="named"]'); await p.waitForTimeout(300);
      ok(/Напишите имя/.test(e5) && await p.evaluate(() => document.getElementById('lsheet').hidden && localStorage.getItem('ustny-schet-name') === '"Маша"' && !window.appBusy()), 'имя обязательно; «Начать» — главный экран, имя на устройстве');
      await play(p, 5); await vis(p, 'hidden'); await settle(p);
      ok((server(CODE, 2) || { h: [] }).h.length === 1, 'карточка ушла в «Домашку», как только приложение свернули');
      await c.close();
      // «У меня нет кода» при сбое сервера
      SYNC.down = true;
      const d2 = await dev(null);
      await d2.p.tap('[data-act="langnext"]'); await d2.p.tap('[data-act="instnext"]'); await d2.p.fill('#inCode', CODE); await d2.p.tap('[data-act="login"]'); await d2.p.waitForTimeout(800);
      await d2.p.tap('[data-act="nocode"]'); await d2.p.fill('#inName', 'Петя'); await d2.p.tap('[data-act="named"]'); await d2.p.waitForTimeout(300);
      ok(await d2.p.evaluate(() => document.getElementById('lsheet').hidden && !localStorage.getItem('ustny-schet-cloud')), 'сервер не отвечает — «У меня нет кода» → имя → главный экран, без облака');
      SYNC.down = false; await d2.c.close();
    }

    // 3. два устройства, одновременная запись, потерянный ответ
    {
      fresh();
      const seed = () => Object.assign(ruOld({ len: 5, rec: {}, hist: [] }), { 'ustny-schet-cloud': { code: CODE, acc: 1, dev: 'dev' + Math.random().toString(36).slice(2, 12), d: 0, e: '' } });
      const A = await dev(seed()), B = await dev(seed());
      await play(A.p, 5); await play(A.p, 5); await play(B.p, 5); await play(B.p, 5); await play(B.p, 5);
      await Promise.all([vis(A.p, 'hidden'), vis(B.p, 'hidden')]); await settle(A.p, 2500);
      await Promise.all([vis(A.p, 'visible'), vis(B.p, 'visible')]); await settle(A.p, 2500);
      const sv = server(CODE, 1), ha = await hist(A.p), hb = await hist(B.p);
      ok(sv && sv.h.length === 5 && new Set(sv.h).size === 5 && ha.length === 5 && hb.length === 5, `два устройства пишут одновременно: в облаке и на обоих 5 карточек, без повторов (облако ${sv && sv.h.length}, A ${ha.length}, B ${hb.length})`);
      ok(SYNC.log.some((x) => x.data) && (await cs(A.p)).d === 0 && (await cs(B.p)).d === 0, 'оба устройства: «Сохранено в облаке»');
      SYNC.drop = 1; await play(A.p, 5); await vis(A.p, 'hidden'); await settle(A.p, 1500);
      const lostOk = server(CODE, 1).h.length === 6;
      await vis(A.p, 'visible'); await A.p.evaluate(() => window.dispatchEvent(new Event('online'))); await settle(A.p, 2500);
      const st = await cs(A.p), sv2 = server(CODE, 1);
      ok(lostOk && sv2.h.length === 6 && new Set(sv2.h).size === 6 && st.d === 0, 'ответ на запись потерялся: при следующем обмене ничего не удвоилось, «сохранено»');
      // во время карточки — никаких запросов
      const n0 = SYNC.log.length;
      await A.p.tap('#tiles [data-t="add"]'); await vis(A.p, 'visible'); await A.p.evaluate(() => window.dispatchEvent(new Event('online'))); await A.p.waitForTimeout(1500);
      ok(SYNC.log.length === n0 && await A.p.evaluate(() => document.getElementById('lsheet').hidden), 'во время карточки: ни окон, ни запросов к облаку');
      await A.p.tap('#quit'); await A.p.tap('#mYes');
      // не чаще раза в минуту, при сворачивании — сразу
      const w0 = SYNC.log.filter((x) => x.data).length;
      await play(A.p, 5); await A.p.waitForTimeout(2500); await play(A.p, 5); await A.p.waitForTimeout(2500);
      const w1 = SYNC.log.filter((x) => x.data).length;
      await vis(A.p, 'hidden'); await settle(A.p);
      const w2 = SYNC.log.filter((x) => x.data).length;
      ok(w1 - w0 <= 1 && w2 > w1 && server(CODE, 1).h.length === 8, `после карточек — не чаще раза в минуту (${w1 - w0} записи за 5 с), свернули — сразу (${w2 - w1})`);
      await A.c.close(); await B.c.close();
    }

    // 4. большая запись: 100 карточек по 30 примеров, читается частями
    {
      fresh();
      const big = { len: 30, rec: { 'mix:30': { ok: 30, ms: 50000, at: 1766000000000 } }, hist: [] };
      for (let i = 0; i < 100; i++) {
        const items = [];
        for (let k = 0; k < 30; k++) { const a = 10 + ((i * 7 + k * 13) % 80), b = 3 + ((i + k) % 9), ops = ['+', '−', '·', ':'], op = ops[k % 4]; const A2 = op === ':' ? a * b : a; const r = op === '+' ? A2 + b : op === '−' ? A2 - b : op === '·' ? A2 * b : A2 / b; items.push([A2, op, b, r, k % 7 === 3 ? r + 1 : r]); }
        big.hist.push({ t: 'mix', n: 30, ms: 60000 + i, ok: 26, at: 1766000000000 + i * 1000, items });
      }
      big.hist.reverse();
      const A = await dev(Object.assign(ruOld(big), { 'ustny-schet-cloud': { code: CODE, acc: 3, dev: 'devbigaaaa', d: 1, e: '' } }));
      await settle(A.p, 2500);
      const sv = server(CODE, 3);
      const B = await dev(Object.assign(ruOld({ len: 20, rec: {}, hist: [] }), { 'ustny-schet-cloud': { code: CODE, acc: 3, dev: 'devbigbbbb', d: 0, e: '' } }));
      await settle(B.p, 2500);
      const hb = await B.p.evaluate(() => JSON.parse(localStorage.getItem('ustny-schet-v1')).hist);
      const parts = SYNC.log.filter((x) => x.part).length;
      ok(sv && sv.len <= 40000 && sv.h.length === 100, `100 карточек по 30 примеров — ${sv && sv.len} знаков, в пределе 40 000`);
      ok(hb.length === 100 && hb[0].items.length === 30 && parts > 0 && JSON.stringify(hb[5].items) === JSON.stringify(big.hist[5].items), `второе устройство прочитало запись частями (${parts} доп. частей) — все 100 карточек и примеры совпали`);
      await A.c.close(); await B.c.close();
    }

    // 5. отключили — порешали — ввели код снова: тот же аккаунт, ничего не удвоилось
    {
      fresh();
      const A = await dev(ruOld({ len: 5, rec: {}, hist: [] }));
      await linkMe(A.p, CODE, 1);
      await play(A.p, 5); await vis(A.p, 'hidden'); await settle(A.p); await vis(A.p, 'visible');
      await A.p.tap('#toMe'); await A.p.tap('[data-act="settings"]'); await A.p.tap('[data-act="off"]'); await A.p.tap('[data-act="offyes"]'); await A.p.waitForTimeout(200);
      const offMsg = await A.p.textContent('#shMsg');
      await A.p.tap('[data-act="me"]'); await A.p.tap('[data-act="close"]');
      await play(A.p, 5); await play(A.p, 5);
      const nOff = SYNC.log.length; await vis(A.p, 'hidden'); await settle(A.p, 800); const quiet = SYNC.log.length === nOff; await vis(A.p, 'visible');
      await linkMe(A.p, CODE, 1); await settle(A.p);
      const st = await cs(A.p), s1 = server(CODE, 1);
      ok(/Код отключён/.test(offMsg) && quiet && st.acc === 1 && s1.h.length === 3 && new Set(s1.h).size === 3 && !server(CODE, 3), 'отключили — порешали без облака — ввели тот же код: прежний аккаунт «На уроке», 3 карточки, без повторов и без «Самостоятельно»');
      await A.c.close();
    }

    // 6. очистка на одном из двух устройств: стёртое не возвращается, рекорды после очистки остаются
    {
      fresh();
      const seed = (d) => Object.assign(ruOld({ len: 5, rec: {}, hist: [] }), { 'ustny-schet-cloud': { code: CODE, acc: 1, dev: d, d: 0, e: '' } });
      const A = await dev(seed('devcleara')), B = await dev(seed('devclearb'));
      await play(A.p, 5); await play(A.p, 5, 'sub'); await vis(A.p, 'hidden'); await settle(A.p); await vis(A.p, 'visible');
      await vis(B.p, 'visible'); await B.p.evaluate(() => window.dispatchEvent(new Event('online'))); await B.p.goto(origin + '/v5/?splash=0'); await settle(B.p);
      const before = (await hist(B.p)).length;
      await A.p.tap('#toHist'); await A.p.tap('#clearBtn');
      const txt = await A.p.textContent('#mText');
      await A.p.tap('#mYes'); await settle(A.p);
      await B.p.goto(origin + '/v5/?splash=0'); await settle(B.p);
      const bAfter = await hist(B.p), bRec = await recs(B.p);
      await play(B.p, 5, 'mul'); await vis(B.p, 'hidden'); await settle(B.p);
      await A.p.goto(origin + '/v5/?splash=0'); await settle(A.p);
      const aH = await hist(A.p), aRec = await recs(A.p), sv = server(CODE, 1);
      ok(/на всех устройствах/.test(txt), 'окно очистки с кодом прямо говорит: удалится на всех устройствах (' + txt + ')');
      ok(before === 2 && bAfter.length === 0 && Object.keys(bRec).length === 0, 'очистили на A — на B история и рекорды тоже пропали');
      ok(aH.length === 1 && Object.keys(aRec).join() === 'mul:5' && sv.h.length === 1 && sv.c > 0, 'после очистки: новая карточка и её рекорд остались, старое не вернулось (ни с B, ни из облака)');
      await A.c.close(); await B.c.close();
    }

    // 7. аккаунты в одно касание; без связи несохранённое не теряется — аккаунт не меняется
    {
      fresh();
      const A = await dev(ruOld({ len: 5, rec: {}, hist: [] }));
      await linkMe(A.p, CODE2, 1);
      ok((await cs(A.p) || {}).acc === 1, 'пустое устройство вводит код в «Ученике» — выбирает аккаунт (выбран «На уроке»)');
      await play(A.p, 5);
      await A.p.tap('#toMe'); await A.p.waitForTimeout(400); await A.p.tap('[data-acc="3"]'); await A.p.waitForTimeout(1500);
      const a3 = await A.p.evaluate(() => [JSON.parse(localStorage.getItem('ustny-schet-cloud')).acc, JSON.parse(localStorage.getItem('ustny-schet-v1')).hist.length, document.querySelector('.accb.on b').textContent]);
      await A.p.tap('[data-acc="1"]'); await A.p.waitForTimeout(1500);
      const a1 = await A.p.evaluate(() => [JSON.parse(localStorage.getItem('ustny-schet-cloud')).acc, JSON.parse(localStorage.getItem('ustny-schet-v1')).hist.length]);
      ok(JSON.stringify(a3) === JSON.stringify([3, 0, 'Самостоятельно']) && JSON.stringify(a1) === JSON.stringify([1, 1]) && (server(CODE2, 1) || { h: [] }).h.length === 1, 'аккаунт переключается одним касанием: у «Самостоятельно» пусто, вернулись в «На уроке» — карточка на месте');
      await A.p.tap('[data-act="close"]');
      await play(A.p, 5); SYNC.down = true;
      await A.p.tap('#toMe'); await A.p.waitForTimeout(300); await A.p.tap('[data-acc="2"]'); await A.p.waitForTimeout(4000);
      const r = await A.p.evaluate(() => [JSON.parse(localStorage.getItem('ustny-schet-cloud')).acc, document.getElementById('shMsg').textContent]);
      ok(r[0] === 1 && /не сохранён|не отвечает/.test(r[1]), 'без связи с несохранённой карточкой аккаунт не меняется: «' + r[1] + '»');
      SYNC.down = false; await A.c.close();
    }

    // 8. прежний сервер без /v1/accounts — один аккаунт «Самостоятельно»
    {
      fresh(); SYNC.old = true;
      const A = await dev(ruOld({ len: 5, rec: {}, hist: [] }));
      await linkMe(A.p, CODE, 0);
      ok((await cs(A.p) || {}).acc === 3, 'сервер без аккаунтов — подключено к «Самостоятельно», без выбора');
      SYNC.old = false; await A.c.close();
    }

    // 9. формат записи: сервер принимает в data только [A-Za-z0-9._-] — UST1 + base64url; сырой JSON (как в 4c424a4) не принимается
    {
      fresh();
      const F = await dev(Object.assign(ruOld({ len: 5, rec: {}, hist: [] }), { 'ustny-schet-cloud': { code: CODE, acc: 2, dev: 'devformat01', d: 0, e: '' } }));
      await play(F.p, 5); await vis(F.p, 'hidden'); await settle(F.p); await F.c.close();
      const recs = [...SYNC.rec.values()].filter((r) => r.data);
      ok(recs.length > 0 && recs.every((r) => /^UST1\.[A-Za-z0-9_-]+$/.test(r.data) && JSON.parse(Buffer.from(r.data.slice(5), 'base64url').toString('utf8')).h), `все записи в облаке — UST1 + base64url и читаются обратно (${recs.length} записей)`);
      const raw = await fetch(origin + '/v1/sync', { method: 'POST', body: JSON.stringify({ code: CODE, app: 'ust', device: 'devrawjson1', acc: 2, rev: (SYNC.get(CODE, 2) || { rev: 0 }).rev, data: 'UST1.{"c":0,"r":{},"h":[]}' }) });
      ok(raw.status === 400 && (await raw.json()).error === 'data', 'учебный сервер, как настоящий, не принимает сырой JSON: 400 «data»');
      ok([...SYNC.rec.values()].every((r) => r.rev === 0 || r.rev > 1000), 'rev — большое случайное число, как у настоящего сервера');
    }

    // 10. «Ввести другой код»: прогресс устройства добавляется в чужой код только после вопроса
    for (const yes of [true, false]) {
      fresh();
      const A = await dev(ruOld({ len: 5, rec: {}, hist: [] }));
      await linkMe(A.p, CODE, 1); await play(A.p, 5); await play(A.p, 5); await vis(A.p, 'hidden'); await settle(A.p); await vis(A.p, 'visible');
      const B = await dev(Object.assign(ruOld({ len: 5, rec: {}, hist: [] }), { 'ustny-schet-cloud': { code: CODE2, acc: 1, dev: 'devother01', d: 0, e: '' } }));
      await play(B.p, 5); await vis(B.p, 'hidden'); await settle(B.p); await B.c.close();
      await A.p.tap('#toMe'); await A.p.tap('[data-act="settings"]'); await A.p.tap('[data-act="other"]'); await A.p.waitForTimeout(200);
      await A.p.fill('#inCode', CODE2); await A.p.tap('[data-act="login"]'); await A.p.waitForTimeout(900);
      const q = await A.p.evaluate(() => [document.querySelector('.sh-p.ask') && document.querySelector('.sh-p.ask').textContent, !!document.querySelector('[data-act="addyes"]'), !!document.querySelector('[data-act="addno"]'), localStorage.getItem('ustny-schet-cloud')]);
      const asked = q[0] === 'Добавить прогресс с этого устройства в аккаунт «Самостоятельно» этого кода?' && q[1] && q[2] && q[3] === null;
      if (yes) {
        await A.p.screenshot({ path: path.join(WORK, 'v5-other-ask.png') });
        await A.p.tap('[data-act="addyes"]'); await settle(A.p);
        const s3 = server(CODE2, 3);
        ok(asked && s3 && s3.h.length === 2 && (server(CODE2, 1) || { h: [] }).h.length === 1, '«Ввести другой код» с прогрессом на устройстве — сначала вопрос; «Добавить» — 2 карточки в «Самостоятельно» нового кода, чужое не тронуто');
      } else {
        await A.p.tap('[data-act="addno"]'); await A.p.waitForTimeout(300);
        const w = await A.p.evaluate(() => [document.querySelector('.sh-p.warn') && document.querySelector('.sh-p.warn').textContent, document.querySelectorAll('.accb').length]);
        await A.p.screenshot({ path: path.join(WORK, 'v5-other-no.png') });
        const writes = SYNC.log.filter((x) => x.data && x.code === CODE2).length;
        await A.p.tap('[data-acc="1"]'); await settle(A.p, 2500);
        const h = await hist(A.p), after = SYNC.log.filter((x) => x.data && x.code === CODE2).length;
        ok(asked && /заменит прогресс выбранного аккаунта/.test(w[0] || '') && w[1] === 3 && h.length === 1 && after === writes && (server(CODE2, 1) || { h: [] }).h.length === 1 && !server(CODE2, 3), '«Не добавлять» — предупреждение и выбор аккаунта; с устройства в облако ничего не ушло, на устройстве — прогресс выбранного аккаунта (1 карточка)');
        ok((server(CODE, 1) || { h: [] }).h.length === 2, 'прогресс прежнего кода остался в его облаке');
      }
      await A.c.close();
    }

    // 11. очистка действует только на тот код и аккаунт, под которым её сделали
    {
      const seedCs = (code, acc, d) => Object.assign(ruOld({ len: 5, rec: {}, hist: [] }), { 'ustny-schet-cloud': { code, acc, dev: d, d: 0, e: '' } });
      const clearHist = async (p) => { await p.tap('#toHist'); await p.tap('#clearBtn'); await p.tap('#mYes'); await p.waitForTimeout(200); await p.tap('#histBack'); };
      const n = (code, acc) => (server(code, acc) || { h: [] }).h.length;
      // а) отключили код → очистили → ввели тот же код: в облаке и на втором устройстве всё на месте
      fresh();
      let A = await dev(ruOld({ len: 5, rec: {}, hist: [] }));
      await linkMe(A.p, CODE, 1); for (let i = 0; i < 3; i++) await play(A.p, 5); await vis(A.p, 'hidden'); await settle(A.p); await vis(A.p, 'visible');
      let B = await dev(seedCs(CODE, 1, 'devclrbbb1')); await settle(B.p);
      await A.p.tap('#toMe'); await A.p.tap('[data-act="settings"]'); await A.p.tap('[data-act="off"]'); await A.p.tap('[data-act="offyes"]'); await A.p.tap('[data-act="me"]'); await A.p.tap('[data-act="close"]');
      await clearHist(A.p);
      const noMark = await A.p.evaluate(() => { const s = JSON.parse(localStorage.getItem('ustny-schet-v1')); return !s.clr && s.hist.length === 0; });
      await linkMe(A.p, CODE, 1); await settle(A.p);
      await B.p.goto(origin + '/v5/?splash=0'); await settle(B.p);
      ok(noMark && n(CODE, 1) === 3 && (await hist(A.p)).length === 3 && (await hist(B.p)).length === 3, `отключили код → очистили → ввели тот же: в облаке ${n(CODE, 1)} из 3, на устройстве ${(await hist(A.p)).length}, на втором ${(await hist(B.p)).length}`);
      await A.c.close(); await B.c.close();
      // б) iPad без кода: очистили, решили карточку, ввели код впервые — история с iPhone цела
      fresh();
      B = await dev(seedCs(CODE, 3, 'deviphone1')); for (let i = 0; i < 3; i++) await play(B.p, 5); await vis(B.p, 'hidden'); await settle(B.p); await B.c.close();
      A = await dev(ruOld({ len: 5, rec: { 'add:5': { ok: 5, ms: 9000 } }, hist: [{ t: 'add', n: 5, ms: 9000, ok: 5, at: Date.now() - 864e5 }, { t: 'add', n: 5, ms: 9500, ok: 4, at: Date.now() - 2 * 864e5 }] }), {}, { width: 834, height: 1194 });
      await clearHist(A.p); await play(A.p, 5); await linkMe(A.p, CODE, 3); await settle(A.p);
      ok(n(CODE, 3) === 4 && (await hist(A.p)).length === 4, `iPad без кода: очистили, решили карточку, ввели код впервые — в облаке ${n(CODE, 3)} из 4`);
      await A.c.close();
      // в) очистили под кодом 1 → «Ввести другой код» → «Добавить»: у кода 2 ничего не стёрлось
      fresh();
      B = await dev(seedCs(CODE2, 3, 'devcode2b1')); for (let i = 0; i < 3; i++) await play(B.p, 5); await vis(B.p, 'hidden'); await settle(B.p); await B.c.close();
      A = await dev(seedCs(CODE, 1, 'devcode1a1')); await play(A.p, 5); await play(A.p, 5); await vis(A.p, 'hidden'); await settle(A.p); await vis(A.p, 'visible');
      await clearHist(A.p); await play(A.p, 5); await vis(A.p, 'hidden'); await settle(A.p); await vis(A.p, 'visible');
      const c1 = n(CODE, 1);
      await A.p.tap('#toMe'); await A.p.tap('[data-act="settings"]'); await A.p.tap('[data-act="other"]'); await A.p.fill('#inCode', CODE2); await A.p.tap('[data-act="login"]'); await A.p.waitForTimeout(900);
      await A.p.tap('[data-act="addyes"]'); await settle(A.p);
      ok(c1 === 1 && n(CODE2, 3) === 4, `очистили под кодом 1 → другой код → «Добавить»: у кода 1 — ${c1} (очистка сработала), у кода 2 — ${n(CODE2, 3)} из 4`);
      await A.c.close();
      // г) очистка под кодом без связи: связь вернулась — стёрлось на всех устройствах этого аккаунта, новое осталось
      fresh();
      A = await dev(seedCs(CODE, 1, 'devoffclra')); await play(A.p, 5); await play(A.p, 5); await vis(A.p, 'hidden'); await settle(A.p); await vis(A.p, 'visible');
      B = await dev(seedCs(CODE, 1, 'devoffclrb')); await settle(B.p); const b0 = (await hist(B.p)).length;
      SYNC.down = true; await clearHist(A.p); await play(A.p, 5, 'mul'); await vis(A.p, 'hidden'); await settle(A.p, 800); await vis(A.p, 'visible');
      const still = n(CODE, 1);
      SYNC.down = false; await A.p.evaluate(() => window.dispatchEvent(new Event('online'))); await settle(A.p, 2500);
      await B.p.goto(origin + '/v5/?splash=0'); await settle(B.p);
      ok(b0 === 2 && still === 2 && n(CODE, 1) === 1 && (await hist(B.p)).length === 1, `очистка под кодом без связи: пока нет связи, в облаке ${still}; связь вернулась — в облаке ${n(CODE, 1)} (новая карточка), на втором устройстве ${(await hist(B.p)).length}`);
      await A.c.close(); await B.c.close();
      // д) аккаунты одного кода: очистка «На уроке» не трогает «Домашку» и «Самостоятельно»
      fresh();
      A = await dev(seedCs(CODE, 1, 'devaccclr1')); await play(A.p, 5); await play(A.p, 5); await vis(A.p, 'hidden'); await settle(A.p); await vis(A.p, 'visible');
      const sw = async (acc) => { await A.p.tap('#toMe'); await A.p.waitForTimeout(300); await A.p.tap('[data-acc="' + acc + '"]'); await A.p.waitForTimeout(1500); await A.p.tap('[data-act="close"]'); };
      await sw(2); await play(A.p, 5); await play(A.p, 5); await vis(A.p, 'hidden'); await settle(A.p); await vis(A.p, 'visible');
      await sw(3); await play(A.p, 5); await vis(A.p, 'hidden'); await settle(A.p); await vis(A.p, 'visible');
      await sw(1); await clearHist(A.p); await vis(A.p, 'hidden'); await settle(A.p); await vis(A.p, 'visible');
      await sw(2); const h2 = (await hist(A.p)).length;
      ok(n(CODE, 1) === 0 && n(CODE, 2) === 2 && n(CODE, 3) === 1 && h2 === 2, `очистка «На уроке» (${n(CODE, 1)}) не тронула «Домашку» (${n(CODE, 2)} из 2, на устройстве ${h2}) и «Самостоятельно» (${n(CODE, 3)} из 1)`);
      await A.c.close();
    }

    // 12. семь языков: окна входа, «Ученик», «Настройки» — переведены, 320 px, 393, телефон боком, iPad
    {
      fresh();
      const LANGS = ['ru', 'en-GB', 'en-US', 'de', 'fr', 'es', 'zh'], bad = [];
      for (const id of LANGS) for (const vp of [{ width: 320, height: 568 }, { width: 393, height: 852 }, { width: 852, height: 393 }, { width: 834, height: 1194 }]) {
        const seed = { 'ustny-schet-setup': 'done', 'ustny-schet-langUi': id, 'ustny-schet-langTask': id, 'ustny-schet-v1': { len: 5, rec: { 'add:5': { ok: 5, ms: 9000, at: 1 } }, hist: [{ t: 'add', n: 5, ms: 9000, ok: 5, at: 1766000000000 }] }, 'ustny-schet-entry': { step: 'code' } };
        const { c, p } = await dev(seed, {}, vp);
        await p.evaluate(() => localStorage.setItem('ustny-schet-off', JSON.stringify({ tag: 1, acc: 1 })));
        const look = async (what) => {
          const r = await p.evaluate(() => {
            const sh = document.getElementById('lsheet'), t = sh.innerText.replace(/Русский/g, '');
            const tiny = [...sh.querySelectorAll('*')].filter((el) => el.offsetParent && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < 14).length;
            const wide = [...sh.querySelectorAll('button, input')].filter((el) => el.offsetParent && el.getBoundingClientRect().right > innerWidth + 1).length;
            return { miss: window.L10N.missing.slice(), cyr: (t.match(/[А-Яа-яЁё]+/g) || []).slice(0, 3), tiny, wide, hs: document.documentElement.scrollWidth - innerWidth };
          });
          if (r.miss.length) bad.push(`${id} ${vp.width} ${what}: нет перевода ${r.miss.join(',')}`);
          if (id !== 'ru' && r.cyr.length) bad.push(`${id} ${vp.width} ${what}: по-русски ${r.cyr.join(' ')}`);
          if (r.tiny) bad.push(`${id} ${vp.width} ${what}: текст мельче 14 px`);
          if (r.wide || r.hs > 0) bad.push(`${id} ${vp.width} ${what}: не помещается по ширине`);
          if (vp.width === 393 || (vp.width === 320 && id === 'de')) await p.screenshot({ path: path.join(WORK, `v5-${id}-${vp.width}-${what}.png`) });
        };
        await look('code');
        await p.fill('#inCode', 'ZZZZ9999'); await p.tap('[data-act="login"]'); await p.waitForTimeout(400); await look('code-err');
        await p.tap('[data-act="nocode"]'); await p.waitForTimeout(150); await look('name');
        await p.fill('#inName', 'Anna Maria'); await p.tap('[data-act="named"]'); await p.waitForTimeout(150);
        await p.tap('#toMe'); await p.waitForTimeout(250); await look('me');
        await p.fill('#inCode', CODE); await p.tap('[data-act="login"]'); await p.waitForTimeout(900); await look('me-code');
        if (await p.$('[data-act="addno"]')) { await look('me-ask'); await p.tap('[data-act="addno"]'); await p.waitForTimeout(200); await look('me-warn'); await p.tap('[data-acc="3"]'); await p.waitForTimeout(900); }
        await p.tap('[data-act="settings"]'); await p.waitForTimeout(200); await look('settings');
        const codeLines = await p.evaluate(() => [...document.querySelectorAll('#lsheet .nw')].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; }));
        if (!codeLines.length || codeLines.some((k) => k > 1)) bad.push(`${id} ${vp.width} settings: личный код переносится`);
        await p.tap('[data-act="off"]'); await p.waitForTimeout(150); await look('settings-off');
        const offLines = await p.evaluate(() => [...document.querySelectorAll('#lsheet .nw')].map((e) => { const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; }));
        if (offLines.some((k) => k > 1)) bad.push(`${id} ${vp.width} settings-off: личный код переносится`);
        await c.close();
      }
      ok(bad.length === 0, 'семь языков × 320 / 393 / боком / iPad: окна входа, «Ученик», «Настройки» переведены, помещаются, текст не мельче 14 px, личный код не переносится' + (bad.length ? ' — ' + bad.slice(0, 6).join('; ') : ''));
    }
    ok(errs.length === 0, 'без ошибок JS ' + errs.join('; '));
  }

  console.log('Обновление в фоне:');
  put('/one/', 1);
  let ctx = await phone(), page = await open(ctx, '/one/?class=7#part');
  ok(eq([await page.evaluate(() => window.__upd.on), await found(page), await caches_(page)], [true, '', ['app:/one/:' + V(1)]]), 'первый запуск — копия на устройстве, имя из адреса приложения');
  // версия может стоять и в закрытых настройках — главное, чтобы была на странице
  ok(new RegExp('Версия\\s*' + ver + '(?![\\d·.-])').test(await page.evaluate(() => { const b = document.body.cloneNode(true); b.querySelectorAll('script, style').forEach((x) => x.remove()); return b.textContent; })), `человек видит «Версия ${ver}»`);
  ok(await updated(page, false), 'обычный запуск — appUpdated: false');
  await vis(page, 'hidden'); await vis(page, 'visible');
  ok(await same(page), 'та же версия — свернули и вернулись, ничего не происходит');

  const note = await page.$('#note'); // заметка есть только в самом шаблоне
  if (note) { await note.fill('пишу заметку'); await note.evaluate((el) => el.blur()); }
  await page.evaluate(() => { window.scrollTo(0, 777); window.__screen = { tab: 'третья' }; });
  const keys = await saved(page);
  put('/one/', 2);
  const before = await page.screenshot();
  await check(page);
  ok(await till(page, 'found', V(2)), 'новая версия скачалась');
  await page.waitForTimeout(500);
  ok(await same(page) && await build(page) === V(1) && before.equals(await page.screenshot()), 'на экране ничего не изменилось, перезагрузки нет');
  await vis(page, 'hidden');
  ok(await till(page, 'build', V(2)), 'свернули — включилась новая версия');
  const y = await page.evaluate(() => Math.round(window.scrollY)); ok(y === 777, 'прокрутка на месте (' + y + ')');
  ok(eq(await page.evaluate(() => window.__restored), { tab: 'третья' }), 'свой экран вернулся (appScreen)');
  ok(await updated(page, true), 'appUpdated: true, и готов до первого экрана — заставку можно не показывать');
  ok(await page.evaluate(() => !document.getElementById('splash')), 'после обновления заставки нет');
  const kept = await saved(page);
  ok(keys.every((k) => kept.includes(k)), 'сохранения на месте');
  ok(page.url() === origin + '/one/?class=7#part', 'адрес прежний, без служебной метки');
  ok(eq(await caches_(page), ['app:/one/:' + V(2)]), 'прежняя копия удалена');
  if (note) ok(await page.inputValue('#note') === 'пишу заметку', 'заметка сохранилась');
  await page.reload();
  ok(await updated(page, false), 'страницу перезагрузили — appUpdated снова false');

  await page.evaluate(() => {
    window.__same = true;
    const t = document.createElement('textarea'); t.id = '__field'; document.body.prepend(t); t.focus();
  });
  put('/one/', 3);
  await check(page); await till(page, 'found', V(3));
  await vis(page, 'hidden');
  ok(await same(page), 'курсор в поле ввода — не обновляется, даже если свернули');
  await vis(page, 'visible');
  await page.evaluate(() => { document.activeElement.blur(); window.__busy = true; });
  await vis(page, 'hidden');
  ok(await same(page), 'appBusy вернула true — не обновляется');
  await vis(page, 'visible');
  await page.evaluate(() => { window.__busy = false; });
  await page.waitForTimeout(300);
  ok(await same(page), 'освободился, но приложение на экране — не перезагружается');
  await vis(page, 'hidden');
  ok(await till(page, 'build', V(3)), 'свернули свободным — обновилось');

  put('/one/', 4);
  await check(page); await till(page, 'found', V(4));
  await page.close(); page = await open(ctx, '/one/');
  ok(await till(page, 'build', V(4)), 'закрыли и открыли заново — сразу новая версия');
  ok(await updated(page, false), 'и это обычный запуск — appUpdated: false');

  console.log('Только целиком и одной версии:');
  putSw('/one/', 5); // sw.js уже новый, а страницу сервер отдаёт прежнюю
  await check(page); await page.waitForTimeout(1000);
  ok(eq([await found(page), await caches_(page)], ['', ['app:/one/:' + V(4)]]), 'метки не совпали — работает прежняя версия');
  put('/one/', 5, ['img/проба 1.txt']); // файл из списка не скачивается
  await check(page); await page.waitForTimeout(1000);
  ok(eq([await found(page), await caches_(page)], ['', ['app:/one/:' + V(4)]]), 'один файл не скачался — работает прежняя версия');
  site.set('/one/img/проба 1.txt', 'картинка');
  await check(page);
  ok(await till(page, 'found', V(5)), 'всё на месте — новая версия принята');
  await vis(page, 'hidden');
  ok(await till(page, 'build', V(5)), 'и включилась');

  console.log('Два приложения на одном адресе:');
  put('/one-2/', 1); put('/', 1); // похожее имя и приложение в корне
  const two = await open(ctx, '/one-2/'), root = await open(ctx, '/');
  await page.evaluate(() => caches.open('чужая копия'));
  const others = ['app:/:' + V(1), 'app:/one-2/:' + V(1), 'чужая копия'];
  put('/one/', 6);
  await check(page); await till(page, 'found', V(6)); await vis(page, 'hidden');
  ok(await till(page, 'build', V(6)), 'первое обновилось');
  ok(eq(await caches_(page), [...others, 'app:/one/:' + V(6)].sort()), 'чужие копии целы');
  put('/', 2);
  await check(root); await till(root, 'found', V(2)); await vis(root, 'hidden'); await till(root, 'build', V(2));
  ok(eq(await caches_(page), ['app:/:' + V(2), 'app:/one-2/:' + V(1), 'app:/one/:' + V(6), 'чужая копия'].sort()), 'приложение в корне тоже чужого не трогает');
  ok(await same(two) && await build(two) === V(1), 'второе не заметило');

  console.log('Копию на устройстве стёрли:');
  put('/fix/', 1, ['img/a.txt']); site.set('/fix/img/a.txt', 'картинка');
  let fix = await open(ctx, '/fix/');
  const FIX = 'app:/fix/:' + V(1);
  const inCopy = (p) => p.evaluate(async (n) => (await (await caches.open(n)).keys()).map((r) => new URL(r.url).pathname).sort(), FIX);
    // в копии — страница, файлы из FILES (значки, манифест) и проверочный img/a.txt
  const ALL_FIX = ['/fix/', ...FILES.filter((f) => f !== './').map((f) => '/fix/' + f), '/fix/img/a.txt'].sort();
  const filled = async (p) => { for (let i = 0; i < 30; i++) { if (eq(await inCopy(p), ALL_FIX)) return true; await p.waitForTimeout(200); } return false; };
  const reopen = async (p) => { await p.close(); return open(ctx, '/fix/'); };
  const foreign = (await caches_(fix)).filter((k) => k !== FIX);
  const offline = async (on) => { down = on; await ctx.setOffline(on); };

  await fix.evaluate((n) => caches.delete(n), FIX);
  slow = 1500;
  fix = await reopen(fix);
  ok(await build(fix) === V(1) && eq(await inCopy(fix), []), 'открыли с интернетом — приложение на экране раньше, чем докачалась копия');
  ok(await filled(fix) && await same(fix), 'копия докачалась сама, без перезагрузки');
  slow = 0;
  ok(eq((await caches_(fix)).filter((k) => k !== FIX), foreign), 'чужие копии целы');
  await fix.close(); await offline(true);
  fix = await ctx.newPage();
  ok(await fix.goto(origin + '/fix/').then(() => true, () => false) && await build(fix) === V(1), 'и без интернета приложение открывается');
  ok(await fix.evaluate(() => fetch('img/a.txt').then((r) => r.text(), () => '')) === 'картинка', 'файлы — тоже с устройства');

  await fix.evaluate(async (n) => (await caches.open(n)).delete('img/a.txt'), FIX);
  await fix.close(); fix = await ctx.newPage();
  ok(await fix.goto(origin + '/fix/').then(() => true, () => false) && await build(fix) === V(1), 'пропал один файл, связи нет — приложение всё равно открывается');
  await offline(false);
  fix = await reopen(fix);
  ok(await filled(fix), 'связь появилась — файл вернулся');

  await fix.evaluate(async (n) => (await caches.open(n)).delete('img/a.txt'), FIX);
  putPage('/fix/', 2); site.set('/fix/img/a.txt', 'картинка новой версии'); // страница на сайте уже другая, sw.js — ещё прежний
  fix = await reopen(fix); await fix.waitForTimeout(1000);
  ok(await build(fix) === V(1) && eq(await inCopy(fix), ALL_FIX.filter((f) => f !== '/fix/img/a.txt')), 'на сайте другая версия — её файлы в копию не попадают');
  put('/fix/', 2, ['img/a.txt']);
  await check(fix); await till(fix, 'found', V(2)); await vis(fix, 'hidden');
  ok(await till(fix, 'build', V(2)) && eq((await caches_(fix)).filter((k) => k.startsWith('app:/fix/')), ['app:/fix/:' + V(2)]), 'выкладка закончилась — обновилось как обычно');
  await fix.close();

  console.log('Без интернета:');
  put('/one-2/', 2, ['img/проба 1.txt']); site.set('/one-2/img/проба 1.txt', 'картинка');
  await check(two); await till(two, 'found', V(2));
  for (const p of [page, two, root]) await p.close();
  down = true; await ctx.setOffline(true);
  const errs = [];
  for (const [addr, n] of [['/one/', 6], ['/one/index.html', 6], ['/one-2/?class=7', 2], ['/', 2]]) {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(String(e)));
    p.on('requestfailed', (r) => { if (r.url().startsWith(origin) && !/\/sw\.js$/.test(r.url())) errs.push(r.url()); });
    const opened = await p.goto(origin + addr).then(() => true, () => false);
    ok(opened && await till(p, 'build', V(n)), `${addr} открывается`);
    if (addr.startsWith('/one-2/') && opened) ok(await p.evaluate(() => fetch('img/проба 1.txt').then((r) => r.text(), () => '')) === 'картинка', 'файл из папки — тоже с устройства');
    if (opened) await check(p);
    await p.close();
  }
  ok(errs.length === 0, 'без ошибок ' + errs.join('; '));
  down = false; await ctx.setOffline(false);
  await ctx.close();

  await browser.close();
  server.close();
  console.log(fails ? `\nНе прошло: ${fails}` : '\nВсё прошло. Скриншоты — в .work/');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
