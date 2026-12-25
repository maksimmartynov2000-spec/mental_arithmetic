// Упрощённый сервер облака для проверок (tools/check.js): тот же протокол, что у настоящего, но в памяти.
// К настоящему серверу проверки не обращаются. Коды — вымышленные.
//   POST /v1/sync      прочитать { code, app, device, acc, part } → { ok, rev, data, part, parts } (запись длиннее PART — частями)
//                      записать  { code, app, device, acc, rev, data } → { ok, rev }; rev не тот — 409 { error: 'rev', rev, data }
//   POST /v1/accounts  { code, app } → { ok, acc: { 1: { updated } | null, 2, 3 } }
// Управление из проверки: S.down — «нет связи»; S.drop — сколько ответов на запись потерять (запись при этом сохраняется);
// S.old — прежний сервер без /v1/accounts; S.log — все запросы.
// Как настоящий: data — только [A-Za-z0-9._-] (иначе 400 «data»), части по 14 000 знаков, rev — большое случайное число,
// при расхождении rev — 409 с первой частью записи.
const PART = 14000, MAX = 40000;   // как у настоящего сервера
function fakeSync() {
  const S = { codes: new Set(['ABCD2345', 'WXYZ6789', 'MNPQ3456']), off: new Set(['QFFF2222']), rec: new Map(), down: false, drop: 0, old: false, log: [], devices: new Map() };
  const key = (b) => b.code + ':' + (b.acc || 3);
  S.get = (code, acc) => S.rec.get(code + ':' + acc) || null;
  S.handle = (req, res, body) => {
    const send = (st, j) => { res.writeHead(st, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(j)); };
    if (S.down) { req.socket.destroy(); return; }
    let b; try { b = JSON.parse(body); } catch (e) { send(400, { error: 'bad' }); return; }
    S.log.push(Object.assign({ path: req.url }, b, { data: b.data ? b.data.length : undefined }));
    if (b.app !== 'ust') { send(404, { error: 'app' }); return; }
    if (S.off.has(b.code)) { send(403, { error: 'off' }); return; }
    if (!S.codes.has(b.code)) { send(404, { error: 'code' }); return; }
    if (req.url.startsWith('/v1/accounts')) {
      if (S.old) { send(404, { error: 'path' }); return; }
      const acc = {}; [1, 2, 3].forEach((a) => { const r = S.get(b.code, a); acc[a] = r && r.data ? { updated: r.updated } : null; });
      send(200, { ok: 1, acc }); return;
    }
    const k = key(b), cur = S.rec.get(k) || { rev: 0, data: null, updated: 0 };
    if (b.data === undefined) {
      if (cur.data === null) { send(200, { ok: 1, rev: cur.rev, data: null, part: 0, parts: 0 }); return; }
      const parts = Math.ceil(cur.data.length / PART), p = b.part || 0;
      if (p >= parts) { send(400, { error: 'part' }); return; }
      send(200, { ok: 1, rev: cur.rev, data: cur.data.slice(p * PART, (p + 1) * PART), part: p, parts }); return;
    }
    if (typeof b.data !== 'string' || !/^[A-Za-z0-9._-]+$/.test(b.data)) { send(400, { ok: 0, error: 'data' }); return; }
    if (b.data.length > MAX) { send(413, { ok: 0, error: 'size' }); return; }
    if (b.rev !== cur.rev) { send(409, { ok: 0, error: 'rev', rev: cur.rev, data: cur.data ? cur.data.slice(0, PART) : null, part: 0, parts: cur.data ? Math.ceil(cur.data.length / PART) : 0 }); return; }
    let rev; do rev = 1 + Math.floor(Math.random() * 2147483646); while (rev === cur.rev);
    const next = { rev, data: b.data, updated: Date.now() };
    S.rec.set(k, next);
    if (S.drop > 0) { S.drop--; req.socket.destroy(); return; }   // запись дошла, ответ потерялся
    send(200, { ok: 1, rev: next.rev });
  };
  return S;
}
module.exports = { fakeSync, PART, MAX };
