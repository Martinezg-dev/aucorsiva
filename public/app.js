"use strict";
// Interfaz. Regla de seguridad: todo texto entra como nodo de texto, nunca como HTML.
{
  const E = Engine, N = Net, $ = id => document.getElementById(id), SVG = "http://www.w3.org/2000/svg";
  const PATH = { clock: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 7.5V12l3 2", map: "M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5zM9 4v13M15 6.500v13", go: "M6 20a2 2 0 1 0 0-4a2 2 0 0 0 0 4M18 8a2 2 0 1 0 0-4a2 2 0 0 0 0 4M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7", bus: "M6 4h12a2 2 0 0 1 2 2v11H4V6a2 2 0 0 1 2-2M4 11h16M7 17v3M17 17v3M8 14h.01M16 14h.01", card: "M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1M3 10h18M7 14.500h4", search: "M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14M16 16l4.500 4.500", star: "m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z", swap: "M8 4v15M4.500 15.500 8 19l3.500-3.500M16 20V5M12.500 8.500 16 5l3.500 3.500", back: "M15 5l-7 7 7 7", x: "M6 6l12 12M18 6 6 18", pin: "M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21M12 12a2.500 2.500 0 1 0 0-5a2.500 2.500 0 0 0 0 5", fit: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5", near: "m4 11 16-7-7 16-2-7z", home: "M4 11.500 12 5l8 6.500V19a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1z", work: "M4 8h16a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1M9 8V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18", more: "M6 12h.01M12 12h.01M18 12h.01", next: "m9 6 6 6-6 6" };
  const icon = (k, on) => { const s = document.createElementNS(SVG, "svg"), p = document.createElementNS(SVG, "path"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("class", on ? "i on" : "i"); s.setAttribute("aria-hidden", "true"); p.setAttribute("d", PATH[k]); s.append(p); return s; };
  function h(tag, a = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(a)) {
      if (v === null || v === undefined || v === false) continue;
      if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k === "value" || k === "disabled") e[k] = v;
      else if (k === "line") { e.style.setProperty("--c", v.color); e.style.setProperty("--i", v.ink); }
      else if (k === "flex") e.style.flexGrow = v;
      else e.setAttribute(k, v === true ? "" : v);
    }
    e.append(...kids.flat(9).filter(x => x !== null && x !== undefined && x !== false)); return e;
  }
  const two = n => String(n).padStart(2, "0"), hm = m => { m = Math.round(m); return `${Math.floor(m / 60) % 24}:${two(m % 60)}`; };
  const eur = c => new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(c / 100);
  const iso = n => `${Math.floor(n / 1e4)}-${two(Math.floor(n / 100) % 100)}-${two(n % 100)}`, fromIso = s => /^\d{4}-\d{2}-\d{2}$/.test(s) ? +s.replaceAll("-", "") : null;
  const long = n => new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(E.toDate(n)), short = n => new Intl.DateTimeFormat("es-ES", { weekday: "short", day: "numeric", timeZone: "UTC" }).format(E.toDate(n)).replace(",", "");
  const madrid = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const now = (t = Live.clock()) => { const p = Object.fromEntries(madrid.formatToParts(t).map(x => [x.type, x.value])); const min = +p.hour * 60 + +p.minute; return { day: +(p.year + p.month + p.day), min, f: min + (t / 1000 % 60) / 60 }; };
  const epochMin = t => now().f + (t - Live.clock() / 1000) / 60;
  // Hora de una llegada en directo. Un autobús que aún no ha salido no puede pasar antes de su hora fija.
  function onTime(a, line, dir, stop, day) {
    const at = epochMin(a.t), l = N.lines[line], s = a.bus ? null : N.sched(l, dir, day); if (!s?.t) return at;
    const off = l.dirs[dir].off[l.dirs[dir].stops.indexOf(stop)] ?? 0, due = s.t.filter(x => N.usable(x[1], day)).map(x => x[0] + off).sort((x, y) => Math.abs(x - at) - Math.abs(y - at))[0];
    return due > at && due - at <= 25 ? due : at;
  }
  const when = (d, n) => d === n ? "hoy" : d === E.addDays(n, 1) ? "mañana" : "el " + short(d);
  const badge = (l, sm) => h("span", { class: sm ? "badge sm" : "badge", line: l }, l.id);
  const S = () => Store.data, place = k => N.placeOf[N.stops.findIndex(s => s.key === k)];
  const CORDOBA = DATA.towns.findIndex(t => t[0] === "Córdoba"), HOME = place("99");
  const ui = { view: "salidas", place: HOME, net: "A", line: null, dir: 0, lday: null, mnet: "A", mline: null, mmin: null, from: null, to: null, pday: null, pmin: null, form: null, draft: {}, wipe: false };
  const favs = () => [...new Set(S().favs.map(place))].filter(p => p !== undefined);
  if (favs().length) ui.place = favs()[0];
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), SPRING = "cubic-bezier(.22,1,.3,1)";
  let tt; const toast = (t, act, fn) => {
    const e = $("toast"), off = () => { e.classList.remove("on"); clearTimeout(tt); tt = setTimeout(() => { try { e.hidePopover(); } catch { /* ya oculto */ } }, 260); };
    clearTimeout(tt); try { if (e.matches(":popover-open")) e.hidePopover(); e.showPopover(); } catch { /* sin capa superior */ }
    e.replaceChildren(h("span", {}, t), ...(act ? [h("button", { onclick: () => { off(); fn(); } }, act)] : [])); void e.offsetWidth; e.classList.add("on"); tt = setTimeout(off, act ? 5000 : 2600);
  };
  // Hojas y buscador: entran y salen con animación, y la hoja se cierra arrastrándola hacia abajo.
  const closing = new Set();
  function shut(d, from = 0) {
    if (!d.open || closing.has(d)) return; if (d.id === "sheet") again = null; closing.add(d); d.inert = true; d.classList.add("out"); let done = false;
    const end = () => { if (done) return; done = true; closing.delete(d); d.inert = false; d.classList.remove("out"); d.style.transform = ""; d.close(); a?.cancel(); };
    const a = calm.matches ? null : d.animate(d.id === "sheet" ? [{ transform: `translateY(${from}px)` }, { transform: "translateY(110%)" }] : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(14px)" }], { duration: d.id === "sheet" ? 260 : 160, easing: "cubic-bezier(.4,0,.9,.5)", fill: "forwards" });
    if (!a) return end(); a.onfinish = end; setTimeout(end, 420);
  }
  function reveal(d) {
    if (closing.has(d)) { closing.delete(d); d.inert = false; d.classList.remove("out"); d.getAnimations().forEach(a => { a.onfinish = null; a.cancel(); }); d.close(); }
    d.showModal(); if (!calm.matches) d.animate(d.id === "sheet" ? [{ transform: "translateY(100%)" }, { transform: "none" }] : [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], { duration: d.id === "sheet" ? 420 : 240, easing: SPRING });
  }
  // Selector con una pastilla que se desliza de una opción a otra.
  const segAt = new Map();
  function seg(name, list) {
    const k = Math.max(0, list.findIndex(x => x.on)), old = segAt.get(name) ?? k, i = h("i", { class: "thumb", "aria-hidden": "true" }), pos = n => `translateX(${n * 100}%)`; segAt.set(name, k);
    i.style.width = `calc((100% - 6px) / ${list.length})`; i.style.transform = pos(k); if (old !== k && !calm.matches) requestAnimationFrame(() => i.animate([{ transform: pos(old) }, { transform: pos(k) }], { duration: 340, easing: SPRING }));
    return h("div", { class: "seg" }, i, list.map(x => h("button", { id: x.id, "aria-pressed": String(x.on), onclick: x.go }, x.t)));
  }
  const saved = (ok, t) => toast(ok ? t : "Este navegador no deja guardar: se perderá al cerrar");
  const isFav = p => favs().includes(p);
  function toggleFav(p) { const on = isFav(p); S().favs = on ? S().favs.filter(k => place(k) !== p) : [...S().favs, N.places[p].key]; saved(Store.save(), on ? "Quitada de favoritas" : "Guardada en favoritas"); }
  function dayWarning(n) {
    if (n > E.LAST_DAY) return h("p", { class: "note warn" }, "Los horarios de los pueblos terminaron el " + long(E.LAST_DAY) + ". Hay que actualizar la app.");
    if (N.eve(n)) return h("p", { class: "note warn" }, h("b", {}, n % 10000 === 1231 ? "Nochevieja: los buses acaban antes. " : "Nochebuena: los buses acaban antes. "), "Las líneas de Aucorsa se cortan aquí a las 20:00 (la 11, a las 20:15), como en 2025. Este año no está confirmado: ", ext("https://aucorsa.es/", "míralo en aucorsa.es"), ". En los pueblos también puede cambiar.");
    if (n % 10000 === 1224 || n % 10000 === 1231 || n % 10000 === 105 || E.ODD_DAYS.has(n)) return h("p", { class: "note warn" }, `El ${long(n)} es una fecha especial y el servicio puede cambiar. Confírmalo con Aucorsa o el Consorcio.`);
    if (E.HOLIDAYS.has(n)) return h("p", { class: "note warn" }, "Es festivo: se muestra el servicio de domingo.");
    return null;
  }
  // Espera de una fila: exacta si hay hora, y como intervalo si la línea funciona por frecuencia.
  const OCC = ["va vacío", "va con sitio", "quedan pocos asientos", "de pie", "muy lleno", "completo"], occ = o => o === null || o === undefined ? "" : OCC[o];
  const stopsAway = a => a === null || a === undefined ? "" : a <= 0 ? "próxima parada" : a === 1 ? "a 1 parada" : `a ${a} paradas`;
  function span(r) {
    if (r.live) { const m = Math.floor(r.wait + .15); return m < 1 ? { big: "Ahora", unit: "", live: true } : { big: String(m), unit: "min", live: true }; }
    if (r.freq && !r.first && r.wait < 1440) { const top = Math.min(r.freq, Math.ceil(r.max ?? r.freq)); return top <= 1 ? { big: "Ahora", unit: "", sub: "último paso" } : { big: `0–${top}`, unit: "min", sub: `cada ${r.freq} min` }; }
    if (r.wait < 1) return { big: "Ahora", unit: "", sub: (r.approx ? "≈ " : "") + hm(r.at) };
    if (r.wait < 60) return { big: String(Math.round(r.wait)), unit: "min", sub: (r.approx ? "≈ " : "") + hm(r.at) };
    return { big: hm(r.at), unit: "", sub: when(r.day, now().day) };
  }
  // El directo solo conoce los autobuses que ya emiten. Si entre dos hay más hueco del normal, falta alguno: no se da por bueno el segundo.
  const gap = r => r.live ? N.headway(r.line, r.dir, r.i, r.day, r.at) : null;
  const sure = r => r.then !== null && r.then !== undefined && (!gap(r) || r.then - r.at <= gap(r) * 1.6);
  const via = r => { if (r.live) { const g = gap(r); return [stopsAway(r.away), occ(r.occ), g && r.wait > g * 1.6 ? "puede venir otro antes" : sure(r) ? `luego ${hm(r.then)}` : g ? `cada ${g} min` : ""].filter(Boolean).join(" · ") || "hora prevista"; } return r.line.net === "C" ? "último del día" : r.freq ? `cada ${r.freq} min` + (Live.on && Live.fresh(Live.clock() / 1000) && r.day === now().day ? " · sin autobús localizado" : "") : r.then !== null && r.then !== undefined ? `después, ${hm(r.then)}` : "último del día"; };
  const row = (r, p) => { const w = span(r); return h("li", {}, h("button", { class: "item", onclick: () => rowSheet(r, p) }, badge(r.line), h("span", { class: "t" }, h("b", {}, r.dest), h("small", {}, r.line.net === "C" && r.then !== null ? `después, ${hm(r.then)}` : via(r))), h("span", { class: "r num" }, w.big, w.unit && h("i", {}, w.unit), w.live ? h("span", { class: "on-air" }, "directo") : h("small", {}, r.freq && !r.first ? "espera" : w.sub)))); };

  const views = {
    salidas() {
      const n = now(), P = N.places[ui.place], all = N.board(ui.place, n.day, Live.on ? n.f : n.min), today = all.filter(r => r.day === n.day), later = all.filter(r => r.day !== n.day), first = all[0];
      const chips = favs().length ? favs() : [HOME, place("A456"), place("A64")];
      const out = [h("h1", { class: "title" }, h("span", {}, "Salidas"), h("button", { class: "ic", "aria-label": "Paradas cerca de mí", onclick: nearMe }, icon("near"))), Live.on ? h("p", { id: "pill" }) : h("p", { class: "s", id: "demo" }, "Vista previa con horarios. El directo funciona en la app instalada."),
        h("button", { class: "field", id: "open-search", onclick: () => search(x => { if (x.line !== undefined) openLine(x.line); else { ui.place = x.place; render(true); } }, true) }, icon("search"), h("span", { class: "one" }, "Busca una parada, línea o pueblo")),
        h("div", { class: "chips" }, [...new Set([...chips, ui.place])].map(p => h("button", { "aria-pressed": String(p === ui.place), onclick: () => { ui.place = p; render(true); } }, N.places[p].name.replace("Estación de Autobuses y Renfe", "Estación").replace("Claudio Marcelo (Tendillas)", "Tendillas"))))];
      if (!first) return [...out, h("p", { class: "note" }, "Desde aquí no hay salidas previstas. Puede ser una parada solo de bajada."), about()];
      const w = span(first), l = first.line, exact = !(first.freq && !first.first), leave = first.wait - S().walk, late = leave < -.7, spare = !first.live || first.wait < 2 ? 0 : first.wait < 5 ? 1 : first.wait < 10 ? 2 : 3, d = l.net === "A" ? l.dirs[first.dir].stops.length : 6, me = Math.min(5, Math.max(0, Math.round(first.i / Math.max(1, d - 1) * 5)));
      out.push(h("button", { class: "hero", line: l, onclick: () => rowSheet(first, ui.place) }, h("div", { class: "row" }, h("span", { class: "num id" }, l.id), h("span", { class: "to grow" }, first.dest)),
        h("p", { class: "num big" }, w.big, w.unit && h("i", {}, w.unit)),
        h("p", {}, first.live ? [h("span", { class: "on-air" }, "En directo"), `. Llega ${first.wait >= 10 ? "sobre las" : "a las"} ${hm(first.at)}. `, late ? [h("b", {}, `Andando (${S().walk} min) no llegas. `), sure(first) ? `El siguiente, a las ${hm(first.then)}.` : gap(first) ? `Pasa cada ${gap(first)} min.` : ""] : h("b", {}, leave - spare >= 1 ? `Sal a las ${hm((first.at - S().walk - spare + 1440) % 1440)}, con margen.` : "Sal ya.")] : exact ? [`Pasa ${when(first.day, n.day)} ${first.approx ? "sobre las" : "a las"} ${hm(first.at)}. `, first.wait < 1440 && h("b", {}, late && !first.freq ? `Andando (${S().walk} min) no llegas.${first.then !== null && first.then !== undefined ? ` El siguiente, a las ${hm(first.then)}.` : ""}` : leave > 0 ? `Sal a las ${hm((first.at - S().walk + 1440) % 1440)}.` : "Sal ya.")] : [`Pasa cada ${first.freq} minutos. `, h("b", {}, `Como mucho, a las ${hm(n.min + first.max)}.`)]),
        first.live ? (first.away !== null || first.occ !== null) && h("div", {}, first.away !== null && h("div", { class: "track", "aria-hidden": "true" }, Array.from({ length: Math.min(6, first.away + 2) }, (_, i) => [i > 0 && h("i"), h("span", { class: i === 0 ? "bus" : i === Math.min(6, first.away + 2) - 1 ? "me" : "" })])), h("p", { class: "gap" }, h("b", {}, [stopsAway(first.away), occ(first.occ)].filter(Boolean).join(" · ").replace(/^./, c => c.toUpperCase())))) : h("div", { class: "track", "aria-hidden": "true" }, [0, 1, 2, 3, 4, 5].map(i => [i > 0 && h("i"), h("span", { class: i === me ? "me" : "" })]))));
      const act = h("div", { class: "btns gap" }, h("button", { class: "b", id: "fav", "aria-pressed": String(isFav(ui.place)), onclick: () => { toggleFav(ui.place); render(); } }, isFav(ui.place) ? "★ Favorita" : "☆ Guardar"), h("button", { class: "b", onclick: () => showPlace(ui.place) }, "Ver en el mapa"));
      const al = Live.on ? Live.state.alerts.filter(a => P.lines.some(i => a.lines.includes(i))) : [], hit = [...new Set(al.flatMap(a => a.lines))].filter(i => P.lines.includes(i)).sort((a, b) => a - b).map(i => N.lines[i].id);
      if (al.length) out.push(h("details", { class: "note warn gap alerts" }, h("summary", {}, h("span", {}, al.length === 1 ? "1 aviso" : `${al.length} avisos`, ` en ${hit.length === 1 ? "la línea" : "las líneas"} ${hit.join(", ").replace(/, ([^,]*)$/, " y $1")}`)), h("ul", { class: "stack" }, al.map(a => h("li", {}, h("b", {}, a.title.replace(/\.$/, "") + ". "), a.body)))));
      out.push(act, spots(), h("h2", {}, P.name)); const warn = dayWarning(n.day); if (warn) out.push(warn, h("p", { class: "gap" }));
      if (today.length) out.push(h("ul", { class: "card list" }, today.map(r => row(r, ui.place))));
      if (later.length) out.push(h("h2", {}, today.length ? "Ya no pasan hoy" : "Próximo servicio"), h("ul", { class: "card list" }, later.map(r => row(r, ui.place))));
      out.push(h("div", { class: "card pad gap stack" }, h("label", {}, `Tardas ${S().walk} min andando a la parada`, h("input", { id: "walk", type: "range", min: 0, max: 45, value: S().walk, onchange: e => { S().walk = +e.target.value; Store.save(); render(); } }))), lastHome(n), about());
      return out;
    },
    ir() {
      const n = now(), day = ui.pday && ui.pday >= n.day ? ui.pday : n.day, min = ui.pmin ?? (day === n.day ? n.min : 480);
      const lab = (x, t) => x === null ? h("span", {}, t) : h("b", {}, nameOf(x)), pick = k => () => search(x => { if (x.here) return locate(me => { ui.from = me; }); ui[k] = x; render(true); }, false, k === "from" ? "Salir desde donde estás ahora" : null);
      const out = [h("h1", { class: "title" }, h("span", {}, "Cómo ir"), Object.keys(SPOT).some(spotOf) && h("button", { id: "spot-edit", class: "ic", "aria-label": "Cambiar Casa y Trabajo", onclick: spotSheet }, icon("more"))), spots(), h("div", { class: "card od gap" }, h("button", { class: "field", id: "p-from", "aria-label": "Origen", onclick: pick("from") }, h("i", { class: "dot" }), lab(ui.from, locating ? "Buscando dónde estás…" : "¿Desde dónde?")), h("button", { class: "field", id: "p-to", "aria-label": "Destino", onclick: pick("to") }, h("i", { class: "dot e" }), lab(ui.to, "¿A dónde vas?")), h("button", { class: "ic", "aria-label": "Intercambiar origen y destino", onclick: () => { if (ui.from?.me) return toast("Tu ubicación solo puede ser el origen"); [ui.from, ui.to] = [ui.to, ui.from]; render(); } }, icon("swap"))),
        h("div", { class: "two gap" }, h("label", {}, "Día", h("input", { id: "p-day", type: "date", value: iso(day), min: iso(n.day), max: iso(E.LAST_DAY), onchange: e => { const v = fromIso(e.target.value); ui.pday = v && v >= n.day && v <= E.LAST_DAY ? v : null; render(); } })), h("label", {}, "Salir a partir de", h("input", { id: "p-time", type: "time", value: two(Math.floor(min / 60)) + ":" + two(min % 60), onchange: e => { const m = /^(\d\d):(\d\d)$/.exec(e.target.value); ui.pmin = m ? +m[1] * 60 + +m[2] : null; render(); } })))];
      if (ui.pmin !== null || ui.pday !== null) out.push(h("button", { class: "b x", onclick: () => { ui.pmin = ui.pday = null; render(); } }, "Salir ahora"));
      const w = dayWarning(day); if (w) out.push(w);
      if (locating) return [...out, h("p", { class: "note gap" }, "Buscando dónde estás para elegir la mejor parada…")];
      if (ui.from === null || ui.to === null) return [...out, h("h2", {}, "Por ejemplo"), h("ul", { class: "card list" }, [[{ town: town("Posadas") }, { place: N.places.findIndex(p => p.name === "Hospital Reina Sofía") }], [{ place: place("A456") }, { town: town("Villafranca de Córdoba") }], [{ place: HOME }, { town: town("Baena") }]].map(([a, b]) => h("li", {}, h("button", { class: "item", onclick: () => { ui.from = a; ui.to = b; render(true); } }, icon("go"), h("span", { class: "t" }, h("b", {}, nameOf(a)), h("small", {}, "a " + nameOf(b)))))))];
      const src = ui.from.me ? N.reachable(ui.from.me) : null, A = src ? [...src.keys()] : stopsOf(ui.from), B = stopsOf(ui.to);
      if (src && !src.size) return [...out, h("p", { class: "note gap" }, "No hay ninguna parada cerca de donde estás. Elige una como origen.")];
      if (src && Date.now() - ui.from.me.t > 180000) out.push(h("button", { class: "b gap", onclick: () => locate(me => { ui.from = me; }) }, "Actualizar mi ubicación"));
      if (JSON.stringify(ui.from) === JSON.stringify(ui.to)) return [...out, h("p", { class: "note gap" }, "El origen y el destino son el mismo sitio.")];
      const res = N.plan(src ?? A, B, day, Live.on && ui.pmin === null && day === n.day ? n.f : min), near = Math.min(...(src ? [ui.from.me] : A.map(a => N.stops[a])).map(a => Math.min(...B.map(b => N.metres(a, N.stops[b])))));
      out.push(h("h2", {}, res.length ? "Opciones" : "Sin opciones"));
      if (near < 700) out.push(h("p", { class: "note" }, `Están muy cerca: unos ${Math.ceil(near / 60)} minutos andando.`), h("p", { class: "gap" }));
      if (!res.length) out.push(h("p", { class: "note" }, "A esa hora ya no hay combinación. "), day < E.LAST_DAY && h("button", { class: "b p gap", onclick: () => { ui.pday = E.addDays(day, 1); ui.pmin = 360; render(true); } }, "Ver mañana por la mañana"));
      else out.push(h("ul", { class: "card list" }, res.map(j => h("li", {}, h("button", { class: "trip", onclick: () => tripSheet(j) }, h("div", { class: "row" }, h("span", { class: "num grow" }, `${hm(j.leave)} – ${j.legs.some(x => x.freq) ? "≈ " : ""}${hm(j.arr)}`), h("span", { class: "num" }, dur(j.arr - j.leave))), h("div", { class: "legs" }, strip(j)), j.legs[0].live && h("p", { class: "s" }, h("span", { class: "on-air" }, `La ${j.legs[0].line.id} pasa a las ${hm(j.legs[0].dep)}`)), h("small", {}, `${j.startWalk ? `Anda ${j.startWalk} min y sube en ${N.stops[j.legs[0].from].name}` : `Sube en ${N.stops[j.legs[0].from].name}`} · ${j.legs.length === 1 ? "directo" : j.legs.length === 2 ? "1 transbordo" : "2 transbordos"} · ${j.approx ? "≈ " : ""}${eur(j.card)} con tarjeta`))))));
      out.push(h("p", { class: "s gap" }, "Si una línea con frecuencia no tiene dato en directo, se cuenta la espera media. Precios con la tarjeta del Consorcio, consultados el 26/12/2026; pueden cambiar en 2027."));
      return out;
    },
    lineas() {
      if (ui.line !== null) return lineView(N.lines[ui.line]);
      const n = now(), live = Live.on && Live.fresh(Live.clock() / 1000), run = new Map(); if (live) for (const b of Live.state.buses) run.set(b.line, (run.get(b.line) ?? 0) + 1);
      const g = (t, f) => [t && h("h2", {}, t), h("ul", { class: "card list" }, N.lines.filter(f).map(l => { const k = run.get(l.i); return h("li", {}, h("button", { class: "item line", onclick: () => openLine(l.i) }, badge(l), h("span", { class: "t" }, h("b", {}, l.long.replace(/^Córdoba – /, "")), h("small", {}, service(l, n))), k ? h("span", { class: "r num" }, k, h("span", { class: "on-air" }, "en ruta")) : null, icon("next"))); }))];
      return [h("h1", { class: "title" }, "Líneas"), seg("net", [["A", "Ciudad · Aucorsa"], ["C", "Pueblos · Consorcio"]].map(([k, t]) => ({ id: "net-" + k, t, on: ui.net === k, go: () => { ui.net = k; render(true); } }))),
        ...(ui.net === "A" ? [...g("Urbanas", l => l.net === "A" && /^\d+$|^C2$/.test(l.id) && l.id !== "76"), ...g("Barrios y periferia", l => l.net === "A" && !(/^\d+$|^C2$/.test(l.id) && l.id !== "76")), h("p", { class: "s gap" }, "No están las líneas especiales del estadio, el aeropuerto, Torrecilla ni Las Quemadas. Consulta su servicio en ", ext("https://aucorsa.es/lineas/", "aucorsa.es"), ".")] : [h("p", { class: "gap" }), ...g(null, l => l.net === "C")])];
    },
    tarjeta() {
      const s = S(), bal = Store.balance(s.log), trips = s.log.filter(e => e.type === "viaje"), last = trips.at(-1), mo = Math.floor(now().day / 100), month = trips.filter(e => Math.floor(now(e.t).day / 100) === mo), spent = month.reduce((a, e) => a + e.amt, 0), save = month.reduce((a, e) => a + Math.max(0, (e.single ?? e.amt) - e.amt), 0), read = s.log.findLast(e => e.type === "lectura");
      const stamp = t => new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }).format(t);
      const open = f => () => { ui.form = f; ui.draft = f === "viaje" ? { from: last?.from ?? CORDOBA, to: last?.to ?? CORDOBA } : {}; formSheet(); };
      const out = [h("h1", { class: "title" }, "Mi tarjeta"), h("div", { class: "pass" }, h("b", {}, "Transporte de Córdoba"), h("div", {}, h("small", {}, bal === null ? "Aún sin saldo" : "Saldo calculado"), h("p", { class: "num" }, bal === null ? "–,– €" : eur(bal))), h("small", {}, read ? "Última lectura real: " + stamp(read.t) : "Escribe tu saldo una vez para empezar"))];
      if (!Store.ok) out.push(h("p", { class: "note warn gap" }, "Este navegador no permite guardar. Lo que apuntes se perderá al cerrar."));
      out.push(bal === null ? h("button", { class: "b p gap", onclick: open("lectura") }, "Poner mi saldo actual") : h("div", { class: "btns gap" }, h("button", { class: "b p", onclick: open("viaje") }, "He viajado"), h("button", { class: "b", onclick: open("recarga") }, "He recargado")));
      if (bal !== null && bal < s.low) out.push(h("p", { class: "note warn gap" }, bal < 0 ? "El cálculo sale negativo: falta apuntar una recarga o corregir el saldo." : `Saldo bajo: te queda menos de ${eur(s.low)}.`));
      else if (bal !== null && last?.amt) out.push(h("p", { class: "note gap" }, `Te llega para ${Math.floor(bal / last.amt)} viajes como el último (${eur(last.amt)}).`));
      if (trips.length) out.push(h("h2", {}, "Este mes"), h("div", { class: "card pad three" }, [[month.length, "viajes"], [eur(spent), "gastado"], [eur(save), "ahorrado"]].map(([a, b]) => h("p", {}, h("span", { class: "num" }, a), h("small", {}, b)))));
      if (s.log.length) out.push(h("h2", {}, "Movimientos"), h("ul", { class: "card list" }, s.log.slice(-30).reverse().map(e => h("li", {}, h("div", { class: "item" }, h("span", { class: "t" }, h("b", {}, e.type === "recarga" ? "Recarga" : e.type === "lectura" ? "Saldo leído" : e.from === undefined ? "Viaje" : e.from === e.to ? e.from === CORDOBA ? "Viaje urbano" : `Viaje en ${DATA.towns[e.from][0]}` : `${DATA.towns[e.from][0]} → ${DATA.towns[e.to][0]}`), h("small", {}, stamp(e.t))), h("span", { class: "num r" }, (e.type === "viaje" ? "−" : e.type === "recarga" ? "+" : "") + eur(e.amt)), h("button", { class: "ic", "aria-label": "Borrar movimiento", onclick: () => { const i = s.log.indexOf(e), ok = Store.remove(e); render(); ok ? toast("Movimiento borrado", "Deshacer", () => { S().log.splice(i, 0, e); Store.save(); render(); }) : saved(false); } }, icon("x")))))));
      out.push(h("h2", {}, "Ajustes"), h("div", { class: "card pad stack" }, bal !== null && h("button", { class: "b", onclick: open("lectura") }, "Corregir saldo"), h("label", {}, "Avisar si queda menos de", h("select", { id: "low", onchange: e => { S().low = +e.target.value; Store.save(); render(); } }, [100, 200, 300, 500, 1000].map(c => h("option", { value: c, selected: c === s.low }, eur(c))))), h("p", { class: "s" }, "La app no lee la tarjeta: calcula el saldo con lo que apuntas. No pide número, nombre ni cuenta, y todo se queda en este dispositivo."),
        h("details", {}, h("summary", {}, "¿Puedo escanear mi tarjeta con el iPhone?"), h("p", { class: "s" }, "Por ahora no. Estas tarjetas llevan un chip MIFARE Classic, que el iPhone no sabe leer, y Safari tampoco deja usar el NFC a las webs. Con un Android con NFC compatible sí hay apps que leen el saldo. Aquí, copia el saldo del tique o de la máquina en «Corregir saldo».")),
        h("button", { class: ui.wipe ? "b d" : "b", onclick: () => { if (!ui.wipe) { ui.wipe = true; return render(); } Store.wipe(); ui.wipe = false; ui.place = HOME; toast("Datos borrados"); render(); } }, ui.wipe ? "Pulsa otra vez para borrarlo todo" : "Borrar todos mis datos")));
      return out;
    },
    mapa() { return [h("h1", { class: "title" }, "Mapa"), h("p", { class: "note" }, "Toca una parada en el mapa para ver qué pasa por ella.")]; }
  };
  const ext = (u, t) => h("a", { href: u, target: "_blank", rel: "noopener noreferrer" }, t);
  const town = n => DATA.towns.findIndex(t => t[0] === n), nameOf = x => x.me ? "Tu ubicación" : x.town !== undefined ? DATA.towns[x.town][0] : N.places[x.place].name;
  const stopsOf = x => x.town !== undefined ? DATA.stops.map((s, i) => s[4] === x.town ? i : -1).filter(i => i >= 0) : N.places[x.place].stops;
  const dur = m => { m = Math.round(m); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${two(m % 60)}`; };
  function strip(j) { const out = []; let t = j.leave; for (const x of j.legs) { if (x.dep - t >= 1) out.push(h("span", { class: "w", flex: x.dep - t }, x.dep - t > 14 ? `${Math.round(x.dep - t)}′` : "")); out.push(h("span", { class: "num", line: x.line, flex: Math.max(4, x.arr - x.dep) }, x.line.id)); t = x.arr; } if (j.arr - t >= 1) out.push(h("span", { class: "w", flex: j.arr - t })); return out; }
  // Resumen del servicio de hoy de una línea, para la lista.
  function service(l, n) {
    if (l.net === "C") { const t = [0, 1].flatMap(d => consDir(l, d, n.day).map(x => x.start)).filter(t => t >= n.min).sort((a, b) => a - b)[0]; return t === undefined ? "Hoy no hay más salidas" : `Próxima salida a las ${hm(t)}`; }
    const s = [0, 1].map(d => N.sched(l, d, n.day)).filter(Boolean); if (!s.length) return "Hoy no circula";
    if (s[0].f) { const a = Math.min(...s.map(x => x.f[0])), b = Math.max(...s.map(x => x.f[1])), f = n.min < N.NOON ? s[0].f[2] : s[0].f[3]; return n.min < a ? `Empieza a las ${hm(a)}` : n.min > b ? "Ya no salen más hoy" : `Cada ${f} min · hasta ${hm(b)}`; }
    const t = s.flatMap(x => x.t.filter(t => N.usable(t[1], n.day) && t[0] >= n.min).map(t => t[0])).sort((a, b) => a - b)[0]; return t === undefined ? "Hoy no hay más salidas" : `Próxima salida a las ${hm(t)}`;
  }
  // Casa y Trabajo: un toque busca dónde estás y calcula cómo llegar. Se guardan solo en el móvil.
  const SPOT = { casa: ["Casa", "home"], trabajo: ["Trabajo", "work"] };
  let locating = false, ask = 0;
  const spotOf = k => { const v = S().spots[k]; if (!v) return null; if (v.startsWith("T:")) { const t = town(v.slice(2)); return t < 0 ? null : { town: t }; } const p = place(v); return p === undefined ? null : { place: p }; };
  function spots() {
    return h("div", { class: "spots gap" }, Object.entries(SPOT).map(([k, [t, ic]]) => { const x = spotOf(k); return h("button", { id: "spot-" + k, class: x ? "spot" : "spot off", "aria-label": x ? `Cómo ir a ${t}: ${nameOf(x)}` : `Añadir ${t}`, onclick: () => x ? goSpot(x) : setSpot(k, true) }, icon(ic), h("span", { class: "t" }, h("b", {}, t), h("small", { class: "one" }, x ? nameOf(x) : "Añadir"))); }));
  }
  function setSpot(k, then) {
    const save = x => { S().spots[k] = x.town !== undefined ? "T:" + DATA.towns[x.town][0] : N.places[x.place].key; saved(Store.save(), `${SPOT[k][0]}: ${nameOf(x)}`); if (then) goSpot(x); else { render(); spotSheet(); } };
    search(x => { if (!x.here) return save(x); getFix(g => { const p = [...N.places.keys()].map(i => [i, N.metres(g, N.places[i])]).sort((a, b) => a[1] - b[1])[0]; if (p[1] > 2500) return toast("No hay paradas cerca de donde estás"); save({ place: p[0] }); }, noGps); }, false, "Usar la parada más cercana", `¿Qué parada usas para ${k === "casa" ? "casa" : "el trabajo"}?`);
  }
  function goSpot(x) {
    ui.to = x; ui.pday = ui.pmin = null; ui.view = "ir"; const p = ui.place;
    locate(me => { ui.from = me; }, () => { ui.from = { place: p }; toast(`No tengo tu ubicación: salgo desde ${N.places[p].name}`); });
  }
  function getFix(ok, no) { if (!navigator.geolocation) return no(); try { navigator.geolocation.getCurrentPosition(g => ok({ lat: g.coords.latitude, lon: g.coords.longitude }), no, { enableHighAccuracy: true, timeout: 9000, maximumAge: 30000 }); } catch { no(); } }
  // Pone tu ubicación como origen. Si mientras tanto eliges otra cosa, no la pisa.
  function locate(use, no) {
    const id = ++ask, end = f => (...a) => { if (id !== ask || !locating) return; locating = false; f(...a); render(ui.view === "ir"); };
    locating = true; ui.from = null; render(true);
    getFix(end(g => N.reachable(g).size ? use({ me: { ...g, t: Date.now() } }) : no ? no() : toast("No hay paradas cerca de donde estás")), end(e => no ? no(e) : noGps(e)));
  }
  function spotSheet() {
    again = null; sheet("Tus sitios", "Se guardan solo en este móvil", h("ul", { class: "card list" }, Object.entries(SPOT).map(([k, [t, ic]]) => { const x = spotOf(k); return h("li", {}, h("div", { class: "item" }, icon(ic), h("span", { class: "t" }, h("b", {}, t), h("small", {}, x ? nameOf(x) : "Sin elegir")), h("button", { class: "b x", onclick: () => { shut($("sheet")); setSpot(k); } }, x ? "Cambiar" : "Añadir"), x && h("button", { class: "ic", "aria-label": `Quitar ${t}`, onclick: () => { S().spots[k] = null; Store.save(); render(); spotSheet(); } }, icon("x")))); })));
  }
  function lastHome(n) {
    const i = S().home ? town(S().home) : -1, sel = h("label", {}, "Tu pueblo", h("select", { id: "home", onchange: e => { S().home = e.target.value === "" ? null : DATA.towns[+e.target.value][0]; Store.save(); render(); } }, h("option", { value: "" }, "Elige dónde vives"), [...DATA.towns.keys()].filter(t => t !== CORDOBA).sort((a, b) => DATA.towns[a][0].localeCompare(DATA.towns[b][0], "es")).map(t => h("option", { value: t, selected: t === i }, DATA.towns[t][0]))));
    let txt = null; if (i >= 0 && i !== CORDOBA) { const l = E.plan(CORDOBA, i, n.day).list.at(-1); txt = !l ? `Hoy no hay autobús del Consorcio de Córdoba a ${S().home}.` : l.dep >= n.min ? `El último de hoy sale de la estación a las ${hm(l.dep)}: quedan ${dur(l.dep - n.min)}.` : `El último de hoy salió a las ${hm(l.dep)}.`; }
    return h("div", {}, h("h2", {}, "Última vuelta a casa"), h("div", { class: "card pad stack" }, txt && h("p", {}, h("b", {}, txt)), sel));
  }
  const about = () => h("details", { class: "card pad gap s about" }, h("summary", {}, "Sobre los datos"), h("div", { class: "stack" }, h("p", {}, Live.on ? "Aucorsa va en directo: posición, llegadas y ocupación que publica la empresa. Los autobuses de los pueblos usan el horario, porque el Consorcio no publica dónde están." : "Son horarios previstos, no la posición real del autobús. «≈» indica una hora calculada para tu parada."), h("p", {}, "Consorcio: información proporcionada por el Portal de Datos Abiertos de la Red de Consorcios de Transporte de Andalucía. Aucorsa: datos de Aucorsa vía el Punto de Acceso Nacional, tratados por esta app, y horarios de aucorsa.es del 26/12/2026. ", ext("https://www.transportes.gob.es/", "Powered by MITRAMS"), "."), Live.on && h("p", {}, h("a", { href: "medir.html" }, "Comprobar la precisión del directo")), h("p", {}, "Aucorsiva es una app independiente y sin ánimo de lucro, sin relación con Aucorsa, el Consorcio, la Junta ni el Ministerio.")));

  const consDir = (l, dir, n) => E.dayTrips(n).filter(t => DATA.patterns[t.p][0] === l.route && DATA.patterns[t.p][1] === dir).sort((a, b) => a.start - b.start).filter((t, i, a) => !a.slice(0, i).some(o => o.start === t.start && E.destStop(o.p) === E.destStop(t.p)));
  function lineView(l) {
    const n = now(), day = n.day, dt = N.dayType(day), d = l.net === "A" ? l.dirs[ui.dir] : null;
    const dirs = l.net === "A" ? l.dirs.map(x => x.dest) : [l.long.replace(/^Córdoba – /, "").split(" – ").at(-1), "Córdoba"];
    const out = [h("div", { class: "lh", line: l }, h("div", { class: "row" }, h("button", { class: "ic", "aria-label": "Volver a las líneas", onclick: () => { ui.line = null; render(true); } }, icon("back")), h("span", { class: "grow" }), h("button", { class: "ic", "aria-label": "Ver la línea en el mapa", onclick: () => { ui.mnet = l.net; ui.mline = l.i; go("mapa"); BusMap.set({ net: l.net, line: l.i }, true); } }, icon("map"))), h("div", { class: "num" }, l.id), h("p", {}, l.long)),
      h("p", { class: "s gap" }, "Dirección"), seg("dir", dirs.map((t, i) => ({ id: "dir" + i, t, on: ui.dir === i, go: () => { ui.dir = i; render(); } })))];
    const warn = dayWarning(day); if (warn) out.push(h("p", { class: "gap" }), warn);
    let list = null, stops = null;
    if (l.net === "A") {
      const names = ["Laborables", "Sábados", "Domingos y festivos"];
      if (d.sched.some(s => s?.f)) out.push(h("h2", {}, "Frecuencia"), h("div", { class: "card pad" }, h("table", { class: "days" }, h("tbody", {}, d.sched.map((s, i) => h("tr", { class: i === dt ? "now" : "" }, h("th", { scope: "row" }, names[i] + (i === dt ? " (hoy)" : "")), h("td", { class: "num" }, s ? `${hm(s.f[0])}–${hm(s.f[1])}` : "—"), h("td", {}, s ? s.f[2] === s.f[3] ? `${s.f[2]} min` : `${s.f[2]} / ${s.f[3]} min` : "")))))), h("p", { class: "s gap" }, "Salidas desde la cabecera. Si hay dos cifras, son mañana y tarde; la app cambia de una a otra a las 15:00."));
      else { out.push(h("h2", {}, "Salidas")); d.sched.forEach((s, i) => out.push(h("div", { class: i ? "card pad gap" : "card pad" }, h("p", {}, h("b", {}, names[i] + (i === dt ? " (hoy)" : ""))), s ? h("div", { class: "times num gap", line: l }, s.t.map((t, k) => h("span", { class: i === dt && t[0] < n.min ? "past" : i === dt && s.t.findIndex(q => q[0] >= n.min) === k ? "next" : "" }, hm(t[0]) + (t[1] ? "*".repeat(1 + Object.keys(l.notes).filter(Boolean).indexOf(t[1])) : "")))) : h("p", { class: "s" }, "Sin servicio"))));
        const keys = Object.keys(l.notes).filter(Boolean).filter(k => d.sched.some(s => s?.t.some(t => t[1] === k))); if (keys.length) out.push(h("ul", { class: "s gap" }, keys.map(k => h("li", {}, "*".repeat(1 + Object.keys(l.notes).filter(Boolean).indexOf(k)) + " " + l.notes[k])))); }
      if (l.notes[""]) out.push(h("p", { class: "note gap" }, l.notes[""]));
      out.push(h("p", { class: "s gap" }, ext(`https://aucorsa.es/linea/${l.id.toLowerCase()}/`, "Ver esta línea en la web de Aucorsa")));
      stops = d.stops.map((s, i) => [s, d.off[i] ? `+${d.off[i]} min` : ""]);
    } else {
      const ld = ui.lday && ui.lday >= day ? ui.lday : day; list = consDir(l, ui.dir, ld);
      out.push(h("h2", {}, "Salidas"), h("div", { class: "card pad stack" }, h("label", {}, "Día", h("input", { id: "l-day", type: "date", value: iso(ld), min: iso(day), max: iso(E.LAST_DAY), onchange: e => { const v = fromIso(e.target.value); ui.lday = v && v >= day && v <= E.LAST_DAY ? v : null; render(); } })), ld !== day && dayWarning(ld), list.length ? h("div", { class: "times num", line: l }, list.map(t => h("button", { class: ld === day && t.start < n.min ? "past" : list.find(x => ld > day || x.start >= n.min) === t ? "next" : "", onclick: () => consSheet(t, 0) }, hm(t.start)))) : h("p", { class: "s" }, "No circula ese día."), h("p", { class: "s" }, "Toca una hora para ver todas sus paradas.")));
      const big = list.reduce((a, t) => !a || DATA.patterns[t.p][3].length > DATA.patterns[a.p][3].length ? t : a, null); if (big) stops = DATA.patterns[big.p][3].map((s, i) => [s, DATA.patterns[big.p][4][i] ? `+${DATA.patterns[big.p][4][i]} min` : ""]);
    }
    if (stops) out.push(h("h2", {}, "Paradas"), h("div", { class: "card pad" }, stopList(l, stops)));
    return out;
  }
  const stopList = (l, a) => h("ol", { class: "stops", line: l }, a.map(([s, t]) => h("li", {}, h("button", { onclick: () => placeSheet(N.placeOf[s]) }, N.stops[s].name), h("span", { class: "num" }, t))));

  let again = null, redo = false; // hoja que se refresca con cada dato en directo
  function busSheet(trip) {
    const b = Live.state.buses.find(x => x.trip === trip), d = $("sheet");
    if (!b) { again = null; if (redo) { shut(d); toast("Ese autobús ha terminado su viaje"); } return; }
    const l = N.lines[b.line], t = b.p && b.times ? b.times.filter(([i, x]) => b.p.stops[i] >= 0 && x > Live.clock() / 1000 - 20) : [];
    again = () => busSheet(trip);
    sheet(`${l.id} a ${b.p ? l.dirs[b.p.dir].dest : "destino sin confirmar"}`, [occ(b.occ), `posición de hace ${Math.max(0, Math.round(Live.clock() / 1000 - b.ts))} s`].filter(Boolean).join(" · ").replace(/^./, c => c.toUpperCase()),
      h("button", { class: "b p", onclick: () => { shut(d); ui.mmin = null; ui.mnet = "A"; ui.mline = null; go("mapa"); BusMap.set({ net: "A", line: null }); BusMap.follow(trip); toast("Siguiendo este autobús"); } }, "Seguir en el mapa"),
      t.length ? h("div", { class: "card pad" }, stopList(l, t.map(([i, x]) => [b.p.stops[i], hm(epochMin(x))]))) : h("p", { class: "note" }, "Aún no hay previsión de paradas para este autobús."));
  }
  function sheet(title, sub, ...body) { const d = $("sheet"), y = redo ? d.scrollTop : 0; d.replaceChildren(h("div", { class: "head" }, h("div", { class: "grow" }, h("h2", { tabindex: -1, autofocus: true }, title), sub && h("small", {}, sub)), h("button", { class: "ic", "aria-label": "Cerrar", onclick: () => shut(d) }, icon("x"))), h("div", { class: "body stack" }, ...body)); if (!d.open || closing.has(d)) reveal(d); else if (!redo && !calm.matches) d.querySelector(".body").animate([{ opacity: .2, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: SPRING }); d.scrollTop = y; }
  function consSheet(t, i) { again = null; const p = DATA.patterns[t.p], l = N.lines.find(x => x.route === p[0]); sheet(`${l.id} a ${DATA.towns[DATA.stops[E.destStop(t.p)][4]][0]}`, "Sale a las " + hm(t.start + p[4][i]), h("div", { class: "card pad" }, stopList(l, p[3].map((s, k) => [s, hm(t.start + p[4][k])]).slice(i)))); }
  function rowSheet(r, p) {
    const l = r.line, n = now(); let body;
    if (l.net === "C") return consSheet(r.trip, r.i);
    const d = l.dirs[r.dir], day = r.night ? E.addDays(r.day, -1) : r.day, at = r.night ? r.at + 1440 : r.at, s = N.sched(l, r.dir, day);
    if (!s) body = h("p", { class: "note" }, "Servicio fuera del horario habitual.");
    else if (s.f) body = h("p", { class: "note" }, `Por esta parada pasa entre las ${hm(s.f[0] + d.off[r.i])} y las ${hm(s.f[1] + d.off[r.i])}, ${s.f[2] === s.f[3] ? `cada ${s.f[2]} min.` : `cada ${s.f[2]} min por la mañana y cada ${s.f[3]} por la tarde.`}`);
    else body = h("div", { class: "card pad" }, h("p", {}, h("b", {}, `Horas aproximadas en esta parada, ${when(r.day, n.day)}`)), h("div", { class: "times num gap", line: l }, s.t.filter(t => N.usable(t[1], day)).map(t => { const a = t[0] + d.off[r.i]; return h("span", { class: a === at ? "next" : a < at ? "past" : "" }, hm(a)); })));
    const lv = r.live ? Live.at(r.stop, l.i, r.dir).filter(a => a.t > Live.clock() / 1000 - 20) : [];
    if (lv.length) body = [h("ul", { class: "card list" }, lv.map(a => { const at = onTime(a, l.i, r.dir, r.stop, n.day); return h("li", {}, h("button", { class: "item", disabled: !a.bus, onclick: () => busSheet(a.trip) }, badge(l), h("span", { class: "t" }, h("b", {}, "Llega a las " + hm(at)), h("small", {}, a.bus ? [stopsAway(a.away), occ(a.occ)].filter(Boolean).join(" · ") : "Todavía no ha salido")), h("span", { class: "r num" }, Math.max(0, Math.floor(at - now().f + .15)), h("i", {}, "min")))); })), body];
    again = r.live ? () => rowSheet(r, p) : null;
    sheet(`${l.id} a ${r.dest}`, N.stops[r.stop].name + (N.stops[r.stop].code ? ` · parada ${N.stops[r.stop].code}` : ""), body, h("div", { class: "btns" }, h("button", { class: "b p", onclick: () => { shut($("sheet")); openLine(l.i, r.dir); } }, "Ver la línea"), h("button", { class: "b", onclick: () => { shut($("sheet")); showPlace(p); } }, "En el mapa")), h("p", { class: "s" }, ext(`https://aucorsa.es/linea/${l.id.toLowerCase()}/`, "Ver en la web de Aucorsa")), h("div", { class: "card pad" }, stopList(l, d.stops.slice(r.i).map((x, k) => [x, k ? `+${d.off[r.i + k] - d.off[r.i]} min` : ""]))));
  }
  function placeSheet(p) {
    const n = now(), P = N.places[p], b = N.board(p, n.day, Live.on ? n.f : n.min), fav = h("button", { class: "b", onclick: () => { toggleFav(p); fav.textContent = isFav(p) ? "★ Favorita" : "☆ Guardar"; } }, isFav(p) ? "★ Favorita" : "☆ Guardar");
    again = () => placeSheet(p); const c = $("sheet"); sheet(P.name, P.area + (P.codes.length ? ` · parada${P.codes.length > 1 ? "s" : ""} ${P.codes.join(", ")}` : ""), h("div", { class: "btns" }, h("button", { class: "b p", onclick: () => { ui.place = p; shut(c); go("salidas"); } }, "Abrir salidas"), fav),
      b.length ? h("ul", { class: "card list" }, b.slice(0, 8).map(r => row(r, p))) : h("p", { class: "note" }, "Parada solo de bajada."),
      h("div", { class: "btns" }, h("button", { class: "b", onclick: () => { ui.from = { place: p }; shut(c); go("ir"); } }, "Salir de aquí"), h("button", { class: "b", onclick: () => { ui.to = { place: p }; shut(c); go("ir"); } }, "Ir aquí")), h("p", {}, ext(`https://www.google.com/maps/search/?api=1&query=${P.lat},${P.lon}`, "Abrir en Google Maps")));
  }
  function tripSheet(j) {
    again = null;
    const parts = []; if (j.startWalk) parts.push(h("p", { class: "note" }, `Anda ${j.startWalk} min hasta ${N.stops[j.legs[0].from].name}.`));
    j.legs.forEach((x, i) => { const seq = x.line.net === "A" ? x.line.dirs[x.dir].stops.slice(x.a, x.b + 1).map((s, k) => [s, (x.freq ? "≈ " : "") + hm(k && x.live && N.api.reach?.(x.tid, x.a + k, x.dep) || x.dep + x.line.dirs[x.dir].off[x.a + k] - x.line.dirs[x.dir].off[x.a])]) : DATA.patterns[x.trip.p][3].slice(x.a, x.b + 1).map((s, k) => [s, hm(x.trip.start + DATA.patterns[x.trip.p][4][x.a + k])]);
      if (i) { const p = j.legs[i - 1], same = p.to === x.from; parts.push(h("p", { class: "note" }, `Transbordo: ${same ? "en la misma parada" : "anda hasta " + N.stops[x.from].name}. Espera ${Math.max(0, Math.round(x.dep - p.arr))} min en total.`)); }
      parts.push(h("div", { class: "card pad stack" }, h("div", { class: "row" }, badge(x.line), h("div", {}, h("b", {}, "Hacia " + (x.line.net === "A" ? x.line.dirs[x.dir].dest : DATA.towns[DATA.stops[E.destStop(x.trip.p)][4]][0])), h("small", {}, x.freq ? ` · cada ${x.freq} min` : x.flag && x.line.notes[x.flag] ? " · " + x.line.notes[x.flag] : ""))), stopList(x.line, seq))); });
    if (j.endWalk) parts.push(h("p", { class: "note" }, `Anda ${j.endWalk} min hasta tu destino.`));
    const c = j.legs.find(x => x.line.net === "C"), z = j.legs.findLast(x => x.line.net === "C"), f = c ? DATA.stops[c.from][4] : CORDOBA, t = z ? DATA.stops[z.to][4] : CORDOBA;
    sheet(`${nameOf(ui.from)} → ${nameOf(ui.to)}`, `${long(j.day)} · ${dur(j.arr - j.leave)}`, ...parts, h("div", { class: "card pad three" }, [[eur(j.card), "tarjeta"], [eur(j.single), "billetes"], [eur(j.single - j.card), "ahorras"]].map(([a, b]) => h("p", {}, h("span", { class: "num" }, a), h("small", {}, b)))), h("button", { class: "b p", onclick: () => { saved(Store.add({ t: Live.clock(), type: "viaje", amt: j.card, single: j.single, from: f, to: t }), "Viaje apuntado en tu tarjeta"); shut($("sheet")); } }, `Apuntar en mi tarjeta (${eur(j.card)})`));
  }
  function formSheet() {
    again = null;
    const f = ui.form, d = ui.draft, trip = f === "viaje", urban = trip && d.from === CORDOBA && d.to === CORDOBA, pr = trip ? urban ? { card: 43, single: 130 } : E.fare(d.from, d.to) : null, sel = (id, k) => h("select", { id, onchange: e => { d[k] = +e.target.value; delete d.amt; formSheet(); } }, [...DATA.towns.keys()].sort((a, b) => DATA.towns[a][0].localeCompare(DATA.towns[b][0], "es")).map(t => h("option", { value: t, selected: t === d[k] }, DATA.towns[t][0])));
    sheet(trip ? "Apuntar viaje" : f === "recarga" ? "Apuntar recarga" : "¿Cuánto saldo tienes?", trip ? urban ? "Dentro de Córdoba, tarifa urbana" : d.from === d.to ? "Dentro del mismo pueblo" : "Entre pueblos" : null, h("form", { class: "stack", novalidate: true, onsubmit: e => {
      e.preventDefault(); const c = Store.cents($("f-amt").value); if (c === null || c > 50000 || (f === "recarga" && !c)) { $("f-err").textContent = "Escribe un importe como 12,50 (máximo 500 €)."; $("f-amt").focus(); return; }
      const m = { t: Live.clock(), type: f, amt: c }; if (trip) Object.assign(m, { single: pr.single, from: d.from, to: d.to }); saved(Store.add(m), trip ? "Viaje apuntado" : f === "recarga" ? "Recarga apuntada" : "Saldo actualizado"); ui.form = null; ui.draft = {}; shut($("sheet")); render();
    } }, trip && h("div", { class: "two" }, h("label", {}, "Desde", sel("f1", "from")), h("label", {}, "Hasta", sel("f2", "to"))), h("label", {}, trip ? "Importe cobrado (€)" : "Importe (€)", h("input", { id: "f-amt", inputmode: "decimal", autocomplete: "off", maxlength: 6, placeholder: "12,50", value: d.amt ?? (trip ? (pr.card / 100).toFixed(2).replace(".", ",") : ""), oninput: e => { d.amt = e.target.value; } })), trip && h("p", { class: "s" }, "Precio de 2026. Si la máquina te cobra otra cantidad, cámbiala aquí."), h("p", { id: "f-err", role: "alert" }), h("div", { class: "btns" }, h("button", { class: "b p", type: "submit" }, "Guardar"))));
  }

  function search(cb, withLines, here, title) {
    const d = $("search"), res = h("div", { class: "res" }), inp = h("input", { id: "q", type: "search", placeholder: withLines ? "Parada, número, línea o pueblo" : "Parada, número o pueblo", autocomplete: "off", autocorrect: "off", spellcheck: "false", "aria-label": "Buscar", oninput: () => fill(inp.value) });
    const pick = x => () => { if (closing.has(d)) return; shut(d); cb(x); };
    const pItem = p => h("li", {}, h("button", { class: "item", onclick: pick({ place: p }) }, icon("pin"), h("span", { class: "t" }, h("b", {}, N.places[p].name), h("small", {}, [N.places[p].area === "Córdoba" ? "" : N.places[p].area, "líneas " + N.places[p].lines.map(i => N.lines[i].id).join(", ")].filter(Boolean).join(" · ")))));
    function fill(q) {
      const k = N.norm(q), words = q.split(/\s+/).map(N.norm).filter(Boolean), num = /^\d+$/.test(q.trim()) ? q.trim() : null, out = [];
      if (!k && here) out.push(h("ul", { class: "card list gap" }, h("li", {}, h("button", { class: "item", id: "q-here", onclick: pick({ here: true }) }, icon("near"), h("span", { class: "t" }, h("b", {}, "Tu ubicación"), h("small", {}, here))))));
      if (!k) { const f = favs(), s = f.length ? f : [HOME, place("A456"), place("A64")]; out.push(h("h2", {}, f.length ? "Tus favoritas" : "Muy usadas"), h("ul", { class: "card list" }, s.map(pItem))); if (withLines) { res.replaceChildren(...out); return; } }
      if (withLines && k) { const l = N.lines.filter(l => N.norm(l.id).startsWith(k) || N.norm(l.id).replace("m", "").startsWith(k) || k.length > 2 && N.norm(l.long).includes(k)).slice(0, 8); if (l.length) out.push(h("h2", {}, "Líneas"), h("ul", { class: "card list" }, l.map(x => h("li", {}, h("button", { class: "item", onclick: pick({ line: x.i }) }, badge(x), h("span", { class: "t" }, h("b", {}, x.long))))))); }
      const t = [...DATA.towns.keys()].filter(t => t !== CORDOBA && N.norm(DATA.towns[t][0]).includes(k)).slice(0, k ? 8 : 40);
      const ps = k ? [...N.places.keys()].map(i => { const P = N.places[i], a = N.norm(P.name); return [i, num && P.codes.includes(num) ? 0 : a.startsWith(k) ? 1 : a.includes(k) ? 2 : words.length > 1 && words.every(w => a.includes(w)) ? 2.5 : N.norm(P.area).includes(k) && P.area !== "Córdoba" ? 3 : 9]; }).filter(x => x[1] < 9).sort((a, b) => a[1] - b[1] || N.places[b[0]].lines.length - N.places[a[0]].lines.length).slice(0, 40) : [];
      if (!withLines && t.length) out.push(h("h2", {}, "Pueblos"), h("ul", { class: "card list" }, t.map(i => h("li", {}, h("button", { class: "item", onclick: pick({ town: i }) }, icon("bus"), h("span", { class: "t" }, h("b", {}, DATA.towns[i][0]), h("small", {}, "Todas sus paradas del Consorcio")))))));
      if (ps.length) out.push(h("h2", {}, "Paradas"), h("ul", { class: "card list" }, ps.map(x => pItem(x[0]))));
      if (!out.length) out.push(h("p", { class: "note gap" }, `Nada coincide con «${q.slice(0, 40)}». Prueba con la calle o el número de la parada.`));
      res.replaceChildren(...out); res.scrollTop = 0;
    }
    d.replaceChildren(title && h("p", { class: "sq" }, h("b", {}, title)) || "", h("div", { class: "sbar" }, inp, h("button", { class: "b x", onclick: () => shut(d) }, "Cancelar")), res); fill(""); reveal(d); inp.focus();
  }
  const noGps = e => toast(!Live.on ? "La ubicación funciona en la app instalada, no en esta vista previa." : e?.code === 1 ? "No tengo permiso para ver tu ubicación. Actívalo en los ajustes del móvil." : "No he podido encontrar tu ubicación. Prueba otra vez."); 
  function nearMe() {
    if (!navigator.geolocation) return noGps(); try { navigator.geolocation.getCurrentPosition(g => nearSheet({ lat: g.coords.latitude, lon: g.coords.longitude }), noGps, { timeout: 9000, maximumAge: 60000 }); } catch { noGps(); }
  }
  function nearSheet(me) {
    const l = [...N.places.keys()].map(i => [i, N.metres(me, N.places[i])]).sort((a, b) => a[1] - b[1]).slice(0, 8); if (l[0][1] > 15000) return toast("Estás lejos de las paradas de esta red"); sheet("Cerca de ti", (again = null, "Tu posición no se envía ni se guarda"), h("ul", { class: "card list" }, l.map(([p, m]) => h("li", {}, h("button", { class: "item", onclick: () => { ui.place = p; shut($("sheet")); go("salidas"); } }, icon("pin"), h("span", { class: "t" }, h("b", {}, N.places[p].name), h("small", {}, "líneas " + N.places[p].lines.map(i => N.lines[i].id).join(", "))), h("span", { class: "r num" }, Math.max(1, Math.round(m / 60)), h("i", {}, "min")))))));
  }

  function mapCtl() {
    const n = now(), m = ui.mmin ?? n.min;
    $("mapctl").replaceChildren(seg("mnet", [["A", "Ciudad"], ["C", "Pueblos"]].map(([k, t]) => ({ id: "m-" + k, t, on: ui.mnet === k, go: () => { ui.mnet = k; ui.mline = null; BusMap.set({ net: k, line: null }, true); mapCtl(); } }))),
      h("div", { class: "chips" }, N.lines.filter(l => l.net === ui.mnet).map(l => h("button", { class: "badge", line: l, "aria-label": "Línea " + l.id, "aria-pressed": String(ui.mline === null || ui.mline === l.i), onclick: () => { ui.mline = ui.mline === l.i ? null : l.i; BusMap.set({ line: ui.mline }, true); mapCtl(); } }, l.id))),
      h("div", { id: "mapfoot" }, h("div", { class: "row" }, h("span", { class: "num", id: "mtime" }, hm(m)), h("input", { id: "mslide", class: "grow", type: "range", min: 300, max: 1439, value: Math.max(300, m), "aria-label": "Hora del mapa", oninput: e => { ui.mmin = +e.target.value; mapTick(); } }), h("button", { class: "b x", onclick: () => { ui.mmin = null; mapCtl(); } }, "Ahora")), h("p", { class: "s", id: "minfo" })));
    const c = $("mapctl").querySelector(".chips"), on = c.querySelectorAll("[aria-pressed=true]"); if (on.length === 1) c.scrollLeft = on[0].offsetLeft - c.clientWidth / 2 + 24; mapTick();
  }
  const liveNow = () => Live.on && ui.mmin === null && Live.fresh(Live.clock() / 1000);
  function mapTick() {
    const n = now(), m = ui.mmin ?? n.min, live = liveNow(), timed = N.running(n.day, ui.mmin === null ? n.f : m).filter(b => !live || N.lines[b.line].net === "C");
    const list = live ? [...timed, ...Live.state.buses.map(b => ({ id: b.trip, line: b.line, live: true, lat: b.lat, lon: b.lon, shape: b.m !== null && b.p ? b.p.id : null, pos: b.m !== null && b.p ? () => Live.metres(b, Live.clock() / 1000) / b.p.len : null }))] : timed;
    const v = list.filter(x => ui.mline === null ? N.lines[x.line].net === ui.mnet : x.line === ui.mline).length, l = ui.mline === null ? null : N.lines[ui.mline]; BusMap.set({ buses: list });
    if (!$("minfo")) return; $("mtime").textContent = hm(m); $("mslide").value = Math.max(300, m); const net = l ? l.net : ui.mnet, bus = `${v} ${v === 1 ? "autobús" : "autobuses"}`;
    $("minfo").replaceChildren(...(live && net === "A" ? [h("span", { class: "on-air" }, "En directo"), ` · ${v ? bus + ". Toca uno para ver a dónde va." : "ningún autobús en la calle ahora."}`]
      : [(Live.on && ui.mmin === null && net === "A" ? "Sin conexión con Aucorsa ahora mismo. " : "") + (net === "C" ? v ? `${bus} según horario: el Consorcio no publica dónde están.` : "Ningún autobús de los pueblos en ruta a esta hora." : l && l.dirs[0].sched[0]?.f ? "Esta línea va por frecuencia: fuera del directo no se puede situar." : v ? `${bus} según horario, no en directo. Solo líneas con hora fija.` : "Ningún autobús con hora fija en ruta a esta hora.")]));
  }
  function pillTick() { const e = $("pill"); if (!e) return; const s = Live.state, t = Math.round(Live.clock() / 1000 - s.at); e.replaceChildren(...(Live.fresh(Live.clock() / 1000) ? [h("span", { class: "on-air" }, "En directo"), ` · actualizado hace ${Math.max(0, t)} s`] : s.ok || Live.failed ? [h("span", { class: "off-air" }, "Sin directo"), " · se muestra el horario previsto"] : ["Conectando con Aucorsa…"])); }
  // Refresco suave: solo cambia lo que es distinto, y nunca mientras tienes el dedo en la pantalla.
  let finger = false; addEventListener("pointerdown", () => { finger = true; }, true); for (const e of ["pointerup", "pointercancel"]) addEventListener(e, () => setTimeout(() => { finger = false; }, 350), true);
  function soften() {
    if (finger || $("search").open) return;
    if ($("sheet").open) { if (again) { redo = true; const all = () => [...$("sheet").querySelectorAll("button,a,h2")], k = all().indexOf(document.activeElement); again(); redo = false; if (k >= 0) all()[k]?.focus({ preventScroll: true }); } return; }
    if (!["salidas", "ir"].includes(ui.view) && !(ui.view === "lineas" && ui.line === null) || locating || ["SELECT", "INPUT"].includes(document.activeElement?.tagName)) return;
    const v = $("view"), kids = views[ui.view]().flat().filter(Boolean), old = [...v.children], id = document.activeElement?.id, num = v.querySelector(".hero .big")?.textContent;
    if (kids.length !== old.length) { const y = v.scrollTop, x = v.querySelector(".chips")?.scrollLeft ?? 0; v.replaceChildren(...kids); v.scrollTop = y; if (v.querySelector(".chips")) v.querySelector(".chips").scrollLeft = x; }
    else kids.forEach((k, i) => { if (k.tagName === "DETAILS" && old[i].tagName === "DETAILS") k.open = old[i].open; if (old[i].id !== "pill" && !old[i].isEqualNode(k)) old[i].replaceWith(k); });
    const big = v.querySelector(".hero .big"); if (big && num !== undefined && big.textContent !== num && !calm.matches) big.animate([{ opacity: .15, transform: "translateY(10px) scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: SPRING });
    if (ui.view === "salidas") tint(); if (id && document.activeElement === document.body) $(id)?.focus({ preventScroll: true }); pillTick();
  }
  function showPlace(p) { const net = N.places[p].lines.some(i => N.lines[i].net === "A") ? "A" : "C"; ui.mnet = net; ui.mline = null; go("mapa"); BusMap.set({ net, line: null }); BusMap.focus(p); }
  function openLine(i, dir = 0) { ui.line = i; ui.dir = dir; ui.net = N.lines[i].net; go("lineas"); }
  function go(v) { ui.view = v; ui.wipe = false; locating = false; render(true); }
  const TABS = { salidas: ["Salidas", "clock"], mapa: ["Mapa", "map"], ir: ["Cómo ir", "go"], lineas: ["Líneas", "bus"], tarjeta: ["Tarjeta", "card"] };
  function render(top) {
    const v = $("view"), f = document.activeElement?.id, y = top === true ? 0 : v.scrollTop, cl = v.querySelector(".chips")?.scrollLeft ?? 0; document.body.dataset.view = ui.view;
    v.replaceChildren(...views[ui.view]().flat().filter(Boolean)); v.scrollTop = y; const c = v.querySelector(".chips"); if (c) c.scrollLeft = cl;
    tabs(); tint(); if (top === true && !calm.matches && shown !== null) enter(v, Math.sign(Object.keys(TABS).indexOf(ui.view) - Object.keys(TABS).indexOf(shown))); const was = shown; shown = ui.view; edge();
    const map = ui.view === "mapa" || innerWidth >= 960; BusMap.awake(map); gps(); if (map) mapCtl(); if (top === true && ui.view === "mapa" && !calm.matches && was !== "mapa") [...$("mapctl").children].forEach(e => e.animate([{ opacity: 0, transform: `translateY(${e.id === "mapfoot" ? 14 : -10}px)` }, { opacity: 1, transform: "none" }], { duration: 320, easing: SPRING })); pillTick(); if (f && !$("sheet").open && !$("search").open) $(f)?.focus({ preventScroll: true });
  }
  let shown = null, lens = null;
  function tabs() {
    const nav = $("nav"), keys = Object.keys(TABS), k = keys.indexOf(ui.view), pos = n => `translateX(${n * 100}%)`;
    if (!lens) nav.replaceChildren(lens = h("i", { class: "lens", "aria-hidden": "true" }), ...keys.map(k => h("button", { id: "n-" + k, onclick: () => { if (k === "lineas") ui.line = null; if (k === ui.view && $("view").scrollTop > 0 && k !== "lineas") return $("view").scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" }); go(k); } }, icon(TABS[k][1]), h("span", {}, TABS[k][0]))));
    keys.forEach(x => x === ui.view ? $("n-" + x).setAttribute("aria-current", "page") : $("n-" + x).removeAttribute("aria-current"));
    const old = shown === null ? k : keys.indexOf(shown); lens.style.transform = pos(k);
    if (old !== k && !calm.matches) lens.animate([{ transform: pos(old) }, { transform: `${pos((old + k) / 2)} scale(1.14,.94)`, offset: .4 }, { transform: pos(k) }], { duration: 420, easing: SPRING });
  }
  // Entrada suave del contenido, solo al cambiar de pantalla: nunca con los refrescos del directo.
  function enter(v, dir) { [...v.children].slice(0, 9).forEach((e, i) => e.animate([{ opacity: 0, transform: dir ? `translateX(${dir * 22}px)` : "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 320, delay: i * 18, easing: SPRING, fill: "backwards" })); }
  const tint = () => document.body.style.setProperty("--amb", ui.view === "tarjeta" ? "#e8304f" : ui.view === "lineas" && ui.line !== null ? N.lines[ui.line].color : ui.view === "salidas" ? $("view").querySelector(".hero")?.style.getPropertyValue("--c") || "#1f45e0" : "#1f45e0");
  const edge = () => { const on = $("view").scrollTop > 46 && ui.view !== "mapa"; $("edge").classList.toggle("on", on); if (on) $("edge").firstElementChild.textContent = ui.view === "lineas" && ui.line !== null ? "Línea " + N.lines[ui.line].id : TABS[ui.view][0]; };
  function swipe(d) {
    let s = null, y = 0;
    d.addEventListener("touchstart", e => { s = e.touches.length > 1 || closing.has(d) || e.target.closest("input,select") ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY, t: performance.now(), on: false, ok: e.target.closest(".head") !== null || d.scrollTop <= 0 }; y = 0; }, { passive: true });
    d.addEventListener("touchmove", e => {
      if (!s?.ok) return; const p = e.touches[0], dy = p.clientY - s.y, dx = Math.abs(p.clientX - s.x);
      if (!s.on) { if (dy < -4 || dx > 12) { s.ok = false; return; } if (dy > 0 && e.cancelable) e.preventDefault(); if (dy < 7) return; s.on = true; s.y += 7; s.t = performance.now(); }
      if (e.cancelable) e.preventDefault(); y = Math.max(0, p.clientY - s.y); d.style.transform = `translateY(${y}px)`;
    }, { passive: false });
    const end = () => { if (!s?.on) return; const v = y / Math.max(1, performance.now() - s.t); s = null; if (y > d.clientHeight * .33 || v > .55 && y > 24) return shut(d, y); d.style.transform = ""; if (!calm.matches) d.animate([{ transform: `translateY(${y}px)` }, { transform: "none" }], { duration: 300, easing: SPRING }); };
    d.addEventListener("touchend", end); d.addEventListener("touchcancel", end);
  }
  let last = -1;
  function start(s) {
    if (s && typeof s === "object" && views[s.view]) for (const k of Object.keys(ui)) if (k in s) ui[k] = s[k]; ui.form = null;
    BusMap.pad(110, 190); BusMap.init($("map"), $("buses"), placeSheet, busSheet); BusMap.set({ net: ui.mnet, line: ui.mline }); render(true); last = now().min; $("view").addEventListener("scroll", edge, { passive: true });
    addEventListener("resize", () => { const m = ui.view === "mapa" || innerWidth >= 960; BusMap.awake(m); if (m && !$("minfo")) mapCtl(); });
    setTimeout(() => (window.requestIdleCallback ?? setTimeout)(() => BusMap.warm()), 1300); // el mapa queda pintado antes de abrirlo
    const vv = window.visualViewport, kb = () => document.documentElement.style.setProperty("--kb", Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)) + "px"); vv?.addEventListener("resize", kb); vv?.addEventListener("scroll", kb);
    const src = document.querySelector('meta[name="aucorsiva-live"]')?.content;
    if (src) { N.api.live = (line, dir, stop, day, min) => { const t = Live.clock() / 1000, n = now(); if (day !== n.day || !Live.fresh(t)) return null; const a = Live.at(stop, line, dir).find(a => n.f + (a.t - t) / 60 >= min - .35); if (!a) return null; return { at: Math.max(min, onTime(a, line, dir, stop, day)), live: true, away: a.away, occ: a.occ, trip: a.trip }; };
      N.api.reach = (trip, i, from) => { const b = Live.state.buses.find(x => x.trip === trip), x = b?.p && b.p.stops[i] === N.lines[b.line].dirs[b.p.dir].stops[i] ? b.times?.find(y => y[0] === i) : null, at = x ? epochMin(x[1]) : 0; return at > from ? at : 0; };
      BusMap.streets("/mapa/"); $("credit").hidden = false;
      Live.start(src, () => { soften(); mapTick(); pillTick(); }); setInterval(() => { if (!document.hidden) pillTick(); }, 1000); setInterval(() => { if (!document.hidden) { soften(); mapTick(); } }, 5000); render(); }
    const beat = () => { const m = now().min; if (m === last) return; last = m; if (Live.on) return; if (ui.view === "salidas" && !$("sheet").open && !$("search").open && !["SELECT", "INPUT"].includes(document.activeElement?.tagName)) render(); else mapTick(); };
    setInterval(beat, 2000); document.addEventListener("visibilitychange", () => { if (!document.hidden) beat(); });
  }
  // Tu ubicación en el mapa: solo mientras lo miras. La primera vez el móvil pide permiso; si dices que no, no se insiste.
  let watch = null, fix = null, center = false, away = false;
  const paintMe = on => $("z-me").setAttribute("aria-pressed", String(on));
  const meEvent = e => { if (e === "suelto") paintMe(false); else if (fix) nearSheet(fix); };
  function stopMe() { if (watch !== null) navigator.geolocation.clearWatch(watch); watch = null; }
  function startMe(asked) {
    if (!navigator.geolocation) return asked && noGps(); if (asked || !fix) center = true; if (asked && fix) { center = false; paintMe(true); BusMap.me(fix, true, meEvent); } if (watch !== null) { if (asked && away) toast("Estás fuera de la zona del mapa"); return; }
    try { watch = navigator.geolocation.watchPosition(g => {
      const c = g.coords; if (S().gps !== true) { S().gps = true; Store.save(); } away = !BusMap.around(c.latitude, c.longitude); if (away) { fix = null; paintMe(false); if (center) { center = false; toast("Estás fuera de la zona del mapa"); } return BusMap.me(null); }
      fix = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, dir: Number.isFinite(c.heading) && c.speed > .7 ? c.heading : null }; BusMap.me(fix, center, meEvent); if (center) { center = false; paintMe(true); }
    }, e => { if (e.code === 1) { stopMe(); fix = null; BusMap.me(null); paintMe(false); S().gps = false; Store.save(); } if (asked || e.code === 1) noGps(e); asked = false; }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }); } catch { noGps(); }
  }
  const gps = () => { const on = ui.view === "mapa" && !document.hidden; if (on && Live.on && S().gps !== false) startMe(false); else if (!on) stopMe(); };
  document.addEventListener("visibilitychange", gps); $("z-me").append(icon("near")); $("z-me").onclick = () => startMe(true);
  $("z-fit").append(icon("fit")); $("z-in").onclick = () => BusMap.zoom(1.7); $("z-out").onclick = () => BusMap.zoom(1 / 1.7); $("z-fit").onclick = () => BusMap.fit();
  $("sheet").addEventListener("click", e => { if (e.target === $("sheet")) shut($("sheet")); });
  for (const d of [$("sheet"), $("search")]) d.addEventListener("cancel", e => { e.preventDefault(); shut(d); });
  swipe($("sheet"));
  const hot = window.claude?.hot; hot?.snapshot?.(() => JSON.parse(JSON.stringify(ui))); if (hot?.ready) hot.ready(start); else start(hot?.data);
}
