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
  // Ritmo medido el domingo 27-12-2026 (444 lecturas): % real/previsto de cada tramo, en el orden de los recorridos; 0 = sin datos. La 9 no está porque empeoraba.
  // Domingos y festivos usan la primera tabla; el resto de días, la segunda. Nunca pesan más que MIX frente a la previsión de Aucorsa.
  const SUNDAY = { 0: "0 92 150 95 165 141 82 117 102 116 110 158 0 0 83 129 83 129 113 95 150 113 79 63 63 77 95 0 0", 1: "0 109 167 199 156 108 129 174 140 235 152 162 131 133 144 130 109 96 100 118 0 0 0 52 72 45 91 69 64 55 108 57 86 62 96 71 53 69 69 60 58 78 0", 2: "0 115 94 139 145 178 175 157 159 167 148 174 142 183 220 143 177 194 123 144 0 100 123 130 149 124 109 103 132 0 0 131 131 146 0 120 139 109 105 212 134 127 131 214 148 109 107 139 162 139 88 0 0", 3: "0 88 158 190 106 128 147 136 104 146 106 168 179 101 154 80 61 79 107 115 70 93 0 0 96 107 127 75 63 66 86 120 112 132 123 92 90 100 118 88 0", 4: "0 96 142 174 74 99 119 110 114 97 99 113 109 93 124 0 0 0 0 0 134 96 112 96 0 0 0 77 72 87 103 67 78 90 92 108 74 100 106 84 105 125 106 81 104 81 78 0 0", 5: "0 132 123 115 119 143 105 183 99 157 98 122 77 110 82 134 117 95 91 92 103 108 121 0 0 81 104 103 109 69 73 90 102 119 104 114 120 101 90 128 113 80 73 89 0", 6: "0 125 100 104 150 121 147 95 107 0 106 170 123 112 134 137 93 86 0 0 73 124 157 140 166 131 74 101 114 126 109 110 87 75 114 78 107 79 86 108 0 0", 7: "0 106 118 99 127 105 104 171 145 111 84 78 76 84 96 85 92 91 0 0 0 72 82 80 130 117 123 105 77 140 175 195 0 101 121 0 0 0", 9: "0 0 0 0 0 0 0 0 168 75 132 91 82 81 170 81 76 66 0 0 65 0 0 83 63 0 0 0 0 0 0 0 0 0 96 117 80 0 0 0", 10: "0 81 113 160 124 70 92 115 167 70 67 75 96 92 79 80 0 0 0 0 0 0 0 0 64 0 92 59 83 66 107 64 82 93 77 104 71 0", 11: "0 136 87 64 53 61 124 77 131 102 137 62 54 101 122 127 116 112 91 85 67 119 137 105 69 0 0 0 116 103 109 175 147 79 109 73 79 79 88 73 119 191 172 83 86 141 145 93 91 57 59 72 92 104 0", 12: "0 161 168 0 0 0 0 0 0 75 89 87 78 78 75 68 70 81 74 73 65 76 79 0 0 0 67 66 77 74 71 96 80 85 75 0 0 0 0 124 132 157 94 105 0", 13: "0 159 227 113 127 137 225 135 177 137 185 107 154 188 186 106 116 137 120 125 129 150 129 126 86 137 0 0 101 92 127 140 95 67 101 280 0 114 90 73 76 98 62 0 0", 14: "0 63 68 66 61 62 64 62 62 0 0 0 0 0 0 0 0 0 0 0 0 63 84 0" };
  // Además, 45 minutos del jueves 31-12-2026 por la tarde (289 lecturas). Faltan la 3, la 6 y la 14 porque en laborable empeoraban.
  const WEEK = { 0: "0 96 98 94 146 130 73 113 102 118 112 143 0 0 104 134 75 88 119 95 107 83 68 68 95 74 94 140 0", 1: "0 119 151 184 161 109 131 168 131 229 121 163 133 135 138 112 110 84 88 119 0 0 0 48 70 42 99 66 62 63 115 58 88 59 96 67 57 69 62 58 64 79 0", 3: "0 96 146 189 105 132 115 96 70 124 98 141 131 93 161 88 56 77 108 117 76 85 0 0 96 107 116 70 56 87 78 83 99 118 111 91 89 104 104 85 0", 4: "0 52 72 114 70 141 117 98 128 84 98 114 109 92 126 153 81 99 78 95 129 88 88 92 0 0 74 78 70 93 127 68 102 88 91 86 64 121 107 94 101 101 92 80 74 79 78 0 0", 6: "0 128 82 87 154 122 152 110 96 155 94 157 115 113 139 152 100 94 0 0 65 98 161 147 156 134 72 106 117 110 104 112 86 74 115 71 86 88 76 86 91 0", 7: "0 93 104 99 129 102 85 208 143 112 82 81 73 81 95 81 90 90 0 0 0 70 78 78 77 93 93 102 72 106 182 188 70 101 106 0 0 0", 8: "0 87 95 116 98 88 100 90 102 125 100 137 108 102 132 97 108 88 104 74 98 122 93 121 98 0 0 82 107 74 86 131 82 95 109 60 71 72 75 129 82 150 83 61 96 126 76 68 61 92 125 85 0 0", 9: "0 99 142 264 92 98 123 117 178 80 86 90 81 83 137 79 75 64 0 0 58 51 60 83 63 65 88 67 88 71 86 70 117 125 102 109 78 0 0 0", 10: "0 80 128 193 87 85 100 112 160 88 63 73 81 69 63 80 0 0 67 62 63 72 77 67 51 59 64 55 82 63 71 63 81 87 73 102 68 0", 11: "0 140 89 57 48 57 78 75 127 122 93 65 75 104 131 131 105 104 91 88 94 113 130 103 81 90 0 0 97 103 82 127 148 103 91 67 71 78 79 105 123 182 183 85 85 145 132 98 91 63 59 71 86 89 0", 12: "0 115 163 124 117 103 107 70 83 75 75 80 77 76 72 67 68 80 79 75 75 74 85 0 0 88 71 68 75 68 68 86 76 82 72 68 71 91 98 99 61 142 96 105 0", 14: "0 68 68 71 57 59 55 39 42 56 0 0 0 86 157 79 109 75 148 160 119 59 80 0", 23: "0 0 242 154 151 0 180 131 182 158 93 100 99 108 129 97 80 118 77 0 0 63 59 59 100 128 129 135 175 79 0 0 0 0 58 0 0 0 74 0 93 80 110 117 58 0 0 0 0 84 74 75 77 83 0 0 0 0 0 0 0 0 0 130 128 0 60 93 0 0 0", 22: "0 265 271 0 272 153 265 123 143 73 137 155 145 127 139 155 151 134 72 71 70 78 83 86 122 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 74 57 59 60 90 127 105 127 121 98 99 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0", 20: "0 0 0 0 161 166 118 0 0 0 0 0 0 0 0 0 91 97 110 131 81 82 127 98 97 121 214 0 0 126 152 140 116 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0", 21: "0 0 0 0 0 0 88 150 114 138 0 0 0 0 0 0 0 0 0 90 82 105 132 131 103 85 66 66 77 80 79 93 271 279 0 0 0 0 0 0 0 0 0 0 0 153 88 80 80 85 131 103 142 127 72 70 79 71 69 79 74 58 58 63 125 167 237 98 82 62 86 0 0 0 0 0 0 0 0 0 0 0 0 0 0" };
  const paceOf = table => { const m = new Map(); for (const list of pats.values()) { const v = table[list[0].line]?.split(" ") ?? []; let n = 0; for (const p of list) for (let j = 1; j < p.stops.length; j++) { const k = p.stops[j - 1] + ">" + p.stops[j] + "|" + p.line; if (!m.has(k)) m.set(k, +(v[n++] ?? 0) / 100); } } return m; };
  const paces = [paceOf(SUNDAY), paceOf(WEEK)];
  let MIX = .6;
  const madrid = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" });
  const sunday = now => Net.dayType(+madrid.format(new Date((now - 4 * 3600) * 1000)).replaceAll("-", "")) === 2;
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
    const mix = MIX, pace = paces[sunday(now) ? 0 : 1], ups = new Map(d.u.map(x => [x[0], x])), buses = [], arr = new Map(), todo = [];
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
      let floor = 0, from = here, own = 0, known = 0, legs = 0; // ninguna llegada puede exigir al autobús ir más rápido de lo posible
      p.stops.forEach((stop, i) => {
        if (here !== null && (next < 0 || i < next)) return; const a = u.findLast(x => x[0] - 1 <= i), z = u.find(x => x[0] - 1 >= i); let t;
        const T = j => p.t[j]; if (a && a[0] - 1 >= p.t.length || z && z[0] - 1 >= p.t.length) return;
        if (a && z) { const g = T(z[0] - 1) - T(a[0] - 1); t = g > 0 ? a[1] + (z[1] - a[1]) * (T(i) - T(a[0] - 1)) / g : z[1]; }
        else if (z) { if (s0 !== null) { const g = T(z[0] - 1) - s0; t = g > 0 ? now + (z[1] - now) * Math.max(0, T(i) - s0) / g : z[1]; } else t = z[1] - (T(z[0] - 1) - T(i)); }
        else if (a) t = a[1] + T(i) - T(a[0] - 1);
        else if (s0 !== null) t = bus.ts + T(i) - s0; else return;
        const raw = t;
        if (mix && here !== null && i) { // se mezcla con lo que tardan de verdad los autobuses en los tramos que faltan
          const plan = p.t[i] - p.t[i - 1], r = pace.get(p.stops[i - 1] + ">" + p.stops[i] + "|" + p.line), part = i === next ? Math.max(0, Math.min(1, (p.at[i] - here) / Math.max(1, p.at[i] - p.at[i - 1]))) : 1;
          own += part * plan * (r || 1); legs++; if (r) known++; t += mix * known / legs * (bus.ts + own - t);
        }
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
  return { set mix(v) { MIX = v; }, read, clock, sync, metres, pats, main, fresh, get state() { return S; }, get on() { return url !== null; }, get failed() { return fails > 0; },
    at: (stop, line, dir) => S.arr.get(stop + "|" + line + "|" + dir) ?? [],
    start(u, cb) { url = u; for (const l of pats.values()) for (const p of l) BusMap.addShape(p.id, p.pts); poll(cb); document.addEventListener("visibilitychange", () => { if (!document.hidden) poll(cb); }); addEventListener("online", () => poll(cb)); } };
})();
if (typeof module !== "undefined") module.exports = Live;
