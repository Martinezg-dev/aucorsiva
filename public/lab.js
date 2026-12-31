"use strict";
// Laboratorio temporal: guarda instantáneas del directo en este navegador y compara formas de prever la llegada.
const Lab = (() => {
  const BANDS = [[0, 120], [120, 300], [300, 600], [600, 1200], [1200, 2400]];
  const secAt = (p, m) => { let i = 0; while (i < p.at.length - 2 && p.at[i + 1] <= m) i++; const g = p.at[i + 1] - p.at[i]; return p.t[i] + (p.t[i + 1] - p.t[i]) * (g ? Math.max(0, Math.min(1, (m - p.at[i]) / g)) : 0); };
  const med = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; }, q = (a, k) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * k))]; };
  const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; h = Math.imul(h ^ h >>> 15, 0x85ebca6b); h = Math.imul(h ^ h >>> 13, 0xc2b2ae35); return (h ^ h >>> 16) >>> 0; };
  function replay(snaps) {
    const prev = new Map(), open = new Map(), out = [], seg = new Map(), pace = new Map(), last = new Map(); let arrivals = 0;
    for (const { n: now, d } of snaps) {
      const S = Live.read({ a: [], ...d }, now), ups = new Map(d.u.map(x => [x[0], x[2]]));
      for (const b of S.buses) {
        if (!b.p || b.m === null) continue; const p = b.p, k0 = p.id, Q = prev.get(b.trip);
        if (Q && Q.p === p && b.ts > Q.ts && b.ts - Q.ts < 75 && b.m > Q.m && b.m - Q.m < 1500) p.at.forEach((at, i) => {
          const goal = at - 15; if (i === 0 || !(Q.m < goal && goal <= b.m)) return; const real = Q.ts + (b.ts - Q.ts) * (goal - Q.m) / (b.m - Q.m), key = b.trip + "|" + i; arrivals++;
          for (const x of open.get(key) ?? []) if (real > x.now) out.push({ ...x, real, ahead: real - x.now }); open.delete(key);
          const lk = b.trip, L = last.get(lk); if (L && L.i === i - 1) { const sk = p.stops[i - 1] + ">" + p.stops[i] + "|" + p.line; (seg.get(sk) ?? seg.set(sk, []).get(sk)).push([real, real - L.t, b.trip]); } last.set(lk, { i, t: real });
        });
        if (Q && Q.p !== p) { pace.delete(b.trip); last.delete(b.trip); }
        if (!Q || b.ts > Q.ts) { prev.set(b.trip, { p, m: b.m, ts: b.ts }); const h = pace.get(b.trip) ?? pace.set(b.trip, []).get(b.trip); h.push([b.ts, secAt(p, b.m)]); while (h.length > 2 && b.ts - h[0][0] > 420) h.shift(); }
        const h = pace.get(b.trip) ?? [], s0 = secAt(p, b.m), dr = h.length > 1 ? h.at(-1)[0] - h[0][0] : 0, dp = h.length > 1 ? h.at(-1)[1] - h[0][1] : 0, own = dr > 120 ? Math.max(.5, Math.min(2, (dr + 120) / (Math.max(0, dp) + 120))) : 1;
        const u = (ups.get(b.trip) ?? []).filter(x => x[1] > now - 45), next = b.times[0]?.[0]; let hist = b.ts, cover = 0;
        const recent = (i, plan) => { const l = seg.get(p.stops[i - 1] + ">" + p.stops[i] + "|" + p.line)?.filter(z => now - z[0] < 5400).slice(-4); if (!l?.length) return [plan, 0]; const m = l.reduce((a, z) => a + z[1], 0) / l.length; return [(m * l.length + plan) / (l.length + 1), 1]; };
        for (const [i, t, raw, pub] of b.times) {
          const T = p.t[i], z = u.find(x => x[0] - 1 >= i), a = u.findLast(x => x[0] - 1 <= i), P = b.ts + T - s0;
          let A = raw; if (z && !a) { const g = p.t[z[0] - 1] - s0; A = g > 0 ? b.ts + (z[1] - b.ts) * Math.max(0, T - s0) / g : z[1]; }
          const plan = i ? p.t[i] - p.t[i - 1] : 0, frac = i === next && i ? Math.max(0, Math.min(1, (p.at[i] - b.m) / Math.max(1, p.at[i] - p.at[i - 1]))) : 1, [sg, c] = i ? recent(i, plan) : [0, 0]; hist += sg * frac; cover += c;
          const key = b.trip + "|" + i, l = open.get(key) ?? open.set(key, []).get(key); if (l.length && now - l.at(-1).now < 30 || t - now > 2700) continue;
          const o5 = l.find(z => now - z.now <= 330), dr5 = o5 && now - o5.now >= 100 && !o5.zero ? Math.max(-.35, Math.min(.35, (A - o5.A) / (now - o5.now))) : 0;
          l.push({ drift: dr5, p, next, frac: next ? Math.max(0, Math.min(1, (p.at[next] - b.m) / Math.max(1, p.at[next] - p.at[next - 1]))) : 1, now, trip: b.trip, line: p.line, dir: p.dir, i, k: i - next, cur: t, A, P, O: b.ts + (T - s0) * own, H: hist, cover: cover / (i - next + 1), pub, late: h.length ? 0 : 0, dist: p.at[i] - b.m, ts: b.ts, z: z ? z[1] - now : -1 });
        }
      }
    }
    // Tiempos reales por tramo de los demás autobuses (sin contar el propio): lo que daría una tabla aprendida.
    const mean = new Map(); for (const [k, l] of seg) mean.set(k, l);
    for (const x of out) { let t = x.ts, c = 0, n = 0; for (let j = Math.max(1, x.next); j <= x.i; j++) { const plan = x.p.t[j] - x.p.t[j - 1], l = (mean.get(x.p.stops[j - 1] + ">" + x.p.stops[j] + "|" + x.p.line) ?? []).filter(z => z[2] !== x.trip), f = j === x.next ? x.frac : 1; n++; if (l.length) { const s = l.map(z => z[1]).sort((a, b) => a - b), m = s[Math.floor(s.length / 2)]; t += f * (m * l.length + plan * .7) / (l.length + .7); c++; } else t += f * plan; } x.H2 = t; x.cov = c / n; }
    // Prueba en el tiempo: la tabla sólo conoce lo ocurrido antes del corte y se examina con lo previsto después.
    const lo = snaps[0].n, hi = snaps.at(-1).n, cut = lo + (hi - lo) * .6, test = out.filter(x => x.now >= cut);
    for (const x of test) for (const sk of [0, 1]) { let t = x.ts, c = 0, n = 0; for (let j = Math.max(1, x.next); j <= x.i; j++) { const plan = x.p.t[j] - x.p.t[j - 1], l = (mean.get(x.p.stops[j - 1] + ">" + x.p.stops[j] + "|" + x.p.line) ?? []).filter(z => z[2] !== x.trip && z[0] < cut), f = j === x.next ? x.frac : 1; n++; if (l.length) { const m = med(l.map(z => z[1])), h = sk ? 2 : .7; t += f * (m * l.length + plan * h) / (l.length + h); c++; } else t += f * plan; } x["T" + sk] = t; x.tc = c / n; }
    return { out, arrivals, seg, test };
  }
  const V = { actual: x => x.cur, anclada: x => x.A, ritmoPlan: x => x.P, ritmoBus: x => x.O, historia: x => x.H, "A.7P.3": x => .7 * x.A + .3 * x.P, "A.5P.5": x => .5 * x.A + .5 * x.P, "A.3P.7": x => .3 * x.A + .7 * x.P, "A.5H.5": x => .5 * x.A + .5 * x.H, "A.3H.7": x => .3 * x.A + .7 * x.H, "A.5O.5": x => .5 * x.A + .5 * x.O, tabla: x => x.H2, "A.5T.5": x => .5 * x.A + .5 * x.H2, "A.3T.7": x => .3 * x.A + .7 * x.H2, deriva: x => x.A + x.drift * Math.max(0, x.A - x.now), derivaM: x => x.A + .5 * x.drift * Math.max(0, x.A - x.now), "T+derivaM": x => .5 * x.A + .5 * x.H2 + .4 * x.drift * Math.max(0, x.A - x.now) };
  const line = (n, e) => { const a = e.map(Math.abs); return `${n}: ${Math.round(med(a))}s sesgo${Math.round(med(e))} 1m${Math.round(a.filter(x => x <= 60).length / a.length * 100)} 2m${Math.round(a.filter(x => x <= 120).length / a.length * 100)} p80=${Math.round(q(a, .8))}`; };
  // Regresión robusta (mínimo error absoluto) por repesado.
  function fit(l, F) {
    const n = F(l[0]).length; let w = l.map(() => 1), b = Array(n).fill(0);
    for (let it = 0; it < 12; it++) {
      const M = Array.from({ length: n }, () => Array(n + 1).fill(0)); l.forEach((x, j) => { const f = F(x), y = x.real - x.ts; for (let r = 0; r < n; r++) { for (let c = 0; c < n; c++) M[r][c] += w[j] * f[r] * f[c]; M[r][n] += w[j] * f[r] * y; } });
      for (let r = 0; r < n; r++) M[r][r] += 1e-6 * (M[r][r] + 1); for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; [M[c], M[p]] = [M[p], M[c]]; for (let r = 0; r < n; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let q = c; q <= n; q++) M[r][q] -= k * M[c][q]; } }
      b = M.map((r, k) => r[n] / r[k]); w = l.map(x => { const f = F(x), e = Math.abs(x.real - x.ts - f.reduce((s, v, k) => s + v * b[k], 0)); return 1 / Math.max(8, e) / Math.sqrt(60 + x.ahead * 0 + Math.max(0, x.A - x.ts)); });
    }
    return b;
  }
  const FEAT = { AP: x => [1, x.A - x.ts, x.P - x.ts], APO: x => [1, x.A - x.ts, x.P - x.ts, x.O - x.ts], APH: x => [1, x.A - x.ts, x.P - x.ts, x.H - x.ts], APHO: x => [1, x.A - x.ts, x.P - x.ts, x.H - x.ts, x.O - x.ts], APT: x => [1, x.A - x.ts, x.P - x.ts, x.H2 - x.ts], APTOD: x => [1, x.A - x.ts, x.P - x.ts, x.H2 - x.ts, x.O - x.ts, x.drift * (x.A - x.now)], APk: x => [1, x.A - x.ts, x.P - x.ts, x.k, x.dist / 1000] };
  function report(r) {
    const o = r.out, L = [`llegadas ${r.arrivals} previsiones ${o.length} autobuses ${new Set(o.map(x => x.trip)).size}`]; if (o.length < 200) return L.join("\n");
    // El tramo se elige por lo previsto, no por lo que tardó: es lo que ve quien mira la app.
    const inB = (x, [a, b]) => x.cur - x.now >= a && x.cur - x.now < b;
    for (const b of BANDS) { const l = o.filter(x => inB(x, b)); if (l.length < 30) continue; L.push(`== previsto ${b[0] / 60}-${b[1] / 60} min n=${l.length}`); for (const [n, f] of Object.entries(V)) L.push(line(n, l.map(x => f(x) - x.real))); }
    const half = x => hash(x.trip) & 1;
    for (const [n, F] of Object.entries(FEAT)) { const pr = new Map(), cs = []; for (const h of [0, 1]) { const tr = o.filter(x => half(x) !== h), b = fit(tr, F); cs.push(b.map(v => v.toFixed(2)).join(",")); o.forEach(x => { if (half(x) === h) pr.set(x, x.ts + F(x).reduce((s, v, k) => s + v * b[k], 0)); }); } L.push(`-- ajuste ${n} [${cs.join(" | ")}]`); for (const b of BANDS) { const l = o.filter(x => inB(x, b)); if (l.length > 30) L.push(line(`  ${b[0] / 60}-${b[1] / 60}`, l.map(x => pr.get(x) - x.real))); } }
    L.push(`cobertura tabla ${Math.round(100 * o.reduce((s, x) => s + x.cov, 0) / o.length)}% tramos ${r.seg.size}`); { const l = o.filter(x => x.cov > .8); for (const b of BANDS) { const m = l.filter(x => inB(x, b)); if (m.length > 60) for (const k of ["actual", "tabla", "A.5T.5", "A.3T.7", "ritmoPlan"]) L.push(line(`  con tabla ${b[0] / 60}-${b[1] / 60} n=${m.length} ${k}`, m.map(x => V[k](x) - x.real))); } } L.push("-- por línea (2-20 min)"); for (const l of Net.lines) { const s = o.filter(x => x.line === l.i && x.cur - x.now >= 120 && x.cur - x.now < 1200); if (s.length > 40) L.push(`${l.id} n=${s.length} b=${new Set(s.map(x => x.trip)).size} · ` + ["actual", "anclada", "tabla", "A.5T.5", "deriva"].map(v => { const e = s.map(x => V[v](x) - x.real); return `${v} ${Math.round(med(e.map(Math.abs)))}(${Math.round(med(e))})`; }).join(" ")); }
    L.push("== prueba en el tiempo"); const W = { actual: x => x.cur }; for (const sk of [0, 1]) for (const w of [.3, .5, .7, .9]) W[`T${sk}·${w}c`] = x => x.cur + w * x.tc * (x["T" + sk] - x.cur);
    for (const b of BANDS) { const l = r.test.filter(x => inB(x, b)); if (l.length < 40) continue; L.push(`-- ${b[0] / 60}-${b[1] / 60} n=${l.length}`); for (const [n, f] of Object.entries(W)) L.push(line(n, l.map(x => f(x) - x.real))); }
    for (const z of Net.lines) { const l = r.test.filter(x => x.line === z.i && x.cur - x.now >= 120 && x.cur - x.now < 1200); if (l.length > 30) L.push(`${z.id} n=${l.length} b=${new Set(l.map(x => x.trip)).size} ` + ["actual", "T0·0.5c", "T1·0.5c", "T1·0.7c"].map(k => { const e = l.map(x => W[k](x) - x.real); return `${Math.round(med(e.map(Math.abs)))}(${Math.round(med(e))})`; }).join(" ")); }
    return L.join("\n");
  }
  // Tabla compacta por línea: % real/previsto de cada tramo nuevo, en el orden de los recorridos; 0 = sin datos. Con suma de control.
  const table = r => { const by = new Map(), done = new Set(); for (const list of Live.pats.values()) for (const p of list) for (let j = 1; j < p.stops.length; j++) { const k = p.stops[j - 1] + ">" + p.stops[j] + "|" + p.line; if (done.has(k)) continue; done.add(k); const l = r.seg.get(k) ?? [], plan = p.t[j] - p.t[j - 1]; let v = l.length > 1 && plan > 0 ? Math.round(100 * (med(l.map(z => z[1])) * l.length + plan * .7) / (l.length + .7) / plan) : 0; if (v < 30 || v > 300) v = 0; (by.get(p.line) ?? by.set(p.line, []).get(p.line)).push(v); } return [...by].map(([k, l]) => l.some(v => v) ? `${k}=${l.join(" ")} #${l.reduce((h, v) => (h * 31 + v) % 99991, 7)}` : "").filter(Boolean).join("\n"); };
  return { table, replay, report, V, fit, FEAT, BANDS, med, q, hash };
})();
if (typeof module !== "undefined") module.exports = Lab;
else {
  const $ = id => document.getElementById(id); let db, count = 0;
  const st = mode => db.transaction("s", mode).objectStore("s"), ask = r => new Promise((f, g) => { r.onsuccess = () => f(r.result); r.onerror = () => g(r.error); });
  async function tick() {
    try { const r = await fetch("/api/live", { cache: "no-store", credentials: "omit" }); if (r.ok) { const d = await r.json(), last = tick.t; if (d.t !== last) { tick.t = d.t; await ask(st("readwrite").add({ n: Date.now() / 1000, d: { t: d.t, v: d.v, u: d.u } })); count++; } } } catch { /* se reintenta */ }
    $("state").textContent = `${count} instantáneas guardadas`; setTimeout(tick, 9000);
  }
  async function analyse() {
    const all = await ask(st("readonly").getAll()), T0 = Date.UTC(2026, 11, 30) / 1000, sun = all.filter(x => x.n < T0), day = all.filter(x => x.n > T0); Live.mix = 0;
    const A = Lab.replay(sun).seg, R = Lab.replay(day), lo = day[0].n, hi = day.at(-1).n, cut = lo + (hi - lo) * .5, L = [`domingo ${sun.length}, hoy ${day.length} (${Math.round((hi - lo) / 60)} min), previsiones ${R.out.length}, autobuses ${new Set(R.out.map(x => x.trip)).size}`];
    const pred = (x, S, D, from) => { let t = x.ts, c = 0, n = 0; for (let j = Math.max(1, x.next); j <= x.i; j++) { const plan = x.p.t[j] - x.p.t[j - 1], k = x.p.stops[j - 1] + ">" + x.p.stops[j] + "|" + x.p.line, l = [...(S ? A.get(k) ?? [] : []), ...(D ? (R.seg.get(k) ?? []).filter(z => z[2] !== x.trip && z[0] < from) : [])], f = j === x.next ? x.frac : 1; n++; if (l.length) { t += f * (Lab.med(l.map(z => z[1])) * l.length + plan * .7) / (l.length + .7); c++; } else t += f * plan; } return [t, c / n]; };
    const V = { antes: x => x.cur }; for (const [n, S, D] of [["dom", 1, 0], ["hoy", 0, 1], ["ambos", 1, 1]]) for (const w of [.3, .6, .8]) V[n + w] = x => { const c = x["_" + n] ??= pred(x, S, D, cut); return x.cur + w * c[1] * (c[0] - x.cur); };
    const show = (t, l, ks) => L.push(`${t} n=${l.length} · ` + ks.map(k => { const e = l.map(x => V[k](x) - x.real), a = e.map(Math.abs); return `${k} ${Math.round(Lab.med(a))}(${Math.round(Lab.med(e))}) p80=${Math.round(Lab.q(a, .8))}`; }).join(" | "));
    for (const [name, set, ks] of [["TODO HOY", R.out, ["antes", "dom0.3", "dom0.6", "dom0.8"]], ["SEGUNDA MITAD", R.out.filter(x => x.now >= cut), Object.keys(V)]]) { L.push("== " + name); for (const [a, b] of Lab.BANDS) { const l = set.filter(x => x.cur - x.now >= a && x.cur - x.now < b); if (l.length > 30) show(`${a / 60}-${b / 60}`, l, ks); } }
    for (const z of Net.lines) { const l = R.out.filter(x => x.line === z.i && x.cur - x.now >= 120 && x.cur - x.now < 1200); if (l.length > 40) show("línea " + z.id + " (" + z.i + ")", l, ["antes", "dom0.6"]); }
    const both = new Map(); for (const m of [A, R.seg]) for (const [k, l] of m) both.set(k, [...(both.get(k) ?? []), ...l]); L.push("TABLA AMBOS", Lab.table({ seg: both })); $("raw").textContent = L.join("\n");
  }
  $("go").onclick = analyse;
  const o = indexedDB.open("lab", 1); o.onupgradeneeded = () => o.result.createObjectStore("s", { autoIncrement: true }); o.onsuccess = async () => { db = o.result; count = await ask(st("readonly").count()); tick(); };
}
