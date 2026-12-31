"use strict";
// Une las dos redes: Consorcio (hora exacta por viaje) y Aucorsa (hora de cabecera o frecuencia). Sin DOM ni red.
const Net = (() => {
  const E = Engine, C0 = DATA.stops.length, WALK = 60; // metros por minuto, ya con rodeos
  const tidy = s => s.trim().replace(/([\s\d])V$/, (_, a) => (a === " " ? "" : a)).replace(/ De /g, " de ").replace(/ Del /g, " del ").replace(/ La /g, " la ").replace("Villlaviciosa", "Villaviciosa").replace("Villlarubia", "Villarrubia")
    .replace(/\b(Ii|Iii|Iv|Vi|Vii|Viii|Ix|Xi|Xii|Xiii|Xiv|Xv)\b/g, x => x.toUpperCase()).replace(/\s+([.,)])/g, "$1").replace(/\(\s+/g, "(").replace(/(\S)\(/g, "$1 (").replace(/\b(Avda|Sta|Fdez|Esc)\.?(?=[A-ZÁÉÍÓÚ]|\s)/g, "$1.").replace(/\.(?=[A-ZÁÉÍÓÚ][a-zñáéíóú]{3})/g, ". ").replace(/\bAvda\.(?=\S)/g, "Avda. ").replace(/ De (?=[A-Z])/g, " de ").replace(/ Y (?=[A-ZO])/g, " y ").replace(/´/g, "’").replace(/\b(D|d)e Los\b/g, "de los").replace(/\s{2,}/g, " ").trim();
  const stops = [
    ...DATA.stops.map(s => ({ key: s[0], code: null, name: tidy(s[1]), lat: s[2], lon: s[3], town: s[4] })),
    ...URBAN.stops.map(s => ({ key: "A" + s[0], code: s[0], name: tidy(s[1]).replace(/^Renfe\s?[-–]\s?/, "Renfe – "), lat: s[2], lon: s[3], town: null }))
  ];
  const SHADE = { "M-110": "#0A7370", "M-140": "#A3158C", "M-211": "#B8450B", "M-212": "#7430D9", "M-220": "#C8102E", "M-221": "#8A5A00", "M-230": "#0067A3", "M-242": "#137A3A", "M-243": "#C02F68", "M-250": "#1C49D8" };
  const ink = c => { const n = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), l = .2126 * n[0] + .7152 * n[1] + .0722 * n[2]; return 1.05 / (l + .05) >= (l + .05) / .055 ? "#ffffff" : "#111111"; };
  const lines = [
    ...URBAN.lines.map(l => ({ net: "A", id: l.id, long: l.long, color: l.color, notes: l.notes, dirs: l.dirs.map(d => ({ ...d, stops: d.stops.map(s => s + C0), pts: E.decode(d.shape) })) })),
    ...DATA.routes.map((r, i) => ({ net: "C", id: r[1], long: r[2].replace(/ - /g, " – "), color: SHADE[r[1]], notes: {}, route: i })).sort((a, b) => a.id.localeCompare(b.id))
  ].map((l, i) => ({ ...l, i, ink: ink(l.color) }));
  const byRoute = []; lines.forEach(l => { if (l.net === "C") byRoute[l.route] = l; });

  // Lugares: paradas con el mismo nombre a menos de 250 m (los dos sentidos, o una terminal con varias dársenas).
  const metres = (a, b) => Math.hypot((a.lat - b.lat) * 111200, (a.lon - b.lon) * 87760);
  const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/· dir\. centro/, "").replace(/[^a-z0-9]/g, "");
  const nameKey = s => /^renfe – est|^estación de autobuses c/i.test(s.name) ? "estacion" : norm(s.name);
  const places = [], placeOf = [];
  stops.forEach((s, i) => {
    const k = nameKey(s); let p = places.find(p => p.k === k && metres(stops[p.stops[0]], s) < 250);
    if (!p) places.push(p = { k, name: k === "estacion" ? "Estación de Autobuses y Renfe" : s.name.replace(/ · dir\. centro$/, ""), stops: [] });
    p.stops.push(i); placeOf[i] = places.indexOf(p);
  });
  const lineSet = stops.map(() => new Set());
  URBAN.lines.forEach((_, i) => lines[i].dirs.forEach(d => d.stops.forEach(s => lineSet[s].add(i))));
  DATA.patterns.forEach(p => p[3].forEach(s => lineSet[s].add(byRoute[p[0]].i)));
  places.forEach(p => { p.lines = [...new Set(p.stops.flatMap(s => [...lineSet[s]]))].sort((a, b) => a - b); p.lat = stops[p.stops[0]].lat; p.lon = stops[p.stops[0]].lon; p.key = stops[p.stops[0]].key;
    p.area = stops[p.stops[0]].town !== null ? DATA.towns[stops[p.stops[0]].town][0] : "Córdoba"; p.codes = p.stops.map(s => stops[s].code).filter(Boolean); });

  const NOON = 15 * 60, DAWN = 180;
  const dayType = n => { const w = E.weekday(n); return w === 6 || E.HOLIDAYS.has(n) ? 2 : w === 5 ? 1 : 0; };
  const holidays = n => (n >= 20261223 && n <= 20270106); // vacaciones escolares de Navidad: sin servicio lectivo
  // Nochebuena y Nochevieja: última salida desde cabecera publicada en 2025 (y casi igual en 2023). La vuelta conserva su desfase habitual.
  const EVE = { 11: 1215, E: 1185, N: 1140, N1: 1215, O1: 1175, O2: 1185, T: 1185 }, eve = n => n % 10000 === 1224 || n % 10000 === 1231, short = new Map();
  const lastOf = s => s.f ? s.f[1] : s.t.at(-1)[0];
  function sched(l, d, n) {
    if (l.id === "RB" && holidays(n)) return null;
    const type = dayType(n), s = l.dirs[d].sched[type]; if (!s || !eve(n)) return s;
    const key = l.i + "|" + d + "|" + type; if (short.has(key)) return short.get(key);
    const out = l.dirs[0].sched[type], cut = (EVE[l.id] ?? 1200) + (d && out ? Math.max(0, lastOf(s) - lastOf(out)) : 0);
    let r; if (s.f) r = { ...s, f: [s.f[0], Math.min(s.f[1], cut), s.f[2], s.f[3]] };
    else { // con horas fijas, la última ida es la publicada y su vuelta sale al terminarla
      const go = EVE[l.id] ?? 1200, turn = l.dirs[0].off.at(-1), extra = EVE[l.id] && out && !out.t.some(t => t[0] === go), end = d ? go + turn + 10 : go;
      const t = s.t.filter(t => t[0] <= end); if (extra) t.push([d ? go + turn : go, ""]); r = t.length ? { ...s, t } : null;
    }
    short.set(key, r); return r;
  }
  const usable = (f, n) => f !== "x" && !(f === "v" && E.weekday(n) !== 4);
  // Primer paso por la parada i a partir de min. freq indica «cada N minutos»; at es entonces la hora esperada.
  const api = { live: null }; // directo: (línea, sentido, parada, día, minuto) -> próxima llegada o null
  function depart(l, d, i, n, min) {
    const v = api.live && l.net === "A" ? api.live(l.i, d, l.dirs[d].stops[i], n, min) : null; if (v) return v;
    if (min < DAWN) { // de madrugada aún puede faltar el último autobús de la noche anterior
      const y = timed(l, d, i, E.addDays(n, -1), min + 1440); if (y) return { ...y, at: y.at - 1440, max: y.max === undefined ? undefined : y.max - 1440, night: true };
    }
    return timed(l, d, i, n, min);
  }
  function timed(l, d, i, n, min) {
    const s = sched(l, d, n), off = l.dirs[d].off[i]; if (!s) return null;
    if (s.f) {
      const [a, b, am, pm] = s.f; if (min > b + off) return null;
      if (min < a + off) return { at: a + off, freq: min - off < NOON ? am : pm, first: true };
      const f = min - off < NOON ? am : pm; return { at: Math.min(min + f / 2, b + off), freq: f, max: Math.min(min + f, b + off) };
    }
    const t = s.t.find(t => usable(t[1], n) && t[0] + off >= Math.floor(min)); return t ? { at: t[0] + off, flag: t[1], start: t[0] } : null;
  }
  // Cada cuántos minutos pasa una línea por una parada a esa hora; null si va con horas fijas o sin servicio.
  function headway(l, d, i, n, min) { const s = l.net === "A" ? sched(l, d, n) : null, off = l.net === "A" ? l.dirs[d].off[i] : 0; return s?.f && min >= s.f[0] + off - 5 && min <= s.f[1] + off ? (min - off < NOON ? s.f[2] : s.f[3]) : null; }
  // Panel de un lugar: una fila por línea y destino, con el siguiente servicio (hoy o los próximos días).
  function board(place, n, min) {
    const rows = [], mine = new Set(places[place].stops);
    lines.forEach(l => { if (l.net === "A") l.dirs.forEach((d, di) => {
      const i = d.stops.findIndex((s, i) => mine.has(s) && i < d.stops.length - 1); if (i < 0) return;
      for (let k = 0; k < 8; k++) {
        const day = E.addDays(n, k), x = depart(l, di, i, day, k ? 0 : min); if (!x) continue;
        const y = x.freq ? null : depart(l, di, i, day, x.at + 1);
        rows.push({ line: l, dir: di, i, stop: d.stops[i], dest: d.dest, day, ...x, wait: k * 1440 + x.at - min, max: x.max ? x.max - min : null, then: y && !y.freq ? y.at : null, approx: i > 0 }); break;
      }
    }); });
    const groups = new Map();
    for (const s of mine) if (s < C0) for (const u of E.upcoming(s, n, Math.floor(min), Infinity)) {
      const l = byRoute[u.route], dest = DATA.towns[DATA.stops[u.dest][4]][0], k = l.i + "|" + u.dir; const g = groups.get(k);
      if (!g) groups.set(k, { line: l, dir: u.dir, stop: s, i: u.i, dest, day: u.day, at: u.at, wait: u.wait + Math.floor(min) - min, trip: u, then: null, approx: false });
      else if (g.then === null && u.day === g.day) g.then = u.at;
    }
    return [...rows, ...groups.values()].sort((a, b) => a.wait - b.wait || a.line.i - b.line.i);
  }
  let near = null;
  function neighbours(s) {
    if (!near) near = stops.map(() => null);
    return near[s] ||= stops.map((x, j) => [j, metres(stops[s], x)]).filter(([j, m]) => j !== s && m <= 400).map(([j, m]) => [j, Math.max(1, Math.ceil(m / WALK))]);
  }
  const around = ids => { const m = new Map(); ids.forEach(s => m.set(s, 0)); ids.forEach(s => neighbours(s).forEach(([j, w]) => { if (!m.has(j) || m.get(j) > w) m.set(j, w); })); return m; };

  // Llegada más temprana con hasta tres autobuses, por rondas.
  function route(src, dst, n, min, ban = new Set()) {
    const N = stops.length, INF = 1e9; let prev = new Float64Array(N).fill(INF); const R = [null], W = [null]; let found = [];
    src.forEach((w, s) => { prev[s] = min + w; }); let bestEnd = INF;
    const trips = E.dayTrips(n), foot = (k, s) => k === 1 ? src.get(s) ?? 99 : 0; // en la primera subida, el mismo autobús se coge donde menos andes
    for (let k = 1; k <= 3; k++) {
      const cur = prev.slice(), r = new Map(), slack = k > 1 ? 2 : 0;
      const put = (s, a, x) => { if (a < cur[s] && a < bestEnd) { cur[s] = a; r.set(s, x); } };
      for (const l of lines) if (l.net === "A" && !(k === 1 && ban.has(l.i))) l.dirs.forEach((d, di) => {
        if (d.sched.some(s => s?.f)) { let b = null;
          d.stops.forEach((st, i) => {
            const a = b ? (b.live && api.reach?.(b.trip, i, b.at)) || b.at - d.off[b.i] + d.off[i] : 0;
            if (b) put(st, a, { line: l, dir: di, a: b.i, b: i, dep: b.at, arr: a, freq: b.freq, live: b.live, tid: b.trip, from: d.stops[b.i], to: st });
            if (prev[st] < INF) { const x = depart(l, di, i, n, prev[st] + slack); if (x && (!b || (x.live && b.live && x.trip === b.trip ? foot(k, st) < foot(k, d.stops[b.i]) : x.at - d.off[i] + (x.live ? 0 : .8 * foot(k, st)) < b.at - d.off[b.i] + (b.live ? 0 : .8 * foot(k, d.stops[b.i]))))) b = { ...x, i }; }
          });
        } else for (const [day, back] of min < DAWN ? [[E.addDays(n, -1), 1440], [n, 0]] : [[n, 0]]) for (const t of sched(l, di, day)?.t ?? []) { if (!usable(t[1], day)) continue; let b = -1; const t0 = t[0] - back;
          d.stops.forEach((st, i) => { const a = t0 + d.off[i];
            if (b >= 0) put(st, a, { line: l, dir: di, a: b, b: i, dep: t0 + d.off[b], arr: a, from: d.stops[b], to: st, flag: t[1] });
            if (prev[st] + slack <= a && (b < 0 || k === 1 && foot(k, st) < foot(k, d.stops[b]))) b = i; }); }
      });
      for (const t of trips) { const p = DATA.patterns[t.p], l = byRoute[p[0]]; if (k === 1 && ban.has(l.i)) continue; let b = -1;
        p[3].forEach((st, i) => { const a = t.start + p[4][i];
          if (b >= 0) put(st, a, { line: l, dir: p[1], a: b, b: i, dep: t.start + p[4][b], arr: a, from: p[3][b], to: st, trip: t });
          if (!p[5].includes(i) && prev[st] + slack <= a && (b < 0 || k === 1 && foot(k, st) < foot(k, p[3][b]))) b = i; }); }
      const w = new Map();
      for (const [s, x] of r) for (const [j, m] of neighbours(s)) if (x.arr + m < cur[j]) { cur[j] = x.arr + m; w.set(j, s); }
      R[k] = r; W[k] = w;
      let end = -1; dst.forEach((m, s) => { if (r.has(s) && !w.has(s) && cur[s] + m < bestEnd) { bestEnd = cur[s] + m; end = s; } });
      if (end >= 0) {
        const legs = []; let s = end, q = k;
        while (q > 0) { if (W[q].has(s)) s = W[q].get(s); if (R[q].has(s)) { const x = R[q].get(s); legs.unshift(x); s = x.from; } q--; }
        const first = legs[0], leave = first.freq && !first.first ? min : first.dep - (src.get(first.from) ?? 0);
        found.push({ legs, leave: Math.max(min, leave), arr: bestEnd, startWalk: src.get(first.from) ?? 0, endWalk: dst.get(end), day: n });
      }
      prev = cur;
    }
    return found;
  }
  // Precio con la tarjeta del Consorcio y en billetes sueltos. Con más de un autobús es aproximado.
  function price(legs) {
    let card = 0, single = 0, metro = false;
    legs.forEach((x, i) => {
      const c = x.line.net === "C", f = c ? E.fare(stops[x.from].town, stops[x.to].town) : null;
      single += c ? f.single : 130;
      if (c && !metro) { card += f.card; metro = true; }
      else if (c) card += x.dep - legs[0].dep <= 90 ? 43 : f.card; // el transbordo vale 90 minutos
      else if (i === 0 || legs[i - 1].line.net !== x.line.net) card += 43;
    });
    return { card, single, approx: legs.length > 1 || legs.some(x => x.line.net === "A" && !/^\d+$|^C2$/.test(x.line.id)) };
  }
  // Desde donde estás: paradas a las que llegas andando, con sus minutos.
  const reachable = me => { const l = stops.map((s, i) => [i, metres(me, s)]).sort((a, b) => a[1] - b[1]); return new Map(l.filter(([, m], k) => m <= 900 || k < 4 && m <= 2500).map(([i, m]) => [i, Math.max(1, Math.ceil(m / WALK))])); };
  function plan(from, to, n, min) {
    const src = from instanceof Map ? from : around(from), dst = around(to), out = [], ban = new Set(), seen = new Set();
    for (let k = 0; k < 4; k++) {
      const got = route(src, dst, n, min, ban); if (!got.length) break;
      for (const j of got) { const key = j.legs.map(x => x.line.i).join(); if (!seen.has(key)) { seen.add(key); out.push({ ...j, ...price(j.legs) }); } }
      ban.add(got.at(-1).legs[0].line.i);
    }
    const best = Math.min(...out.map(j => j.arr));
    // La siguiente salida de la mejor opción si va con hora fija.
    const top = out.find(j => j.arr === best);
    if (top && !top.legs[0].freq) for (let t = top.legs[0].dep + 1, c = 0; c < 4; c++) { const g = route(src, dst, n, t).at(-1); if (!g || g.legs[0].freq) break; const key = g.legs.map(x => x.line.i + "@" + x.dep).join(); if (!seen.has(key)) { seen.add(key); out.push({ ...g, ...price(g.legs) }); } t = g.legs[0].dep + 1; }
    return out.filter(j => !out.some(o => o !== j && o.leave >= j.leave && o.arr <= j.arr && o.legs.length <= j.legs.length && (o.leave > j.leave || o.arr < j.arr || o.legs.length < j.legs.length)))
      .filter((j, _, all) => !all.some(o => o.legs.length < j.legs.length && o.arr <= j.arr + 6 && o.leave >= j.leave - 10)).sort((a, b) => a.arr - b.arr).slice(0, 6);
  }
  // Autobuses en marcha, solo de viajes con hora conocida.
  function running(n, min) {
    const out = E.running(n, min).map(b => ({ line: byRoute[b.route].i, shape: "c" + b.shape, f: b.f }));
    for (const l of lines) if (l.net === "A") l.dirs.forEach((d, di) => { for (const [day, more] of min < DAWN ? [[E.addDays(n, -1), 1440], [n, 0]] : [[n, 0]])
      for (const t of sched(l, di, day)?.t ?? []) { const m = min + more - t[0], o = d.off; if (!usable(t[1], day) || m < 0 || m > o.at(-1)) continue;
        let i = 0; while (i < o.length - 2 && o[i + 1] <= m) i++; const g = o[i + 1] - o[i], k = g ? Math.min(1, (m - o[i]) / g) : 1;
        out.push({ line: l.i, shape: "a" + l.i + di, f: d.pos[i] + (d.pos[i + 1] - d.pos[i]) * k }); } });
    return out;
  }
  const shapes = [];
  lines.forEach(l => { if (l.net === "A") l.dirs.forEach((d, di) => shapes.push({ id: "a" + l.i + di, line: l.i, pts: d.pts })); });
  E.lines.forEach((pts, i) => shapes.push({ id: "c" + i, line: byRoute[DATA.patterns.find(p => p[2] === i)[0]].i, pts }));
  return { api, stops, lines, places, placeOf, lineSet, norm, metres, dayType, sched, usable, headway, depart, board, plan, reachable, running, shapes, C0, NOON, holidays, eve };
})();
if (typeof module !== "undefined") module.exports = Net;
