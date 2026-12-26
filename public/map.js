"use strict";
// Mapa propio en canvas: funciona sin conexión y no avisa a terceros de lo que miras.
const BusMap = (() => {
  const K = Math.cos(37.88 * Math.PI / 180), P = (lat, lon) => [lon * K, -lat];
  const shapes = Net.shapes.map(s => { const pts = s.pts.map(q => P(q[0], q[1])), cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return { ...s, pts, cum }; });
  const byId = new Map(shapes.map(s => [s.id, s]));
  const addShape = (id, l) => { const p = l.map(q => P(q[0], q[1])), cum = [0]; for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); byId.set(id, { id, pts: p, cum }); };
  const mun = DATA.mun.map(m => m[1].map(r => r.map(c => P(c[1], c[0])))), river = DATA.river.map(l => l.map(q => P(q[0], q[1])));
  const pts = Net.places.map(p => P(p.lat, p.lon));
  const towns = DATA.towns.map((t, i) => { const a = DATA.stops.filter(s => s[4] === i).map(s => P(s[2], s[3])); return { name: t[0], n: a.length, x: a.reduce((s, p) => s + p[0], 0) / a.length, y: a.reduce((s, p) => s + p[1], 0) / a.length }; }).sort((a, b) => (b.name === "Córdoba") - (a.name === "Córdoba") || b.n - a.n);
  const CITY = [P(37.915, -4.835), P(37.858, -4.735)], ALL = [[Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1]))], [Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))]];
  let cv, ctx, W = 0, H = 0, cx, cy, sc = 0, base = 1, opt = { line: null, net: "A", buses: [], sel: null }, bv, bx, onBus, follow = null, disp = new Map(), hits = [], lastT = 0, onStop, col, pad = [0, 0], frame = 0;
  const xy = p => [(p[0] - cx) * sc + W / 2, (p[1] - cy) * sc + H / 2];
  function at(id, f) { const s = byId.get(id), d = f * s.cum.at(-1); let i = 1; while (i < s.cum.length - 1 && s.cum[i] < d) i++; const g = s.cum[i] - s.cum[i - 1], k = g ? (d - s.cum[i - 1]) / g : 0, a = s.pts[i - 1], b = s.pts[i]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }
  function box([a, b], m = 34) { const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]), h = H - pad[0] - pad[1]; sc = Math.min((W - 2 * m) / (x1 - x0 || 1e-4), (h - 2 * m) / (y1 - y0 || 1e-4)); cx = (x0 + x1) / 2; cy = (y0 + y1) / 2 - (pad[0] - pad[1]) / 2 / sc; }
  function fit() {
    box(ALL); base = sc;
    if (opt.line !== null) { const a = shapes.filter(s => s.line === opt.line).flatMap(s => s.pts), xs = a.map(p => p[0]), ys = a.map(p => p[1]); box([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]]); }
    else if (opt.net === "A") box(CITY, 4);
  }
  const path = l => { ctx.beginPath(); for (let i = 0; i < l.length; i++) { const q = xy(l[i]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } };
  const show = i => opt.line === null ? Net.lines[i].net === opt.net : i === opt.line;
  const draw = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; paint(); }); };
  function paint() {
    if (!W || !col) return; const z = sc / base, boxes = [];
    ctx.fillStyle = col.out; ctx.fillRect(0, 0, W, H); ctx.lineJoin = ctx.lineCap = "round";
    ctx.fillStyle = col.land; ctx.strokeStyle = col.border; ctx.lineWidth = 1;
    for (const m of mun) for (const r of m) { path(r); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    if (z < 5) { ctx.strokeStyle = col.river; ctx.lineWidth = 3 + z; river.forEach(l => { path(l); ctx.stroke(); }); }
    const w = opt.line === null ? Math.min(6, 2.4 + z * .16) : 6;
    for (const s of shapes) if (!show(s.line)) { path(s.pts); ctx.strokeStyle = col.ghost; ctx.lineWidth = 1.6; ctx.stroke(); }
    for (const s of shapes) if (show(s.line)) { path(s.pts); ctx.strokeStyle = col.land; ctx.lineWidth = w + 2.4; ctx.stroke(); ctx.strokeStyle = col.lines[s.line]; ctx.lineWidth = w; ctx.stroke(); }
    const vis = []; Net.places.forEach((p, i) => { if (!p.lines.some(show)) return; const q = xy(pts[i]); if (q[0] > -9 && q[1] > -9 && q[0] < W + 9 && q[1] < H + 9) vis.push([i, q]); });
    const far = opt.line === null && opt.net === "A" && sc / 111.2 < 62; if (far) for (let i = vis.length; i--;) if (Net.places[vis[i][0]].lines.length < 7) vis.splice(i, 1);
    const rad = far ? 5 : opt.line !== null ? Math.min(6.5, 3.4 + z * .08) : z < 9 && opt.net === "A" ? 0 : Math.min(6, 2.5 + z * .1);
    if (rad) for (const [i, q] of vis) { ctx.beginPath(); ctx.arc(q[0], q[1], rad, 0, 7); ctx.fillStyle = col.land; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = col.ink; ctx.stroke(); }
    if (opt.sel !== null) { const q = xy(pts[opt.sel]); ctx.beginPath(); ctx.arc(q[0], q[1], 11, 0, 7); ctx.fillStyle = col.accent; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = "#fff"; ctx.stroke(); }
    const label = (t, x, y, size) => { ctx.font = `600 ${size}px -apple-system, system-ui, sans-serif`; const tw = ctx.measureText(t).width; if (x + tw > W - 6) x -= tw + 20; const b = [x - 4, y - 10, x + tw + 4, y + 9]; if (b[0] < 2 || y < pad[0] || y > H - pad[1] || boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) return; boxes.push(b); ctx.lineWidth = 4; ctx.strokeStyle = col.land; ctx.strokeText(t, x, y + 5); ctx.fillStyle = col.ink; ctx.fillText(t, x, y + 5); };
    if (opt.sel !== null) { const q = xy(pts[opt.sel]); label(Net.places[opt.sel].name, q[0] + 17, q[1], 15); }
    if (z < 7) for (const t of towns) { const q = xy([t.x, t.y]); if (q[0] > 0 && q[0] < W) label(t.name, q[0] + 9, q[1], t.name === "Córdoba" ? 17 : 14); }
    else vis.filter(([i]) => z > 13 || opt.line !== null || Net.places[i].lines.length > 7).sort((a, b) => Net.places[b[0]].lines.length - Net.places[a[0]].lines.length).slice(0, 60).forEach(([i, q]) => label(Net.places[i].name, q[0] + 10, q[1], 13));
  }
  // Autobuses en una capa aparte. Los que van en directo avanzan por su recorrido; los de horario salen en hueco.
  function buses(now) {
    if (!W || !col) return; const dt = Math.min(1, (now - lastT) / 1000), calm = matchMedia("(prefers-reduced-motion: reduce)").matches; lastT = now; bx.clearRect(0, 0, W, H); hits = []; const seen = new Set();
    const list = opt.buses.filter(b => show(b.line)); if (follow !== null) list.sort((a, b) => (a.id === follow) - (b.id === follow));
    for (const b of list) {
      const f = b.pos ? b.pos() : b.f; let g = b.id === undefined ? undefined : disp.get(b.id); seen.add(b.id); let p, q2 = null;
      if (f !== null && f !== undefined) {
        if (!g || g.shape !== b.shape || Math.abs(g.f - f) > .12 || calm) g = { shape: b.shape, f }; else g.f += (f - g.f) * (1 - Math.exp(-dt / 1.4));
        p = at(b.shape, g.f); q2 = at(b.shape, Math.min(1, g.f + .004)); if (b.id !== undefined) disp.set(b.id, g);
      } else p = P(b.lat, b.lon);
      if (b.id === follow && follow !== null) { const m = xy(p); if (Math.abs(m[0] - W / 2) > 2 || Math.abs(m[1] - (H + pad[0] - pad[1]) / 2) > 2) { cx = p[0]; cy = p[1] - (pad[0] - pad[1]) / 2 / sc; paint(); } }
      const [x, y] = xy(p); if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue;
      const l = Net.lines[b.line], t = l.id.replace("M-", ""), r = (b.id === follow && follow !== null ? 1.2 : 1) * Math.min(1, .46 + sc / 111.2 / 190); bx.save(); bx.translate(x, y); bx.scale(r, r);
      if (b.live && q2) { const w = xy(q2), an = Math.atan2(w[1] - y, w[0] - x); if (w[0] !== x || w[1] !== y) { bx.save(); bx.rotate(an); bx.beginPath(); bx.moveTo(27, 0); bx.lineTo(13, -9); bx.lineTo(13, 9); bx.closePath(); bx.fillStyle = "#fff"; bx.fill(); bx.beginPath(); bx.moveTo(24, 0); bx.lineTo(12, -6.5); bx.lineTo(12, 6.5); bx.closePath(); bx.fillStyle = l.color; bx.fill(); bx.restore(); } }
      bx.beginPath(); bx.roundRect(-18, -12, 36, 24, 9); bx.fillStyle = b.live ? l.color : col.land; bx.fill(); bx.lineWidth = b.live ? 2.5 : 3; bx.strokeStyle = b.live ? "#fff" : col.lines[b.line]; if (!b.live) bx.setLineDash([4, 3]); bx.stroke(); bx.setLineDash([]);
      bx.font = '700 16px "Barlow Semi Condensed", sans-serif'; bx.textAlign = "center"; bx.fillStyle = b.live ? l.ink : col.ink; bx.fillText(t, 0, 5.5); bx.restore(); hits.push([b, x, y]);
    }
    for (const k of disp.keys()) if (!seen.has(k)) disp.delete(k);
  }
  let prev = 0; function loop(t) { requestAnimationFrame(loop); if (t - prev < 48 || document.hidden || !cv.clientWidth) return; prev = t; buses(t); }
  function colors() { const e = document.getElementById("probe"), g = v => { e.style.color = v; return getComputedStyle(e).color; }; col = { out: g("var(--m-out)"), land: g("var(--m-land)"), border: g("var(--m-border)"), river: g("var(--m-river)"), ghost: g("var(--m-ghost)"), ink: g("var(--ink)"), accent: g("var(--red)"), lines: Net.lines.map(l => g(`light-dark(color-mix(in srgb, ${l.color} ${l.ink === "#111111" ? 82 : 100}%, #333), color-mix(in srgb, ${l.color} 78%, white))`)) }; draw(); }
  function zoom(k, x = W / 2, y = H / 2) { const n = Math.max(base * .7, Math.min(base * 160, sc * k)), r = 1 / sc - 1 / n; cx += (x - W / 2) * r; cy += (y - H / 2) * r; sc = n; draw(); }
  function init(canvas, over, cb, cbBus) {
    cv = canvas; ctx = cv.getContext("2d"); bv = over; bx = bv.getContext("2d"); onStop = cb; onBus = cbBus; requestAnimationFrame(loop);
    const ro = new ResizeObserver(() => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; const d = Math.min(2, devicePixelRatio || 1), first = !W || Math.abs(w - W) > 40; W = w; H = h; cv.width = w * d; cv.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); bv.width = w * d; bv.height = h * d; bx.setTransform(d, 0, 0, d, 0, 0); if (first) { fit(); if (follow !== null) sc = Math.max(sc, base * 26); if (opt.sel !== null) focus(opt.sel); } paint(); });
    ro.observe(cv);
    const ps = new Map(); let moved = 0, gap = 0; const pos = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); if (!ps.size) moved = 0; ps.set(e.pointerId, pos(e)); gap = 0; });
    cv.addEventListener("pointermove", e => { const o = ps.get(e.pointerId), q = pos(e); if (!o) return; ps.set(e.pointerId, q);
      if (ps.size === 1) { moved += Math.hypot(q[0] - o[0], q[1] - o[1]); if (moved > 6) { follow = null; cx -= (q[0] - o[0]) / sc; cy -= (q[1] - o[1]) / sc; draw(); } }
      else if (ps.size === 2) { moved = 99; const [a, b] = [...ps.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) zoom(g / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = g; } });
    const up = e => { if (!ps.delete(e.pointerId)) return; gap = 0; if (e.type !== "pointerup" || moved > 6) return; const q = pos(e); const near = hits.map(([b, x, y]) => [b, Math.hypot(x - q[0], y - q[1])]).sort((a, b) => a[1] - b[1])[0]; if (near && near[1] < 22 && near[0].id !== undefined) return onBus(near[0].id); let best = 24, hit = -1; Net.places.forEach((p, i) => { if (!p.lines.some(show)) return; const s = xy(pts[i]), d = Math.hypot(s[0] - q[0], s[1] - q[1]); if (d < best) { best = d; hit = i; } }); if (hit >= 0) onStop(hit); };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("wheel", e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0015), ...pos(e)); }, { passive: false });
    cv.addEventListener("keydown", e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m) { cx += m[0] * 60 / sc; cy += m[1] * 60 / sc; draw(); e.preventDefault(); } else if (e.key === "+") zoom(1.5); else if (e.key === "-") zoom(1 / 1.5); });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", colors); new MutationObserver(colors).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    colors(); document.fonts?.ready.then(draw);
  }
  function focus(i) { opt.sel = i; if (W) { cx = pts[i][0]; cy = pts[i][1]; sc = base * 24; draw(); } }
  return { init, addShape, follow(id) { follow = id; opt.sel = null; if (id !== null) sc = Math.max(sc, base * 26); draw(); }, zoom, focus(i) { follow = null; focus(i); }, fit: () => { follow = null; opt.sel = null; fit(); draw(); }, set(o, refit) { opt = { ...opt, ...o }; if (!refit && Object.keys(o).join() === "buses") return; if (refit && W) { follow = null; opt.sel = null; fit(); } draw(); }, pad: (a, b) => { pad = [a, b]; }, screen: i => xy(pts[i]) };
})();
