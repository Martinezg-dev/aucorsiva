"use strict";
// Directo de Aucorsa. Cada autobús informa de su viaje, posición y metros recorridos, pero no del sentido:
// se deduce comparando esos metros con cada recorrido posible de su línea.
const Live = (() => {
  const K = Math.cos(37.88 * Math.PI / 180), M = 111200, dist = (a, b) => Math.hypot((a[0] - b[0]) * M, (a[1] - b[1]) * M * K);
  const pats = new Map();
  if (typeof RT !== "undefined") for (const [route, [line, list]] of Object.entries(RT)) pats.set(route, list.map((p, k) => {
    const pts = Engine.decode(p[6]), cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i])); const f = p[2] / cum.at(-1);
    return { id: "r" + route + "-" + k, line, dir: p[0], trips: p[1], len: p[2], stops: p[3].map(s => s < 0 ? -1 : s + Net.C0), t: p[4], at: p[5], pts, cum: cum.map(c => c * f), dest: p[7] };
  }));
  const parity = new Map(); // coche de línea -> paridad: los viajes seguidos de un coche alternan de sentido
  const block = trip => { const m = /^.*?_?([0-9A-Z]+)_(\d+)$/.exec(trip); return m ? [m[1], +m[2]] : [trip, 0]; };
  let S = { at: 0, buses: [], arr: new Map(), alerts: [], ok: false };

  function snap(p, pos, odo) {
    let best = null;
    for (let i = 1; i < p.pts.length; i++) {
      const a = p.pts[i - 1], b = p.pts[i], ux = (b[1] - a[1]) * K, uy = b[0] - a[0], L = ux * ux + uy * uy, k = L ? Math.max(0, Math.min(1, ((pos[1] - a[1]) * K * ux + (pos[0] - a[0]) * uy) / L)) : 0;
      const off = dist(pos, [a[0] + uy * k, a[1] + (b[1] - a[1]) * k]), m = p.cum[i - 1] + (p.cum[i] - p.cum[i - 1]) * k, e = off + (odo === null ? 0 : Math.abs(m - odo) * .25);
      if (!best || e < best.e) best = { p, e, off, m };
    }
    return best;
  }
  // Cuánto se aparta el ritmo previsto de un viaje del horario de un recorrido.
  function rhythm(p, u) { let e = 0, n = 0; for (let i = 1; i < u.length; i++) { const a = p.t[u[i - 1][0] - 1], b = p.t[u[i][0] - 1]; if (b === undefined) return Infinity; e += Math.abs(u[i][1] - u[i - 1][1] - (b - a)); n++; } return n ? e / n : Infinity; }
  const secAt = (p, m) => { let i = 0; while (i < p.at.length - 2 && p.at[i + 1] <= m) i++; const g = p.at[i + 1] - p.at[i]; return p.t[i] + (p.t[i + 1] - p.t[i]) * (g ? Math.max(0, Math.min(1, (m - p.at[i]) / g)) : 0); };
  const main = (list, dir) => list.filter(p => p.dir === dir).sort((a, b) => b.trips - a.trips)[0];

  function read(d, now) {
    const ups = new Map(d.u.map(x => [x[0], x])), buses = [], arr = new Map(), todo = [];
    for (const [trip, route, lat, lon, odo, ts, occ] of d.v) {
      const list = pats.get(route); if (!list || now - ts > 240) continue;
      const [b, n] = block(trip), c = list.map(p => snap(p, [lat, lon], odo)).sort((x, y) => Math.abs(x.e - y.e) < 6 ? y.p.trips - x.p.trips : x.e - y.e), first = c[0], other = c.find(x => x.p.dir !== first.p.dir);
      let hit = first.e < 220 ? first : null; const known = parity.has(b) ? parity.get(b) ^ (n & 1) : null;
      if (hit && other && other.e - first.e < 30) hit = known === null ? null : known === first.p.dir ? first : other;
      else if (hit) parity.set(b, hit.p.dir ^ (n & 1));
      const bus = { trip, block: b, n, route, line: list[0].line, lat, lon, ts, occ, p: hit?.p ?? null, m: hit?.m ?? null }; buses.push(bus); todo.push([trip, route, bus]);
    }
    for (const x of d.u) if (pats.has(x[1]) && !buses.some(b => b.trip === x[0])) todo.push([x[0], x[1], null]);
    for (const [trip, route, bus] of todo) {
      const list = pats.get(route), u = (ups.get(trip)?.[2] ?? []).filter(x => x[1] > now - 45), [b, n] = block(trip); let p = bus?.p;
      if (!p) { let dir = parity.has(b) ? parity.get(b) ^ (n & 1) : null;
        if (dir === null && u.length >= 4) { const r = [0, 1].map(k => main(list, k)).filter(Boolean).map(q => [rhythm(q, u), q.dir]).sort((x, y) => x[0] - y[0]); if (r[0][0] < 60 && (!r[1] || r[1][0] > r[0][0] * 2 + 15)) dir = r[0][1]; }
        if (dir === null) continue; p = main(list, dir); if (!p) continue; }
      if (!bus && !u.length) continue;
      const here = bus && bus.m !== null ? bus.m : null, s0 = here === null ? null : secAt(p, here), next = here === null ? -1 : p.at.findIndex(m => m > here + 15);
      if (bus) { bus.p = p; bus.next = next; bus.times = []; }
      let floor = 0, from = here; // ninguna llegada puede exigir al autobús ir más rápido de lo posible
      p.stops.forEach((stop, i) => {
        if (here !== null && (next < 0 || i < next)) return; const a = u.findLast(x => x[0] - 1 <= i), z = u.find(x => x[0] - 1 >= i); let t;
        const T = j => p.t[j]; if (a && a[0] - 1 >= p.t.length || z && z[0] - 1 >= p.t.length) return;
        if (a && z) { const g = T(z[0] - 1) - T(a[0] - 1); t = g > 0 ? a[1] + (z[1] - a[1]) * (T(i) - T(a[0] - 1)) / g : z[1]; }
        else if (z) { if (s0 !== null) { const g = T(z[0] - 1) - s0; t = g > 0 ? now + (z[1] - now) * Math.max(0, T(i) - s0) / g : z[1]; } else t = z[1] - (T(z[0] - 1) - T(i)); }
        else if (a) t = a[1] + T(i) - T(a[0] - 1);
        else if (s0 !== null) t = bus.ts + T(i) - s0; else return;
        const raw = t;
        if (here !== null) { const d = p.at[i] - here, plan = p.t[i] - s0, v = d < 800 ? 8 : Math.max(8, Math.min(22, plan > 0 ? 1.3 * d / plan : 8)); t = Math.max(t, bus.ts + d / v, floor + (p.at[i] - from) / 22); floor = t; from = p.at[i]; }
        t = Math.max(t, now - 20); if (bus) bus.times.push([i, t, raw, u.some(x => x[0] - 1 === i)]);
        if (stop < 0 || i === p.stops.length - 1 || t > now + 5400) return;
        const k = stop + "|" + p.line + "|" + p.dir; if (!arr.has(k)) arr.set(k, []);
        arr.get(k).push({ t, bus, trip, away: bus && here !== null ? i - next : null, occ: bus?.occ ?? null });
      });
    }
    for (const l of arr.values()) l.sort((a, b) => a.t - b.t);
    S = { at: d.t, buses, arr, alerts: d.a.map(([r, title, body]) => ({ lines: r.map(x => pats.get(x)?.[0].line).filter(x => x !== undefined), title, body })).filter(x => x.lines.length), ok: true };
    return S;
  }
  // Metros previstos ahora mismo: avanza desde el último dato hacia la próxima parada, sin pasarse.
  function metres(b, now) {
    if (b.m === null || !b.p) return null; const x = b.times?.[0]; if (!x) return b.m; const goal = b.p.at[x[0]], left = x[1] - b.ts; if (left <= 0) return goal;
    return Math.min(goal, b.m + Math.min(16, (goal - b.m) / left) * Math.max(0, Math.min(60, now - b.ts)));
  }
  // Hora fiable: si el reloj del móvil va adelantado o atrasado, se corrige con la del servidor.
  let skew = 0; const seen = [];
  function sync(server, local) { if (!(server > 1.7e12)) return; seen.push(server - local); if (seen.length > 12) seen.shift(); const s = Math.max(...seen); skew = Math.abs(s) > 15000 ? s : 0; }
  const clock = () => Date.now() + skew;
  const fresh = now => S.ok && now - S.at < 150;
  let url = null, timer = 0, fails = 0;
  async function poll(cb) {
    clearTimeout(timer); if (document.hidden) return;
    try { const r = await fetch(url, { cache: "no-store", credentials: "omit", signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error("HTTP " + r.status); const d = await r.json(); if (!Array.isArray(d.v) || !Array.isArray(d.u) || !Array.isArray(d.a) || !(d.t > 1.7e9)) throw new Error("formato"); sync(d.n, Date.now()); read(d, clock() / 1000); fails = 0; cb(true); }
    catch { fails++; cb(false); }
    timer = setTimeout(() => poll(cb), Math.min(60000, 6000 * 1.8 ** Math.min(fails, 4)));
  }
  return { read, clock, sync, metres, pats, main, fresh, get state() { return S; }, get on() { return url !== null; }, get failed() { return fails > 0; },
    at: (stop, line, dir) => S.arr.get(stop + "|" + line + "|" + dir) ?? [],
    start(u, cb) { url = u; for (const l of pats.values()) for (const p of l) BusMap.addShape(p.id, p.pts); poll(cb); document.addEventListener("visibilitychange", () => { if (!document.hidden) poll(cb); }); addEventListener("online", () => poll(cb)); } };
})();
if (typeof module !== "undefined") module.exports = Live;
