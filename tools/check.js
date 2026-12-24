// Проверка: вид на ширине 393 (iPhone 15) и 744 (iPad mini), светлая и тёмная тема; список файлов в sw.js;
// номер версии, старые сохранения, обновление в фоне, стёртая копия, работа без интернета, два приложения на одном адресе.
// Плюс своё для «Устного счёта»: заставка, appBusy и appScreen настоящего приложения; полировка версии 3.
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
const server = http.createServer(async (req, res) => {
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
    const c = await browser.newContext({ viewport: { width: 393, height: 852 }, serviceWorkers: 'block' });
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
