"use strict";
// Mide la precisión real: guarda lo que se prevé y, cuando el autobús alcanza la parada, compara.
const Meter = (() => {
  const seen = new Map(), prev = new Map(), out = []; let arrivals = 0;
  const BANDS = [[0, 120, "menos de 2 min"], [120, 300, "de 2 a 5 min"], [300, 600, "de 5 a 10 min"], [600, 1200, "de 10 a 20 min"], [1200, 2400, "de 20 a 40 min"]];
  function add(S, now) {
    for (const b of S.buses) {
      if (!b.p || b.m === null) continue; const q = prev.get(b.trip);
      if (q && q.p === b.p && b.ts > q.ts && b.ts - q.ts < 75 && b.m > q.m && b.m - q.m < 1500) b.p.at.forEach((at, i) => {
        const goal = at - 15; if (i === 0 || !(q.m < goal && goal <= b.m)) return; // llegada: a 15 m de la parada
        const real = q.ts + (b.ts - q.ts) * (goal - q.m) / (b.m - q.m), key = b.trip + "|" + i, l = seen.get(key); arrivals++; seen.delete(key);
        for (const x of l ?? []) if (real - x[0] > 0) out.push({ line: b.line, ahead: real - x[0], err: x[1] - real, raw: x[2] - real, pub: x[3] });
      });
      if (!q || b.ts > q.ts) prev.set(b.trip, { p: b.p, m: b.m, ts: b.ts });
      for (const [i, t, raw, pub] of b.times ?? []) { const key = b.trip + "|" + i, l = seen.get(key) ?? seen.set(key, []).get(key); if (!l.length || now - l.at(-1)[0] >= 30) l.push([now, t, raw, pub]); }
    }
  }
  const med = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
  const stat = (l, k) => { const e = l.map(x => x[k]), a = e.map(Math.abs); return { n: l.length, bias: med(e), abs: med(a), in1: a.filter(x => x <= 60).length / l.length, in2: a.filter(x => x <= 120).length / l.length }; };
  return { add, stat, BANDS, get out() { return out; }, get arrivals() { return arrivals; }, band: ([a, b]) => out.filter(x => x.ahead >= a && x.ahead < b) };
})();
if (typeof module !== "undefined") module.exports = Meter;
else {
  const $ = id => document.getElementById(id), t0 = Date.now(), pct = x => Math.round(x * 100) + " %", sec = x => x === null ? "–" : Math.round(Math.abs(x)) + " s"; let last = "";
  const cell = (tag, t) => { const e = document.createElement(tag); e.textContent = t; return e; };
  function show() {
    $("state").textContent = `${Math.floor((Date.now() - t0) / 60000)} min midiendo · ${Live.state.buses.length} autobuses · ${Meter.arrivals} llegadas comprobadas`;
    $("rows").replaceChildren(...Meter.BANDS.map(b => { const l = Meter.band(b), r = document.createElement("tr"); if (l.length < 5) r.append(cell("th", b[2]), cell("td", l.length), cell("td", "…"), cell("td", "…"), cell("td", "…")); else { const s = Meter.stat(l, "err"); r.append(cell("th", b[2]), cell("td", s.n), cell("td", sec(s.abs)), cell("td", pct(s.in1)), cell("td", pct(s.in2))); } return r; }));
    const f = (n, l, k) => { if (l.length < 5) return `${n}: ${l.length} datos`; const s = Meter.stat(l, k); return `${n}: n=${s.n} sesgo=${Math.round(s.bias)}s error=${Math.round(s.abs)}s <=1min=${pct(s.in1)} <=2min=${pct(s.in2)}`; };
    const o = Meter.out; $("raw").textContent = [...Meter.BANDS.flatMap(b => [f(b[2] + " · corregido", Meter.band(b), "err"), f(b[2] + " · Aucorsa sin corregir", Meter.band(b), "raw")]), f("paradas con hora publicada", o.filter(x => x.pub), "err"), f("paradas intermedias", o.filter(x => !x.pub), "err"), ...Net.lines.filter(l => l.net === "A").map(l => f("línea " + l.id, o.filter(x => x.line === l.i && x.ahead < 900), "err"))].join("\n");
  }
  async function tick() {
    try { const r = await fetch("/api/live", { cache: "no-store", credentials: "omit" }); if (!r.ok) throw new Error("HTTP " + r.status); const d = await r.json(), now = Date.now() / 1000; Meter.add(Live.read(d, now), now); last = ""; } catch { last = " · sin conexión, reintentando"; }
    show(); $("state").textContent += last; setTimeout(tick, 7000);
  }
  tick();
}
