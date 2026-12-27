"use strict";
// Motor de horarios y tarifas. Funciones puras: sin DOM, sin red, sin almacenamiento.
const Engine = (() => {
  const { routes, stops, towns, services, patterns, trips, shapes, holidays } = DATA;
  // Tarifas del Consorcio en céntimos por número de saltos (consultadas el 26-12-2026).
  const SINGLE = [140, 160, 215, 310, 435, 505, 585];
  const CARD = [54, 61, 88, 125, 174, 213, 256];
  const TRANSFER = 43, TRANSFER_WINDOW = 90;
  const LAST_DAY = Math.max(...services.map(s => s[2]));
  // Días en los que la fuente publica servicios laborables y festivos a la vez.
  const ODD_DAYS = new Set([20261231, 20270101, 20270106]);
  const HOLIDAYS = new Set(holidays.dates.map(d => +d.replaceAll("-", "")));

  const toDate = n => new Date(Date.UTC(Math.floor(n / 1e4), Math.floor(n / 100) % 100 - 1, n % 100));
  const toNum = d => d.getUTCFullYear() * 1e4 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
  const addDays = (n, k) => { const d = toDate(n); d.setUTCDate(d.getUTCDate() + k); return toNum(d); };
  const weekday = n => (toDate(n).getUTCDay() + 6) % 7;

  function runs(s, n) {
    if (s[4].includes(n)) return false;
    if (s[3].includes(n)) return true;
    return s[0][weekday(n)] === "1" && s[1] <= n && n <= s[2];
  }
  const cache = new Map();
  function dayTrips(n) {
    if (!cache.has(n)) {
      const on = services.map(s => runs(s, n)), seen = new Set();
      cache.set(n, trips.filter(t => {
        const k = t[0] + ":" + t[2];
        return on[t[1]] && !seen.has(k) && seen.add(k);
      }).map(t => ({ p: t[0], start: t[2], date: n })));
    }
    return cache.get(n);
  }
  const uniq = (list, key) => { const s = new Set(); return list.filter(x => { const k = key(x); return !s.has(k) && s.add(k); }); };
  const destStop = p => patterns[p][3].at(-1);

  // Salidas de una parada durante el día natural n, incluidas las que cruzan la medianoche.
  const depCache = new Map();
  function departures(stop, n) {
    const key = stop + ":" + n; if (depCache.has(key)) return depCache.get(key);
    const out = [];
    for (const [day, shift] of [[addDays(n, -1), -1440], [n, 0]])
      for (const t of dayTrips(day)) {
        const p = patterns[t.p];
        p[3].forEach((s, i) => {
          if (s !== stop || p[5].includes(i)) return;
          const at = t.start + p[4][i] + shift;
          if (at >= 0 && at < 1440) out.push({ ...t, i, at, route: p[0], dir: p[1], dest: destStop(t.p) });
        });
      }
    out.sort((a, b) => a.at - b.at || a.route - b.route);
    const res = uniq(out, x => [x.route, x.dir, x.at, x.dest].join());
    if (depCache.size > 600) depCache.clear(); depCache.set(key, res); return res;
  }
  // Próximas salidas a partir de un instante, saltando de día si hace falta.
  function upcoming(stop, n, min, count, filter = () => true) {
    const out = [];
    for (let k = 0; k < 8 && out.length < count; k++) {
      const day = addDays(n, k);
      for (const d of departures(stop, day))
        if ((k > 0 || d.at >= min) && filter(d)) out.push({ ...d, day, wait: k * 1440 + d.at - min });
    }
    return out.slice(0, count);
  }
  const zone = town => towns[town][2].charCodeAt(0) - 65;
  function fare(a, b) {
    const hops = Math.abs(zone(a) - zone(b));
    return { hops, single: SINGLE[hops], card: CARD[hops] };
  }
  // Tramos en un solo autobús entre dos conjuntos de paradas.
  function legs(n, isFrom, isTo) {
    const out = [];
    for (const t of dayTrips(n)) {
      const p = patterns[t.p];
      for (let i = 0; i < p[3].length - 1; i++) {
        if (p[5].includes(i) || !isFrom(p[3][i])) continue;
        for (let j = i + 1; j < p[3].length; j++)
          if (isTo(p[3][j])) out.push({ ...t, route: p[0], i, j, dep: t.start + p[4][i], arr: t.start + p[4][j], a: p[3][i], b: p[3][j] });
      }
    }
    return out;
  }
  function plan(from, to, n, min = 0) {
    if (from === to) return { type: "same", list: [] };
    const inA = s => stops[s][4] === from, inB = s => stops[s][4] === to;
    // De cada autobús, la última parada para subir y la primera para bajar.
    const direct = uniq(legs(n, inA, inB).sort((x, y) => x.arr - x.dep - (y.arr - y.dep)), x => x.p + ":" + x.start)
      .sort((x, y) => x.dep - y.dep || x.arr - y.arr);
    const f = fare(from, to);
    if (direct.length) return {
      type: "direct",
      list: uniq(direct, x => [x.route, x.dep, x.arr].join()).filter(x => x.dep >= min).map(x => ({ legs: [x], dep: x.dep, arr: x.arr, ...f })),
      total: direct.length
    };
    const first = legs(n, inA, s => !inA(s)), second = legs(n, s => !inB(s), inB), all = [];
    for (const y of second) for (const x of first) {
      const wait = y.dep - x.arr;
      if (x.b !== y.a || x.route === y.route || wait < 5 || wait > 90) continue;
      const hub = stops[x.b][4], f1 = fare(from, hub), f2 = fare(hub, to);
      all.push({ legs: [x, y], dep: x.dep, arr: y.arr, wait, single: f1.single + f2.single,
        card: f1.card + (y.dep - x.dep <= TRANSFER_WINDOW ? TRANSFER : f2.card), hops: null });
    }
    all.sort((x, y) => x.arr - y.arr || y.dep - x.dep);
    let latest = -1;
    const best = all.filter(x => x.dep > latest && (latest = x.dep, true));
    return { type: best.length ? "transfer" : "none", list: best.filter(x => x.dep >= min), total: best.length };
  }
  // Autobuses en marcha según el horario: posición interpolada entre paradas.
  function running(n, min) {
    const out = [];
    for (const [day, shift] of [[addDays(n, -1), 1440], [n, 0]])
      for (const t of dayTrips(day)) {
        const p = patterns[t.p], m = min + shift - t.start, off = p[4];
        if (m < 0 || m > off.at(-1)) continue;
        let i = 0;
        while (i < off.length - 2 && off[i + 1] <= m) i++;
        const span = off[i + 1] - off[i], k = span ? Math.min(1, (m - off[i]) / span) : 1;
        out.push({ ...t, route: p[0], dir: p[1], shape: p[2], f: p[6][i] + (p[6][i + 1] - p[6][i]) * k, next: p[3][i + 1], dest: destStop(t.p) });
      }
    return uniq(out, x => [x.route, x.dir, x.start, x.dest].join());
  }
  function decode(s) {
    const out = []; let i = 0, a = 0, b = 0;
    const read = () => { let sh = 0, v = 0, c; do { c = s.charCodeAt(i++) - 63; v |= (c & 31) << sh; sh += 5; } while (c >= 32); return v & 1 ? ~(v >> 1) : v >> 1; };
    while (i < s.length) { a += read(); b += read(); out.push([a / 1e5, b / 1e5]); }
    return out;
  }
  return { SINGLE, CARD, TRANSFER, LAST_DAY, ODD_DAYS, HOLIDAYS, toDate, addDays, weekday, dayTrips, departures, upcoming, fare, plan, running, destStop, decode, lines: shapes.map(decode) };
})();
if (typeof module !== "undefined") module.exports = Engine;
