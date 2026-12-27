"use strict";
// Mapa propio en canvas: funciona sin conexión y no avisa a terceros de lo que miras.
// Fluidez: el plano se pinta una vez con margen y, al moverlo, solo se desplaza la imagen ya pintada.
const BusMap = (() => {
  const K = Math.cos(37.88 * Math.PI / 180), P = (lat, lon) => [lon * K, -lat], O = P(37.88, -4.78), U = 1000;
  const measure = pts => { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return cum; };
  const trace = (path, pts, shut) => { pts.forEach((q, i) => path[i ? "lineTo" : "moveTo"]((q[0] - O[0]) * U, (q[1] - O[1]) * U)); if (shut) path.closePath(); return path; };
  const shapes = Net.shapes.map(s => { const pts = s.pts.map(q => P(q[0], q[1])); return { ...s, pts, cum: measure(pts), path: trace(new Path2D(), pts) }; });
  const byId = new Map(shapes.map(s => [s.id, s]));
  const addShape = (id, l) => { const pts = l.map(q => P(q[0], q[1])); byId.set(id, { id, pts, cum: measure(pts) }); };
  const land = new Path2D(), river = new Path2D(); DATA.mun.forEach(m => m[1].forEach(r => trace(land, r.map(c => P(c[1], c[0])), true))); DATA.river.forEach(l => trace(river, l.map(q => P(q[0], q[1]))));
  const pts = Net.places.map(p => P(p.lat, p.lon));
  const towns = DATA.towns.map((t, i) => { const a = DATA.stops.filter(s => s[4] === i).map(s => P(s[2], s[3])); return { name: t[0], n: a.length, x: a.reduce((s, p) => s + p[0], 0) / a.length, y: a.reduce((s, p) => s + p[1], 0) / a.length }; }).sort((a, b) => (b.name === "Córdoba") - (a.name === "Córdoba") || b.n - a.n);
  const span = l => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of l) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [[x0, y0], [x1, y1]]; };
  const CITY = span([P(37.915, -4.835), P(37.858, -4.735)]), ALL = span(pts), EDGE = 1.45;
  let cv, ctx, bv, bx, W = 0, H = 0, D = 1, base = 1, col, pad = [0, 0], onStop, onBus, opt = { line: null, net: "A", buses: [], sel: null };
  let cam = { x: 0, y: 0, s: 0 }, shot = null; // cámara actual y cámara con la que se pintó el plano
  let stale = true, moved = 0, glide = null, speed = null, awake = false, follow = null, hits = [], disp = new Map(), lastBus = 0, busy = true, timer = 0, frame = 0;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const xy = p => [(p[0] - cam.x) * cam.s + W / 2, (p[1] - cam.y) * cam.s + H / 2];
  function at(id, f) {
    const s = byId.get(id), d = f * s.cum.at(-1); let a = 1, b = s.cum.length - 1; while (a < b) { const m = (a + b) >> 1; s.cum[m] < d ? a = m + 1 : b = m; }
    const g = s.cum[a] - s.cum[a - 1], k = g ? (d - s.cum[a - 1]) / g : 0, p = s.pts[a - 1], q = s.pts[a]; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  }
  function view([a, b], m = 34) { const h = H - pad[0] - pad[1], s = Math.min((W - 2 * m) / (b[0] - a[0] || 1e-4), (h - 2 * m) / (b[1] - a[1] || 1e-4)); return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 - (pad[0] - pad[1]) / 2 / s, s }; }
  const home = () => { base = view(ALL).s; return opt.line !== null ? view(span(shapes.filter(s => s.line === opt.line).flatMap(s => s.pts))) : opt.net === "A" ? view(CITY, 4) : view(ALL); };
  const show = i => opt.line === null ? Net.lines[i].net === opt.net : i === opt.line;
  function hold(c) { // ni más lejos de la red ni más cerca de lo útil
    c.s = Math.max(base * .7, Math.min(base * 160, c.s)); const mx = W / 3 / c.s, my = H / 3 / c.s;
    c.x = Math.max(ALL[0][0] - mx, Math.min(ALL[1][0] + mx, c.x)); c.y = Math.max(ALL[0][1] - my, Math.min(ALL[1][1] + my, c.y)); return c;
  }
  function to(target, ms = 420) { speed = null; target = hold({ ...target }); if (!shot || still.matches || !awake) { cam = target; moved = 0; glide = null; } else glide = { a: { ...cam }, b: target, t: performance.now(), ms }; wake(); }

  const widths = new Map();
  function paint() {
    if (!W || !col) return; shot = { ...cam }; stale = false; const w0 = W * EDGE, h0 = H * EDGE, s = cam.s, z = s / base, boxes = [], unit = U / s;
    const px = p => [(p[0] - cam.x) * s + w0 / 2, (p[1] - cam.y) * s + h0 / 2], world = () => ctx.setTransform(D * s / U, 0, 0, D * s / U, D * ((O[0] - cam.x) * s + w0 / 2), D * ((O[1] - cam.y) * s + h0 / 2)), screen = () => ctx.setTransform(D, 0, 0, D, 0, 0);
    const mx = (w0 - W) / 2, my = (h0 - H) / 2; screen(); ctx.fillStyle = col.out; ctx.fillRect(0, 0, w0, h0); ctx.lineJoin = ctx.lineCap = "round";
    world(); ctx.fillStyle = col.land; ctx.strokeStyle = col.border; ctx.lineWidth = unit; ctx.fill(land); ctx.stroke(land);
    if (z < 5) { ctx.strokeStyle = col.river; ctx.lineWidth = (3 + z) * unit; ctx.stroke(river); }
    const w = opt.line === null ? Math.min(6, 2.4 + z * .16) : 6;
    ctx.strokeStyle = col.ghost; ctx.lineWidth = 1.6 * unit; for (const q of shapes) if (!show(q.line)) ctx.stroke(q.path);
    for (const q of shapes) if (show(q.line)) { ctx.strokeStyle = col.land; ctx.lineWidth = (w + 2.4) * unit; ctx.stroke(q.path); ctx.strokeStyle = col.lines[q.line]; ctx.lineWidth = w * unit; ctx.stroke(q.path); }
    screen();
    let vis = []; Net.places.forEach((p, i) => { if (!p.lines.some(show)) return; const q = px(pts[i]); if (q[0] > -9 && q[1] > -9 && q[0] < w0 + 9 && q[1] < h0 + 9) vis.push([i, q]); });
    const far = opt.line === null && opt.net === "A" && s / 111.2 < 62; if (far) vis = vis.filter(([i]) => Net.places[i].lines.length >= 7);
    const rad = far ? 5 : opt.line !== null ? Math.min(6.5, 3.4 + z * .08) : z < 9 && opt.net === "A" ? 0 : Math.min(6, 2.5 + z * .1);
    if (rad) { ctx.beginPath(); for (const [, q] of vis) { ctx.moveTo(q[0] + rad, q[1]); ctx.arc(q[0], q[1], rad, 0, 7); } ctx.fillStyle = col.land; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = col.ink; ctx.stroke(); }
    if (opt.sel !== null) { const q = px(pts[opt.sel]); ctx.beginPath(); ctx.arc(q[0], q[1], 11, 0, 7); ctx.fillStyle = col.accent; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = "#fff"; ctx.stroke(); }
    const label = (t, x, y, size) => {
      const k = size + t; ctx.font = `600 ${size}px -apple-system, system-ui, sans-serif`; let tw = widths.get(k); if (tw === undefined) widths.set(k, tw = ctx.measureText(t).width);
      if (x - mx + tw > W - 6 && x - mx < W) x -= tw + 20; const b = [x - 4, y - 10, x + tw + 4, y + 9]; if (b[0] < 2 || boxes.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) return;
      boxes.push(b); ctx.lineWidth = 4; ctx.strokeStyle = col.land; ctx.strokeText(t, x, y + 5); ctx.fillStyle = col.ink; ctx.fillText(t, x, y + 5);
    };
    if (opt.sel !== null) { const q = px(pts[opt.sel]); label(Net.places[opt.sel].name, q[0] + 17, q[1], 15); }
    if (z < 7) for (const t of towns) { const q = px([t.x, t.y]); if (q[0] > 0 && q[0] < w0 && q[1] > 0 && q[1] < h0) label(t.name, q[0] + 9, q[1], t.name === "Córdoba" ? 17 : 14); }
    else vis.filter(([i]) => z > 13 || opt.line !== null || Net.places[i].lines.length > 7).sort((a, b) => Net.places[b[0]].lines.length - Net.places[a[0]].lines.length).slice(0, 70).forEach(([i, q]) => label(Net.places[i].name, q[0] + 10, q[1], 13));
    slide();
  }
  // Mueve la imagen ya pintada hasta donde está la cámara: lo hace la tarjeta gráfica, sin volver a dibujar.
  function slide() { const k = cam.s / shot.s; cv.style.transform = `translate3d(${((shot.x - cam.x) * cam.s).toFixed(2)}px,${((shot.y - cam.y) * cam.s).toFixed(2)}px,0) scale(${k.toFixed(5)})`; }
  const beyond = () => { const k = cam.s / shot.s, room = (EDGE * k - 1) / 2; return k > 2.2 || k < .62 || Math.abs(shot.x - cam.x) * cam.s > W * room || Math.abs(shot.y - cam.y) * cam.s > H * room; };

  const sprites = new Map();
  function sprite(b) {
    const k = b.line + (b.live ? "d" : "h"); if (sprites.has(k)) return sprites.get(k); const l = Net.lines[b.line], c = document.createElement("canvas"), R = D * 1.25; c.width = 46 * R; c.height = 34 * R; const g = c.getContext("2d"); g.scale(R, R); g.translate(23, 17);
    g.beginPath(); g.roundRect(-18, -12, 36, 24, 9); g.fillStyle = b.live ? l.color : col.land; g.fill(); g.lineWidth = b.live ? 2.5 : 3; g.strokeStyle = b.live ? "#fff" : col.lines[b.line]; if (!b.live) g.setLineDash([4, 3]); g.stroke();
    g.font = '700 16px "Barlow Semi Condensed", sans-serif'; g.textAlign = "center"; g.fillStyle = b.live ? l.ink : col.ink; g.fillText(l.id.replace("M-", ""), 0, 5.5); sprites.set(k, c); return c;
  }
  // Autobuses en una capa aparte. Los que van en directo avanzan por su recorrido; los de horario salen en hueco.
  function buses(now) {
    const dt = Math.min(1, (now - lastBus) / 1000); lastBus = now; bx.setTransform(D, 0, 0, D, 0, 0); bx.clearRect(0, 0, W, H); hits = []; const seen = new Set();
    const list = opt.buses.filter(b => show(b.line)); if (follow !== null) list.sort((a, b) => (a.id === follow) - (b.id === follow));
    const all = list.map(b => {
      const f = b.pos ? b.pos() : b.f; let p, q = null; seen.add(b.id);
      if (f !== null && f !== undefined) { let g = b.id === undefined ? undefined : disp.get(b.id); if (!g || g.shape !== b.shape || Math.abs(g.f - f) > .12 || still.matches) g = { shape: b.shape, f }; else g.f += (f - g.f) * (1 - Math.exp(-dt / 1.4)); p = at(b.shape, g.f); q = at(b.shape, Math.min(1, g.f + .004)); if (b.id !== undefined) disp.set(b.id, g); } else p = P(b.lat, b.lon);
      if (b.id === follow && follow !== null && !glide) { const y = p[1] - (pad[0] - pad[1]) / 2 / cam.s, e = still.matches ? 1 : 1 - Math.exp(-dt / .35), dx = p[0] - cam.x, dy = y - cam.y; if (Math.hypot(dx, dy) * cam.s > .4) { cam.x += dx * e; cam.y += dy * e; moved = now; slide(); } }
      return [b, p, q];
    });
    const r0 = Math.min(1, .46 + cam.s / 111.2 / 190);
    for (const [b, p, q2] of all) {
      const [x, y] = xy(p); if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue; const l = Net.lines[b.line], r = (b.id === follow && follow !== null ? 1.2 : 1) * r0; bx.setTransform(D * r, 0, 0, D * r, D * x, D * y);
      if (b.live && q2) { const w = xy(q2); if (w[0] !== x || w[1] !== y) { bx.rotate(Math.atan2(w[1] - y, w[0] - x)); bx.beginPath(); bx.moveTo(27, 0); bx.lineTo(13, -9); bx.lineTo(13, 9); bx.closePath(); bx.fillStyle = "#fff"; bx.fill(); bx.beginPath(); bx.moveTo(24, 0); bx.lineTo(12, -6.5); bx.lineTo(12, 6.5); bx.closePath(); bx.fillStyle = l.color; bx.fill(); bx.setTransform(D * r, 0, 0, D * r, D * x, D * y); } }
      bx.drawImage(sprite(b), -23, -17, 46, 34); hits.push([b, x, y]);
    }
    for (const k of disp.keys()) if (!seen.has(k)) disp.delete(k);
  }

  function wake() { busy = true; if (awake && !frame) { clearTimeout(timer); frame = requestAnimationFrame(tick); } }
  function tick(now) {
    frame = 0; if (!awake || !W || !col || document.hidden) return; let go = false;
    if (glide) { const k = Math.min(1, (now - glide.t) / glide.ms), e = 1 - (1 - k) ** 3.2, { a, b } = glide, s = a.s * (b.s / a.s) ** e, u = Math.abs(b.s / a.s - 1) < .001 ? e : (1 / s - 1 / a.s) / (1 / b.s - 1 / a.s); cam = { s, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; go = true; if (k >= 1) { cam = { ...b }; glide = null; } }
    else if (speed) { const dt = Math.min(40, now - speed.t); speed.t = now; cam.x -= speed.x * dt / cam.s; cam.y -= speed.y * dt / cam.s; hold(cam); const f = Math.exp(-dt / 260); speed.x *= f; speed.y *= f; go = true; if (Math.hypot(speed.x, speed.y) < .02) speed = null; }
    if (go) moved = now; const same = shot && shot.x === cam.x && shot.y === cam.y && shot.s === cam.s;
    if (!shot || stale || beyond() || (!same && now - moved > 90 && !touch.size)) paint(); else if (!same) slide();
    if (go || busy || touch.size || now - lastBus > 48) buses(now); busy = false;
    if (go || glide || speed || touch.size || now - moved < 140) frame = requestAnimationFrame(tick); else timer = setTimeout(() => { if (!frame) frame = requestAnimationFrame(tick); }, still.matches ? 900 : follow !== null ? 16 : 60);
  }
  const touch = new Map();
  function colors() {
    const e = document.getElementById("probe"), g = v => { e.style.color = v; return getComputedStyle(e).color; };
    col = { out: g("var(--m-out)"), land: g("var(--m-land)"), border: g("var(--m-border)"), river: g("var(--m-river)"), ghost: g("var(--m-ghost)"), ink: g("var(--ink)"), accent: g("var(--red)"), lines: Net.lines.map(l => g(`light-dark(color-mix(in srgb, ${l.color} ${l.ink === "#111111" ? 82 : 100}%, #333), color-mix(in srgb, ${l.color} 78%, white))`)) }; sprites.clear(); stale = true; wake();
  }
  function zoom(k, x = W / 2, y = H / 2, smooth = true) {
    const from = smooth && glide ? glide.b : cam, s = Math.max(base * .7, Math.min(base * 160, from.s * k)), r = 1 / from.s - 1 / s, c = { s, x: from.x + (x - W / 2) * r, y: from.y + (y - H / 2) * r };
    if (smooth) to(c, 320); else { glide = null; cam = hold(c); moved = performance.now(); wake(); }
  }
  function init(canvas, over, cb, cbBus) {
    cv = canvas; ctx = cv.getContext("2d", { alpha: false }); bv = over; bx = bv.getContext("2d"); onStop = cb; onBus = cbBus; const box = cv.parentElement;
    new ResizeObserver(() => {
      const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; const first = !W || Math.abs(w - W) > 40; W = w; H = h; D = Math.min(2, devicePixelRatio || 1);
      cv.width = Math.round(w * EDGE * D); cv.height = Math.round(h * EDGE * D); cv.style.width = w * EDGE + "px"; cv.style.height = h * EDGE + "px"; cv.style.left = w * (1 - EDGE) / 2 + "px"; cv.style.top = h * (1 - EDGE) / 2 + "px"; bv.width = Math.round(w * D); bv.height = Math.round(h * D);
      if (first) { glide = speed = null; cam = home(); if (opt.sel !== null) cam = spot(opt.sel); else if (follow !== null) cam.s = Math.max(cam.s, base * 26); } stale = true; sprites.clear(); if (awake) paint(); wake();
    }).observe(box);
    let far = 0, gap = 0, trail = [], tap = null; const pos = e => { const b = bv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    bv.addEventListener("pointerdown", e => { try { bv.setPointerCapture(e.pointerId); } catch { /* puntero ya terminado */ } if (!touch.size) { far = 0; trail = []; } if (glide && follow === null) glide = null; if (speed) { speed = null; far = 7; } touch.set(e.pointerId, pos(e)); gap = 0; wake(); });
    bv.addEventListener("pointermove", e => {
      const o = touch.get(e.pointerId), q = pos(e); if (!o) return; touch.set(e.pointerId, q); const now = performance.now();
      if (touch.size === 1) { far += Math.hypot(q[0] - o[0], q[1] - o[1]); if (far > 6) { follow = null; cam.x -= (q[0] - o[0]) / cam.s; cam.y -= (q[1] - o[1]) / cam.s; hold(cam); moved = now; trail.push([now, q[0], q[1]]); while (trail.length > 2 && now - trail[0][0] > 90) trail.shift(); wake(); } }
      else if (touch.size === 2) { far = 99; trail = []; const [a, b] = [...touch.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (gap) { cam.x -= (m[0] - gap[1]) / cam.s; cam.y -= (m[1] - gap[2]) / cam.s; if (follow !== null) follow = null; zoom(g / gap[0], m[0], m[1], false); } gap = [g || 1, ...m]; }
    });
    const up = e => {
      if (!touch.delete(e.pointerId)) return; gap = 0; const now = performance.now(); wake(); if (e.type !== "pointerup") return;
      if (far > 6) { const a = trail[0], b = trail.at(-1); if (!touch.size && !still.matches && a && b && b[0] > a[0] && now - b[0] < 60) { const x = (b[1] - a[1]) / (b[0] - a[0]), y = (b[2] - a[2]) / (b[0] - a[0]); if (Math.hypot(x, y) > .12) speed = { x, y, t: now }; } }
    };
    // El toque se atiende en «click», no antes: así la hoja que se abre no recibe la misma pulsación.
    const press = e => {
      if (far > 6) return; const now = performance.now(), q = pos(e), near = hits.map(([b, x, y]) => [b, Math.hypot(x - q[0], y - q[1])]).filter(h => h[0].id !== undefined).sort((a, b) => a[1] - b[1])[0]; if (near && near[1] < 22) return onBus(near[0].id);
      let best = 24, hit = -1; Net.places.forEach((p, i) => { if (!p.lines.some(show)) return; const s = xy(pts[i]), d = Math.hypot(s[0] - q[0], s[1] - q[1]); if (d < best) { best = d; hit = i; } });
      if (tap && now - tap[0] < 320 && Math.hypot(tap[1] - q[0], tap[2] - q[1]) < 34) { tap = null; follow = null; return zoom(2.4, q[0], q[1]); }
      if (hit >= 0 && cam.s / 111.2 >= 62 || hit >= 0 && (opt.line !== null || opt.net === "C" || Net.places[hit].lines.length >= 7)) onStop(hit); else tap = [now, ...q];
    };
    for (const t of ["pointerup", "pointercancel"]) bv.addEventListener(t, up);
    bv.addEventListener("click", press);
    bv.addEventListener("wheel", e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0015), ...pos(e), false); }, { passive: false });
    cv.addEventListener("keydown", e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m) { const c = glide?.b ?? cam; follow = null; to({ ...c, x: c.x + m[0] * 90 / c.s, y: c.y + m[1] * 90 / c.s }, 220); e.preventDefault(); } else if (e.key === "+") zoom(1.5); else if (e.key === "-") zoom(1 / 1.5); });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", colors); new MutationObserver(colors).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    colors(); document.fonts?.ready.then(() => { sprites.clear(); stale = true; wake(); }); document.addEventListener("visibilitychange", wake);
  }
  const spot = i => { const s = Math.max(base * 24, Math.min(cam.s, base * 60)); return { x: pts[i][0], y: pts[i][1] - (pad[0] - pad[1]) / 2 / s, s }; };
  const refit = () => { follow = null; opt.sel = null; stale = true; if (W) to(home()); };
  return {
    init, addShape, zoom, fit: refit, pad: (a, b) => { pad = [a, b]; }, screen: i => xy(pts[i]),
    awake(on) { if (on === awake) return; awake = on; if (on) { if (W && (!shot || stale)) paint(); wake(); } else { clearTimeout(timer); cancelAnimationFrame(frame); frame = 0; } },
    warm() { if (W && col && (!shot || stale)) paint(); },
    follow(id) { follow = id; opt.sel = null; stale = true; if (id !== null && W) to({ ...cam, s: Math.max(cam.s, base * 26) }, 500); else wake(); },
    focus(i) { follow = null; opt.sel = i; stale = true; if (W) to(spot(i), 520); },
    set(o, fit) { opt = { ...opt, ...o }; if (!fit && Object.keys(o).join() === "buses") return; stale = true; fit ? refit() : wake(); }
  };
})();
