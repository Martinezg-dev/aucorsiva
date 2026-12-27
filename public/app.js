"use strict";
// Interfaz. Regla de seguridad: todo texto entra como nodo de texto, nunca como HTML.
{
  const E = Engine, N = Net, $ = id => document.getElementById(id), SVG = "http://www.w3.org/2000/svg";
  const PATH = { clock: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18M12 7.5V12l3 2", map: "M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5zM9 4v13M15 6.500v13", go: "M6 20a2 2 0 1 0 0-4a2 2 0 0 0 0 4M18 8a2 2 0 1 0 0-4a2 2 0 0 0 0 4M8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7", bus: "M6 4h12a2 2 0 0 1 2 2v11H4V6a2 2 0 0 1 2-2M4 11h16M7 17v3M17 17v3M8 14h.01M16 14h.01", card: "M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1M3 10h18M7 14.500h4", search: "M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14M16 16l4.500 4.500", star: "m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900L12 16.900l-5.200 2.800 1-5.900L3.500 9.700l5.900-.8z", swap: "M8 4v15M4.500 15.500 8 19l3.500-3.500M16 20V5M12.500 8.500 16 5l3.500 3.500", back: "M15 5l-7 7 7 7", x: "M6 6l12 12M18 6 6 18", pin: "M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21M12 12a2.500 2.500 0 1 0 0-5a2.500 2.500 0 0 0 0 5", fit: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5", near: "m4 11 16-7-7 16-2-7z" };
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
  const when = (d, n) => d === n ? "hoy" : d === E.addDays(n, 1) ? "mañana" : "el " + short(d);
  const badge = (l, sm) => h("span", { class: sm ? "badge sm" : "badge", line: l }, l.id);
  const S = () => Store.data, place = k => N.placeOf[N.stops.findIndex(s => s.key === k)];
  const CORDOBA = DATA.towns.findIndex(t => t[0] === "Córdoba"), HOME = place("99");
  const ui = { view: "salidas", place: HOME, net: "A", line: null, dir: 0, lday: null, mnet: "A", mline: null, mmin: null, from: null, to: null, pday: null, pmin: null, form: null, draft: {}, wipe: false };
  const favs = () => [...new Set(S().favs.map(place))].filter(p => p !== undefined);
  if (favs().length) ui.place = favs()[0];
  let tt; const toast = t => { $("toast").textContent = t; $("toast").classList.add("on"); clearTimeout(tt); tt = setTimeout(() => $("toast").classList.remove("on"), 2600); };
  const saved = (ok, t) => toast(ok ? t : "Este navegador no deja guardar: se perderá al cerrar");
  const isFav = p => favs().includes(p);
  function toggleFav(p) { const on = isFav(p); S().favs = on ? S().favs.filter(k => place(k) !== p) : [...S().favs, N.places[p].key]; saved(Store.save(), on ? "Quitada de favoritas" : "Guardada en favoritas"); }
  function dayWarning(n) {
    if (n > E.LAST_DAY) return h("p", { class: "note warn" }, "Los horarios de los pueblos terminaron el " + long(E.LAST_DAY) + ". Hay que actualizar la app.");
    if (n % 10000 === 1224 || n % 10000 === 1231 || n % 10000 === 105 || E.ODD_DAYS.has(n)) return h("p", { class: "note warn" }, `El ${long(n)} es una fecha especial y el servicio puede cambiar. Confírmalo con Aucorsa o el Consorcio.`);
    if (E.HOLIDAYS.has(n)) return h("p", { class: "note warn" }, "Es festivo: se muestra el servicio de domingo.");
    return null;
  }
  // Espera de una fila: exacta si hay hora, y como intervalo si la línea funciona por frecuencia.
  const OCC = ["va vacío", "va con sitio", "quedan pocos asientos", "de pie", "muy lleno", "completo"], occ = o => o === null || o === undefined ? "" : OCC[o];
  const stopsAway = a => a === null || a === undefined ? "" : a <= 0 ? "próxima parada" : a === 1 ? "a 1 parada" : `a ${a} paradas`;
  function span(r) {
    if (r.live) { const m = Math.floor(r.wait + .15); return m < 1 ? { big: "Llega", unit: "", live: true } : { big: String(m), unit: "min", live: true }; }
    if (r.freq && !r.first && r.wait < 1440) { const top = Math.min(r.freq, Math.ceil(r.max ?? r.freq)); return top <= 1 ? { big: "Ahora", unit: "", sub: "último paso" } : { big: `0–${top}`, unit: "min", sub: `cada ${r.freq} min` }; }
    if (r.wait < 1) return { big: "Ahora", unit: "", sub: (r.approx ? "≈ " : "") + hm(r.at) };
    if (r.wait < 60) return { big: String(Math.round(r.wait)), unit: "min", sub: (r.approx ? "≈ " : "") + hm(r.at) };
    return { big: hm(r.at), unit: "", sub: when(r.day, now().day) };
  }
  const via = r => { if (r.live) return [stopsAway(r.away), occ(r.occ), r.then !== null ? `luego ${hm(r.then)}` : ""].filter(Boolean).join(" · ") || "hora prevista"; return r.line.net === "C" ? "último del día" : r.freq ? `cada ${r.freq} min` + (Live.on && Live.fresh(Live.clock() / 1000) && r.day === now().day ? " · sin autobús localizado" : "") : r.then !== null && r.then !== undefined ? `después, ${hm(r.then)}` : "último del día"; };
  const row = (r, p) => { const w = span(r); return h("li", {}, h("button", { class: "item", onclick: () => rowSheet(r, p) }, badge(r.line), h("span", { class: "t" }, h("b", {}, r.dest), h("small", {}, r.line.net === "C" && r.then !== null ? `después, ${hm(r.then)}` : via(r))), h("span", { class: "r num" }, w.big, w.unit && h("i", {}, w.unit), w.live ? h("span", { class: "on-air" }, "directo") : h("small", {}, r.freq && !r.first ? "espera" : w.sub)))); };

  const views = {
    salidas() {
      const n = now(), P = N.places[ui.place], all = N.board(ui.place, n.day, Live.on ? n.f : n.min), today = all.filter(r => r.day === n.day), later = all.filter(r => r.day !== n.day), first = all[0];
      const chips = favs().length ? favs() : [HOME, place("A456"), place("A64")];
      const out = [h("h1", { class: "title" }, h("span", {}, "Salidas"), h("button", { class: "ic", "aria-label": "Paradas cerca de mí", onclick: nearMe }, icon("near"))), Live.on ? h("p", { id: "pill" }) : h("p", { class: "s", id: "demo" }, "Vista previa con horarios. El directo funciona en la app instalada."),
        h("button", { class: "field", id: "open-search", onclick: () => search(x => { if (x.line !== undefined) openLine(x.line); else { ui.place = x.place; render(true); } }, true) }, icon("search"), "Busca una parada, línea o pueblo"),
        h("div", { class: "chips" }, [...new Set([...chips, ui.place])].map(p => h("button", { "aria-pressed": String(p === ui.place), onclick: () => { ui.place = p; render(true); } }, N.places[p].name.replace("Estación de Autobuses y Renfe", "Estación").replace("Claudio Marcelo (Tendillas)", "Tendillas"))))];
      if (!first) return [...out, h("p", { class: "note" }, "Desde aquí no hay salidas previstas. Puede ser una parada solo de bajada."), about()];
      const w = span(first), l = first.line, exact = !(first.freq && !first.first), leave = first.wait - S().walk, d = l.net === "A" ? l.dirs[first.dir].stops.length : 6, me = Math.min(5, Math.max(0, Math.round(first.i / Math.max(1, d - 1) * 5)));
      out.push(h("button", { class: "hero", line: l, onclick: () => rowSheet(first, ui.place) }, h("div", { class: "row" }, h("span", { class: "num id" }, l.id), h("span", { class: "to grow" }, first.dest)),
        h("p", { class: "num big" }, w.big, w.unit && h("i", {}, w.unit)),
        h("p", {}, first.live ? [h("span", { class: "on-air" }, "En directo"), `. Llega a las ${hm(first.at)}. `, h("b", {}, leave >= 1 ? `Sal a las ${hm((first.at - S().walk + 1440) % 1440)}.` : "Sal ya.")] : exact ? [`Pasa ${when(first.day, n.day)} ${first.approx ? "sobre las" : "a las"} ${hm(first.at)}. `, first.wait < 1440 && h("b", {}, leave > 0 ? `Sal a las ${hm((first.at - S().walk + 1440) % 1440)}.` : "Sal ya.")] : [`Pasa cada ${first.freq} minutos. `, h("b", {}, `Como mucho, a las ${hm(n.min + first.max)}.`)]),
        first.live ? (first.away !== null || first.occ !== null) && h("div", {}, first.away !== null && h("div", { class: "track", "aria-hidden": "true" }, Array.from({ length: Math.min(6, first.away + 2) }, (_, i) => [i > 0 && h("i"), h("span", { class: i === 0 ? "bus" : i === Math.min(6, first.away + 2) - 1 ? "me" : "" })])), h("p", { class: "gap" }, h("b", {}, [stopsAway(first.away), occ(first.occ)].filter(Boolean).join(" · ").replace(/^./, c => c.toUpperCase())))) : h("div", { class: "track", "aria-hidden": "true" }, [0, 1, 2, 3, 4, 5].map(i => [i > 0 && h("i"), h("span", { class: i === me ? "me" : "" })]))));
      const act = h("div", { class: "btns gap" }, h("button", { class: "b", id: "fav", "aria-pressed": String(isFav(ui.place)), onclick: () => { toggleFav(ui.place); render(); } }, isFav(ui.place) ? "★ Favorita" : "☆ Guardar"), h("button", { class: "b", onclick: () => showPlace(ui.place) }, "Ver en el mapa"));
      for (const a of Live.on ? Live.state.alerts : []) if (P.lines.some(i => a.lines.includes(i))) out.push(h("p", { class: "note warn gap" }, h("b", {}, a.title + ". "), a.body));
      out.push(act, h("h2", {}, P.name)); const warn = dayWarning(n.day); if (warn) out.push(warn, h("p", { class: "gap" }));
      if (today.length) out.push(h("ul", { class: "card list" }, today.map(r => row(r, ui.place))));
      if (later.length) out.push(h("h2", {}, today.length ? "Ya no pasan hoy" : "Próximo servicio"), h("ul", { class: "card list" }, later.map(r => row(r, ui.place))));
      out.push(h("div", { class: "card pad gap stack" }, h("label", {}, `Tardas ${S().walk} min andando a la parada`, h("input", { id: "walk", type: "range", min: 0, max: 45, value: S().walk, onchange: e => { S().walk = +e.target.value; Store.save(); render(); } }))), lastHome(n), about());
      return out;
    },
    ir() {
      const n = now(), day = ui.pday && ui.pday >= n.day ? ui.pday : n.day, min = ui.pmin ?? (day === n.day ? n.min : 480);
      const lab = x => x === null ? h("span", {}, "Elige una parada o un pueblo") : h("b", {}, nameOf(x)), pick = k => () => search(x => { ui[k] = x; render(true); });
      const out = [h("h1", { class: "title" }, "Cómo ir"), h("div", { class: "card od" }, h("button", { class: "field", id: "p-from", "aria-label": "Origen", onclick: pick("from") }, h("i", { class: "dot" }), lab(ui.from)), h("button", { class: "field", id: "p-to", "aria-label": "Destino", onclick: pick("to") }, h("i", { class: "dot e" }), lab(ui.to)), h("button", { class: "ic", "aria-label": "Intercambiar origen y destino", onclick: () => { [ui.from, ui.to] = [ui.to, ui.from]; render(); } }, icon("swap"))),
        h("div", { class: "two gap" }, h("label", {}, "Día", h("input", { id: "p-day", type: "date", value: iso(day), min: iso(n.day), max: iso(E.LAST_DAY), onchange: e => { const v = fromIso(e.target.value); ui.pday = v && v >= n.day && v <= E.LAST_DAY ? v : null; render(); } })), h("label", {}, "Salir a partir de", h("input", { id: "p-time", type: "time", value: two(Math.floor(min / 60)) + ":" + two(min % 60), onchange: e => { const m = /^(\d\d):(\d\d)$/.exec(e.target.value); ui.pmin = m ? +m[1] * 60 + +m[2] : null; render(); } })))];
      if (ui.pmin !== null || ui.pday !== null) out.push(h("button", { class: "b x", onclick: () => { ui.pmin = ui.pday = null; render(); } }, "Salir ahora"));
      const w = dayWarning(day); if (w) out.push(w);
      if (ui.from === null || ui.to === null) return [...out, h("h2", {}, "Prueba con"), h("ul", { class: "card list" }, [[{ town: town("Posadas") }, { place: N.places.findIndex(p => p.name === "Hospital Reina Sofía") }], [{ place: place("A456") }, { town: town("Villafranca de Córdoba") }], [{ place: HOME }, { town: town("Baena") }]].map(([a, b]) => h("li", {}, h("button", { class: "item", onclick: () => { ui.from = a; ui.to = b; render(true); } }, icon("go"), h("span", { class: "t" }, h("b", {}, nameOf(a)), h("small", {}, "a " + nameOf(b)))))))];
      const A = stopsOf(ui.from), B = stopsOf(ui.to);
      if (JSON.stringify(ui.from) === JSON.stringify(ui.to)) return [...out, h("p", { class: "note gap" }, "El origen y el destino son el mismo sitio.")];
      const res = N.plan(A, B, day, Live.on && ui.pmin === null && day === n.day ? n.f : min), near = Math.min(...A.map(a => Math.min(...B.map(b => N.metres(N.stops[a], N.stops[b])))));
      out.push(h("h2", {}, res.length ? "Opciones" : "Sin opciones"));
      if (near < 700) out.push(h("p", { class: "note" }, `Están muy cerca: unos ${Math.ceil(near / 60)} minutos andando.`), h("p", { class: "gap" }));
      if (!res.length) out.push(h("p", { class: "note" }, "A esa hora ya no hay combinación. "), day < E.LAST_DAY && h("button", { class: "b p gap", onclick: () => { ui.pday = E.addDays(day, 1); ui.pmin = 360; render(true); } }, "Ver mañana por la mañana"));
      else out.push(h("ul", { class: "card list" }, res.map(j => h("li", {}, h("button", { class: "trip", onclick: () => tripSheet(j) }, h("div", { class: "row" }, h("span", { class: "num grow" }, `${hm(j.leave)} – ${j.legs.some(x => x.freq) ? "≈ " : ""}${hm(j.arr)}`), h("span", { class: "num" }, dur(j.arr - j.leave))), h("div", { class: "legs" }, strip(j)), j.legs[0].live && h("p", { class: "s" }, h("span", { class: "on-air" }, `La ${j.legs[0].line.id} pasa a las ${hm(j.legs[0].dep)}`)), h("small", {}, `${j.legs.length === 1 ? "Directo" : j.legs.length === 2 ? "1 transbordo" : "2 transbordos"} · ${j.approx ? "≈ " : ""}${eur(j.card)} con tarjeta · sube en ${N.stops[j.legs[0].from].name}`))))));
      out.push(h("p", { class: "s gap" }, "Si una línea con frecuencia no tiene dato en directo, se cuenta la espera media. Precios con la tarjeta del Consorcio, consultados el 26/12/2026; pueden cambiar en 2027."));
      return out;
    },
    lineas() {
      if (ui.line !== null) return lineView(N.lines[ui.line]);
      const g = (t, f) => [t && h("h2", {}, t), h("div", { class: "grid" }, N.lines.filter(f).map(l => h("button", { class: "tile", line: l, onclick: () => openLine(l.i) }, h("span", { class: "num" }, l.id), h("span", {}, l.long.replace(/^Córdoba – /, "")))))];
      return [h("h1", { class: "title" }, "Líneas"), h("div", { class: "seg" }, [["A", "Ciudad · Aucorsa"], ["C", "Pueblos · Consorcio"]].map(([k, t]) => h("button", { id: "net-" + k, "aria-pressed": String(ui.net === k), onclick: () => { ui.net = k; render(true); } }, t))),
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
      if (s.log.length) out.push(h("h2", {}, "Movimientos"), h("ul", { class: "card list" }, s.log.slice(-30).reverse().map(e => h("li", {}, h("div", { class: "item" }, h("span", { class: "t" }, h("b", {}, e.type === "recarga" ? "Recarga" : e.type === "lectura" ? "Saldo leído" : e.from === undefined ? "Viaje" : e.from === e.to ? e.from === CORDOBA ? "Viaje urbano" : `Viaje en ${DATA.towns[e.from][0]}` : `${DATA.towns[e.from][0]} → ${DATA.towns[e.to][0]}`), h("small", {}, stamp(e.t))), h("span", { class: "num r" }, (e.type === "viaje" ? "−" : e.type === "recarga" ? "+" : "") + eur(e.amt)), h("button", { class: "ic", "aria-label": "Borrar movimiento", onclick: () => { saved(Store.remove(e), "Movimiento borrado"); render(); } }, icon("x")))))));
      out.push(h("h2", {}, "Ajustes"), h("div", { class: "card pad stack" }, bal !== null && h("button", { class: "b", onclick: open("lectura") }, "Corregir saldo"), h("label", {}, "Avisar si queda menos de", h("select", { id: "low", onchange: e => { S().low = +e.target.value; Store.save(); render(); } }, [100, 200, 300, 500, 1000].map(c => h("option", { value: c, selected: c === s.low }, eur(c))))), h("p", { class: "s" }, "La app no lee la tarjeta: calcula el saldo con lo que apuntas. No pide número, nombre ni cuenta, y todo se queda en este dispositivo."),
        h("button", { class: ui.wipe ? "b d" : "b", onclick: () => { if (!ui.wipe) { ui.wipe = true; return render(); } Store.wipe(); ui.wipe = false; ui.place = HOME; toast("Datos borrados"); render(); } }, ui.wipe ? "Pulsa otra vez para borrarlo todo" : "Borrar todos mis datos")));
      return out;
    },
    mapa() { return [h("h1", { class: "title" }, "Mapa"), h("p", { class: "note" }, "Toca una parada en el mapa para ver qué pasa por ella.")]; }
  };
  const ext = (u, t) => h("a", { href: u, target: "_blank", rel: "noopener noreferrer" }, t);
  const town = n => DATA.towns.findIndex(t => t[0] === n), nameOf = x => x.town !== undefined ? DATA.towns[x.town][0] : N.places[x.place].name;
  const stopsOf = x => x.town !== undefined ? DATA.stops.map((s, i) => s[4] === x.town ? i : -1).filter(i => i >= 0) : N.places[x.place].stops;
  const dur = m => { m = Math.round(m); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${two(m % 60)}`; };
  function strip(j) { const out = []; let t = j.leave; for (const x of j.legs) { if (x.dep - t >= 1) out.push(h("span", { class: "w", flex: x.dep - t }, x.dep - t > 14 ? `${Math.round(x.dep - t)}′` : "")); out.push(h("span", { class: "num", line: x.line, flex: Math.max(4, x.arr - x.dep) }, x.line.id)); t = x.arr; } if (j.arr - t >= 1) out.push(h("span", { class: "w", flex: j.arr - t })); return out; }
  function lastHome(n) {
    const i = S().home ? town(S().home) : -1, sel = h("label", {}, "Tu pueblo", h("select", { id: "home", onchange: e => { S().home = e.target.value === "" ? null : DATA.towns[+e.target.value][0]; Store.save(); render(); } }, h("option", { value: "" }, "Elige dónde vives"), [...DATA.towns.keys()].filter(t => t !== CORDOBA).sort((a, b) => DATA.towns[a][0].localeCompare(DATA.towns[b][0], "es")).map(t => h("option", { value: t, selected: t === i }, DATA.towns[t][0]))));
    let txt = null; if (i >= 0 && i !== CORDOBA) { const l = E.plan(CORDOBA, i, n.day).list.at(-1); txt = !l ? `Hoy no hay autobús del Consorcio de Córdoba a ${S().home}.` : l.dep >= n.min ? `El último de hoy sale de la estación a las ${hm(l.dep)}: quedan ${dur(l.dep - n.min)}.` : `El último de hoy salió a las ${hm(l.dep)}.`; }
    return h("div", {}, h("h2", {}, "Última vuelta a casa"), h("div", { class: "card pad stack" }, txt && h("p", {}, h("b", {}, txt)), sel));
  }
  const about = () => h("div", { class: "s gap stack" }, h("p", {}, Live.on ? "Aucorsa va en directo: posición, llegadas y ocupación que publica la empresa. Los autobuses de los pueblos usan el horario, porque el Consorcio no publica dónde están." : "Son horarios previstos, no la posición real del autobús. «≈» indica una hora calculada para tu parada."), h("p", {}, "Consorcio: información proporcionada por el Portal de Datos Abiertos de la Red de Consorcios de Transporte de Andalucía. Aucorsa: datos de Aucorsa vía el Punto de Acceso Nacional, tratados por esta app, y horarios de aucorsa.es del 26/12/2026. ", ext("https://www.transportes.gob.es/", "Powered by MITRAMS"), "."), Live.on && h("p", {}, h("a", { href: "medir.html" }, "Comprobar la precisión del directo")), h("p", {}, "Aucorsiva es una app independiente y sin ánimo de lucro, sin relación con Aucorsa, el Consorcio, la Junta ni el Ministerio."));

  const consDir = (l, dir, n) => E.dayTrips(n).filter(t => DATA.patterns[t.p][0] === l.route && DATA.patterns[t.p][1] === dir).sort((a, b) => a.start - b.start).filter((t, i, a) => !a.slice(0, i).some(o => o.start === t.start && E.destStop(o.p) === E.destStop(t.p)));
  function lineView(l) {
    const n = now(), day = n.day, dt = N.dayType(day), d = l.net === "A" ? l.dirs[ui.dir] : null;
    const dirs = l.net === "A" ? l.dirs.map(x => x.dest) : [l.long.replace(/^Córdoba – /, "").split(" – ").at(-1), "Córdoba"];
    const out = [h("div", { class: "lh", line: l }, h("div", { class: "row" }, h("button", { class: "ic", "aria-label": "Volver a las líneas", onclick: () => { ui.line = null; render(true); } }, icon("back")), h("span", { class: "grow" }), h("button", { class: "ic", "aria-label": "Ver la línea en el mapa", onclick: () => { ui.mnet = l.net; ui.mline = l.i; go("mapa"); BusMap.set({ net: l.net, line: l.i }, true); } }, icon("map"))), h("div", { class: "num" }, l.id), h("p", {}, l.long)),
      h("p", { class: "s gap" }, "Dirección"), h("div", { class: "seg" }, dirs.map((t, i) => h("button", { id: "dir" + i, "aria-pressed": String(ui.dir === i), onclick: () => { ui.dir = i; render(); } }, t)))];
    const warn = dayWarning(day); if (warn) out.push(h("p", { class: "gap" }), warn);
    let list = null, stops = null;
    if (l.net === "A") {
      const names = ["Laborables", "Sábados", "Domingos y festivos"];
      if (d.sched.some(s => s?.f)) out.push(h("h2", {}, "Frecuencia"), h("div", { class: "card pad" }, h("table", { class: "days" }, h("tbody", {}, d.sched.map((s, i) => h("tr", { class: i === dt ? "now" : "" }, h("th", { scope: "row" }, names[i] + (i === dt ? " (hoy)" : "")), h("td", { class: "num" }, s ? `${hm(s.f[0])}–${hm(s.f[1])}` : "—"), h("td", {}, s ? s.f[2] === s.f[3] ? `${s.f[2]} min` : `${s.f[2]} / ${s.f[3]} min` : "")))))), h("p", { class: "s gap" }, "Salidas desde la cabecera. Si hay dos cifras, son mañana y tarde; la app cambia de una a otra a las 15:00."));
      else { out.push(h("h2", {}, "Salidas")); d.sched.forEach((s, i) => out.push(h("div", { class: i ? "card pad gap" : "card pad" }, h("p", {}, h("b", {}, names[i] + (i === dt ? " (hoy)" : ""))), s ? h("div", { class: "times num gap", line: l }, s.t.map((t, k) => h("span", { class: i === dt && t[0] < n.min ? "past" : i === dt && s.t.findIndex(q => q[0] >= n.min) === k ? "next" : "" }, hm(t[0]) + (t[1] ? "*".repeat(1 + Object.keys(l.notes).filter(Boolean).indexOf(t[1])) : "")))) : h("p", { class: "s" }, "Sin servicio"))));
        const keys = Object.keys(l.notes).filter(Boolean).filter(k => d.sched.some(s => s?.t.some(t => t[1] === k))); if (keys.length) out.push(h("ul", { class: "s gap" }, keys.map(k => h("li", {}, "*".repeat(1 + Object.keys(l.notes).filter(Boolean).indexOf(k)) + " " + l.notes[k])))); }
      if (l.notes[""]) out.push(h("p", { class: "note gap" }, l.notes[""]));
      out.push(h("p", { class: "gap" }, ext(`https://aucorsa.es/linea/${l.id.toLowerCase()}/`, "Ver tiempo real en la web de Aucorsa")));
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
    if (!b) { again = null; if (redo) { d.close(); toast("Ese autobús ha terminado su viaje"); } return; }
    const l = N.lines[b.line], t = b.p && b.times ? b.times.filter(([i, x]) => b.p.stops[i] >= 0 && x > Live.clock() / 1000 - 20) : [];
    again = () => busSheet(trip);
    sheet(`${l.id} a ${b.p ? l.dirs[b.p.dir].dest : "destino sin confirmar"}`, [occ(b.occ), `posición de hace ${Math.max(0, Math.round(Live.clock() / 1000 - b.ts))} s`].filter(Boolean).join(" · ").replace(/^./, c => c.toUpperCase()),
      h("button", { class: "b p", onclick: () => { again = null; d.close(); ui.mmin = null; ui.mnet = "A"; ui.mline = null; go("mapa"); BusMap.set({ net: "A", line: null }); BusMap.follow(trip); toast("Siguiendo este autobús"); } }, "Seguir en el mapa"),
      t.length ? h("div", { class: "card pad" }, stopList(l, t.map(([i, x]) => [b.p.stops[i], hm(epochMin(x))]))) : h("p", { class: "note" }, "Aún no hay previsión de paradas para este autobús."));
  }
  function sheet(title, sub, ...body) { const d = $("sheet"), y = redo ? d.scrollTop : 0; d.replaceChildren(h("div", { class: "head" }, h("div", { class: "grow" }, h("h2", {}, title), sub && h("small", {}, sub)), h("button", { class: "ic", "aria-label": "Cerrar", onclick: () => d.close() }, icon("x"))), h("div", { class: "body stack" }, ...body)); if (!d.open) d.showModal(); d.scrollTop = y; }
  function consSheet(t, i) { again = null; const p = DATA.patterns[t.p], l = N.lines.find(x => x.route === p[0]); sheet(`${l.id} a ${DATA.towns[DATA.stops[E.destStop(t.p)][4]][0]}`, "Sale a las " + hm(t.start + p[4][i]), h("div", { class: "card pad" }, stopList(l, p[3].map((s, k) => [s, hm(t.start + p[4][k])]).slice(i)))); }
  function rowSheet(r, p) {
    const l = r.line, n = now(); let body;
    if (l.net === "C") return consSheet(r.trip, r.i);
    const d = l.dirs[r.dir], day = r.night ? E.addDays(r.day, -1) : r.day, at = r.night ? r.at + 1440 : r.at, s = N.sched(l, r.dir, day);
    if (!s) body = h("p", { class: "note" }, "Servicio fuera del horario habitual.");
    else if (s.f) body = h("p", { class: "note" }, `Por esta parada pasa entre las ${hm(s.f[0] + d.off[r.i])} y las ${hm(s.f[1] + d.off[r.i])}, cada ${s.f[2]} min por la mañana y cada ${s.f[3]} por la tarde.`);
    else body = h("div", { class: "card pad" }, h("p", {}, h("b", {}, `Horas aproximadas en esta parada, ${when(r.day, n.day)}`)), h("div", { class: "times num gap", line: l }, s.t.filter(t => N.usable(t[1], day)).map(t => { const a = t[0] + d.off[r.i]; return h("span", { class: a === at ? "next" : a < at ? "past" : "" }, hm(a)); })));
    const lv = r.live ? Live.at(r.stop, l.i, r.dir).filter(a => a.t > Live.clock() / 1000 - 20) : [];
    if (lv.length) body = [h("ul", { class: "card list" }, lv.map(a => h("li", {}, h("button", { class: "item", disabled: !a.bus, onclick: () => busSheet(a.trip) }, badge(l), h("span", { class: "t" }, h("b", {}, "Llega a las " + hm(epochMin(a.t))), h("small", {}, a.bus ? [stopsAway(a.away), occ(a.occ)].filter(Boolean).join(" · ") : "Todavía no ha salido")), h("span", { class: "r num" }, Math.max(0, Math.floor((a.t - Live.clock() / 1000) / 60 + .15)), h("i", {}, "min")))))), body];
    again = r.live ? () => rowSheet(r, p) : null;
    sheet(`${l.id} a ${r.dest}`, N.stops[r.stop].name + (N.stops[r.stop].code ? ` · parada ${N.stops[r.stop].code}` : ""), body, h("div", { class: "btns" }, h("button", { class: "b p", onclick: () => { $("sheet").close(); openLine(l.i, r.dir); } }, "Ver la línea"), h("button", { class: "b", onclick: () => { $("sheet").close(); showPlace(p); } }, "En el mapa")), h("p", {}, ext(`https://aucorsa.es/linea/${l.id.toLowerCase()}/`, "Tiempo real en la web de Aucorsa")), h("div", { class: "card pad" }, stopList(l, d.stops.slice(r.i).map((x, k) => [x, k ? `+${d.off[r.i + k] - d.off[r.i]} min` : ""]))));
  }
  function placeSheet(p) {
    const n = now(), P = N.places[p], b = N.board(p, n.day, Live.on ? n.f : n.min), fav = h("button", { class: "b", onclick: () => { toggleFav(p); fav.textContent = isFav(p) ? "★ Favorita" : "☆ Guardar"; } }, isFav(p) ? "★ Favorita" : "☆ Guardar");
    again = () => placeSheet(p); const c = $("sheet"); sheet(P.name, P.area + (P.codes.length ? ` · parada${P.codes.length > 1 ? "s" : ""} ${P.codes.join(", ")}` : ""), h("div", { class: "btns" }, h("button", { class: "b p", onclick: () => { ui.place = p; c.close(); go("salidas"); } }, "Abrir salidas"), fav),
      b.length ? h("ul", { class: "card list" }, b.slice(0, 8).map(r => row(r, p))) : h("p", { class: "note" }, "Parada solo de bajada."),
      h("div", { class: "btns" }, h("button", { class: "b", onclick: () => { ui.from = { place: p }; c.close(); go("ir"); } }, "Salir de aquí"), h("button", { class: "b", onclick: () => { ui.to = { place: p }; c.close(); go("ir"); } }, "Ir aquí")), h("p", {}, ext(`https://www.google.com/maps/search/?api=1&query=${P.lat},${P.lon}`, "Abrir en Google Maps")));
  }
  function tripSheet(j) {
    again = null;
    const parts = []; if (j.startWalk) parts.push(h("p", { class: "note" }, `Anda ${j.startWalk} min hasta ${N.stops[j.legs[0].from].name}.`));
    j.legs.forEach((x, i) => { const seq = x.line.net === "A" ? x.line.dirs[x.dir].stops.slice(x.a, x.b + 1).map((s, k) => [s, (x.freq ? "≈ " : "") + hm(x.dep + x.line.dirs[x.dir].off[x.a + k] - x.line.dirs[x.dir].off[x.a])]) : DATA.patterns[x.trip.p][3].slice(x.a, x.b + 1).map((s, k) => [s, hm(x.trip.start + DATA.patterns[x.trip.p][4][x.a + k])]);
      if (i) { const p = j.legs[i - 1], same = p.to === x.from; parts.push(h("p", { class: "note" }, `Transbordo: ${same ? "en la misma parada" : "anda hasta " + N.stops[x.from].name}. Espera ${Math.max(0, Math.round(x.dep - p.arr))} min en total.`)); }
      parts.push(h("div", { class: "card pad stack" }, h("div", { class: "row" }, badge(x.line), h("div", {}, h("b", {}, "Hacia " + (x.line.net === "A" ? x.line.dirs[x.dir].dest : DATA.towns[DATA.stops[E.destStop(x.trip.p)][4]][0])), h("small", {}, x.freq ? ` · cada ${x.freq} min` : x.flag && x.line.notes[x.flag] ? " · " + x.line.notes[x.flag] : ""))), stopList(x.line, seq))); });
    if (j.endWalk) parts.push(h("p", { class: "note" }, `Anda ${j.endWalk} min hasta tu destino.`));
    const c = j.legs.find(x => x.line.net === "C"), z = j.legs.findLast(x => x.line.net === "C"), f = c ? DATA.stops[c.from][4] : CORDOBA, t = z ? DATA.stops[z.to][4] : CORDOBA;
    sheet(`${nameOf(ui.from)} → ${nameOf(ui.to)}`, `${long(j.day)} · ${dur(j.arr - j.leave)}`, ...parts, h("div", { class: "card pad three" }, [[eur(j.card), "tarjeta"], [eur(j.single), "billetes"], [eur(j.single - j.card), "ahorras"]].map(([a, b]) => h("p", {}, h("span", { class: "num" }, a), h("small", {}, b)))), h("button", { class: "b p", onclick: () => { saved(Store.add({ t: Live.clock(), type: "viaje", amt: j.card, single: j.single, from: f, to: t }), "Viaje apuntado en tu tarjeta"); $("sheet").close(); } }, `Apuntar en mi tarjeta (${eur(j.card)})`));
  }
  function formSheet() {
    again = null;
    const f = ui.form, d = ui.draft, trip = f === "viaje", urban = trip && d.from === CORDOBA && d.to === CORDOBA, pr = trip ? urban ? { card: 43, single: 130 } : E.fare(d.from, d.to) : null, sel = (id, k) => h("select", { id, onchange: e => { d[k] = +e.target.value; delete d.amt; formSheet(); } }, [...DATA.towns.keys()].sort((a, b) => DATA.towns[a][0].localeCompare(DATA.towns[b][0], "es")).map(t => h("option", { value: t, selected: t === d[k] }, DATA.towns[t][0])));
    sheet(trip ? "Apuntar viaje" : f === "recarga" ? "Apuntar recarga" : "¿Cuánto saldo tienes?", trip ? urban ? "Dentro de Córdoba, tarifa urbana" : d.from === d.to ? "Dentro del mismo pueblo" : "Entre pueblos" : null, h("form", { class: "stack", novalidate: true, onsubmit: e => {
      e.preventDefault(); const c = Store.cents($("f-amt").value); if (c === null || c > 50000 || (f === "recarga" && !c)) { $("f-err").textContent = "Escribe un importe como 12,50 (máximo 500 €)."; $("f-amt").focus(); return; }
      const m = { t: Live.clock(), type: f, amt: c }; if (trip) Object.assign(m, { single: pr.single, from: d.from, to: d.to }); saved(Store.add(m), trip ? "Viaje apuntado" : f === "recarga" ? "Recarga apuntada" : "Saldo actualizado"); ui.form = null; ui.draft = {}; $("sheet").close(); render();
    } }, trip && h("div", { class: "two" }, h("label", {}, "Desde", sel("f1", "from")), h("label", {}, "Hasta", sel("f2", "to"))), h("label", {}, trip ? "Importe cobrado (€)" : "Importe (€)", h("input", { id: "f-amt", inputmode: "decimal", autocomplete: "off", maxlength: 6, placeholder: "12,50", value: d.amt ?? (trip ? (pr.card / 100).toFixed(2).replace(".", ",") : ""), oninput: e => { d.amt = e.target.value; } })), trip && h("p", { class: "s" }, "Precio de 2026. Si la máquina te cobra otra cantidad, cámbiala aquí."), h("p", { id: "f-err", role: "alert" }), h("div", { class: "btns" }, h("button", { class: "b p", type: "submit" }, "Guardar"))));
  }

  function search(cb, withLines) {
    const d = $("search"), res = h("div", { class: "res" }), inp = h("input", { id: "q", type: "search", placeholder: withLines ? "Parada, número, línea o pueblo" : "Parada, número o pueblo", autocomplete: "off", autocorrect: "off", spellcheck: "false", "aria-label": "Buscar", oninput: () => fill(inp.value) });
    const pick = x => () => { d.close(); cb(x); };
    const pItem = p => h("li", {}, h("button", { class: "item", onclick: pick({ place: p }) }, icon("pin"), h("span", { class: "t" }, h("b", {}, N.places[p].name), h("small", {}, [N.places[p].area === "Córdoba" ? "" : N.places[p].area, "líneas " + N.places[p].lines.map(i => N.lines[i].id).join(", ")].filter(Boolean).join(" · ")))));
    function fill(q) {
      const k = N.norm(q), num = /^\d+$/.test(q.trim()) ? q.trim() : null, out = [];
      if (!k) { const f = favs(), s = f.length ? f : [HOME, place("A456"), place("A64")]; out.push(h("h2", {}, f.length ? "Tus favoritas" : "Muy usadas"), h("ul", { class: "card list" }, s.map(pItem))); if (withLines) { res.replaceChildren(...out); return; } }
      if (withLines && k) { const l = N.lines.filter(l => N.norm(l.id).startsWith(k) || N.norm(l.id).replace("m", "").startsWith(k) || k.length > 2 && N.norm(l.long).includes(k)).slice(0, 8); if (l.length) out.push(h("h2", {}, "Líneas"), h("ul", { class: "card list" }, l.map(x => h("li", {}, h("button", { class: "item", onclick: pick({ line: x.i }) }, badge(x), h("span", { class: "t" }, h("b", {}, x.long))))))); }
      const t = [...DATA.towns.keys()].filter(t => t !== CORDOBA && N.norm(DATA.towns[t][0]).includes(k)).slice(0, k ? 8 : 40);
      const ps = k ? [...N.places.keys()].map(i => { const P = N.places[i], a = N.norm(P.name); return [i, num && P.codes.includes(num) ? 0 : a.startsWith(k) ? 1 : a.includes(k) ? 2 : N.norm(P.area).includes(k) && P.area !== "Córdoba" ? 3 : 9]; }).filter(x => x[1] < 9).sort((a, b) => a[1] - b[1] || N.places[b[0]].lines.length - N.places[a[0]].lines.length).slice(0, 40) : [];
      if (!withLines && t.length) out.push(h("h2", {}, "Pueblos"), h("ul", { class: "card list" }, t.map(i => h("li", {}, h("button", { class: "item", onclick: pick({ town: i }) }, icon("bus"), h("span", { class: "t" }, h("b", {}, DATA.towns[i][0]), h("small", {}, "Todas sus paradas del Consorcio")))))));
      if (ps.length) out.push(h("h2", {}, "Paradas"), h("ul", { class: "card list" }, ps.map(x => pItem(x[0]))));
      if (!out.length) out.push(h("p", { class: "note gap" }, `Nada coincide con «${q.slice(0, 40)}». Prueba con la calle o el número de la parada.`));
      res.replaceChildren(...out); res.scrollTop = 0;
    }
    d.replaceChildren(h("div", { class: "sbar" }, inp, h("button", { class: "b x", onclick: () => d.close() }, "Cancelar")), res); fill(""); d.showModal(); inp.focus();
  }
  function nearMe() {
    const fail = e => toast(!Live.on ? "La ubicación funciona en la app instalada, no en esta vista previa." : e?.code === 1 ? "No tengo permiso para ver tu ubicación. Actívalo en los ajustes del móvil." : "No he podido encontrar tu ubicación. Prueba otra vez."); if (!navigator.geolocation) return fail();
    try { navigator.geolocation.getCurrentPosition(g => { const me = { lat: g.coords.latitude, lon: g.coords.longitude }, l = [...N.places.keys()].map(i => [i, N.metres(me, N.places[i])]).sort((a, b) => a[1] - b[1]).slice(0, 8); if (l[0][1] > 15000) return toast("Estás lejos de las paradas de esta red"); sheet("Cerca de ti", (again = null, "Tu ubicación no sale del móvil"), h("ul", { class: "card list" }, l.map(([p, m]) => h("li", {}, h("button", { class: "item", onclick: () => { ui.place = p; $("sheet").close(); render(true); } }, icon("pin"), h("span", { class: "t" }, h("b", {}, N.places[p].name), h("small", {}, "líneas " + N.places[p].lines.map(i => N.lines[i].id).join(", "))), h("span", { class: "r num" }, Math.max(1, Math.round(m / 60)), h("i", {}, "min"))))))); }, fail, { timeout: 9000, maximumAge: 60000 }); } catch { fail(); }
  }

  function mapCtl() {
    const n = now(), m = ui.mmin ?? n.min;
    $("mapctl").replaceChildren(h("div", { class: "seg" }, [["A", "Ciudad"], ["C", "Pueblos"]].map(([k, t]) => h("button", { id: "m-" + k, "aria-pressed": String(ui.mnet === k), onclick: () => { ui.mnet = k; ui.mline = null; BusMap.set({ net: k, line: null }, true); mapCtl(); } }, t))),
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
    if ($("sheet").open) { if (again) { redo = true; const f = document.activeElement?.className; again(); redo = false; if (f === "b p") $("sheet").querySelector(".b.p")?.focus({ preventScroll: true }); } return; }
    if (!["salidas", "ir"].includes(ui.view) || ["SELECT", "INPUT"].includes(document.activeElement?.tagName)) return;
    const v = $("view"), kids = views[ui.view]().flat().filter(Boolean), old = [...v.children], id = document.activeElement?.id;
    if (kids.length !== old.length) { const y = v.scrollTop, x = v.querySelector(".chips")?.scrollLeft ?? 0; v.replaceChildren(...kids); v.scrollTop = y; if (v.querySelector(".chips")) v.querySelector(".chips").scrollLeft = x; }
    else kids.forEach((k, i) => { if (old[i].id !== "pill" && !old[i].isEqualNode(k)) old[i].replaceWith(k); });
    if (id && document.activeElement === document.body) $(id)?.focus({ preventScroll: true }); pillTick();
  }
  function showPlace(p) { const net = N.places[p].lines.some(i => N.lines[i].net === "A") ? "A" : "C"; ui.mnet = net; ui.mline = null; go("mapa"); BusMap.set({ net, line: null }); BusMap.focus(p); }
  function openLine(i, dir = 0) { ui.line = i; ui.dir = dir; ui.net = N.lines[i].net; go("lineas"); }
  function go(v) { ui.view = v; ui.wipe = false; render(true); }
  const TABS = { salidas: ["Salidas", "clock"], mapa: ["Mapa", "map"], ir: ["Cómo ir", "go"], lineas: ["Líneas", "bus"], tarjeta: ["Tarjeta", "card"] };
  function render(top) {
    const v = $("view"), f = document.activeElement?.id, y = top === true ? 0 : v.scrollTop, cl = v.querySelector(".chips")?.scrollLeft ?? 0; document.body.dataset.view = ui.view;
    v.replaceChildren(...views[ui.view]().flat().filter(Boolean)); v.scrollTop = y; const c = v.querySelector(".chips"); if (c) c.scrollLeft = cl;
    $("nav").replaceChildren(...Object.entries(TABS).map(([k, [t, i]]) => h("button", { id: "n-" + k, "aria-current": k === ui.view ? "page" : null, onclick: () => { if (k === "lineas") ui.line = null; go(k); } }, icon(i), t)));
    if (ui.view === "mapa" || innerWidth >= 960) mapCtl(); pillTick(); if (f && !$("sheet").open && !$("search").open) $(f)?.focus({ preventScroll: true });
  }
  let last = -1;
  function start(s) {
    if (s && typeof s === "object" && views[s.view]) for (const k of Object.keys(ui)) if (k in s) ui[k] = s[k]; ui.form = null;
    BusMap.pad(110, 150); BusMap.init($("map"), $("buses"), placeSheet, busSheet); BusMap.set({ net: ui.mnet, line: ui.mline }); render(true); last = now().min;
    const src = document.querySelector('meta[name="aucorsiva-live"]')?.content;
    if (src) { N.api.live = (line, dir, stop, day, min) => { const t = Live.clock() / 1000, n = now(); if (day !== n.day || !Live.fresh(t)) return null; const a = Live.at(stop, line, dir).find(a => n.f + (a.t - t) / 60 >= min - .35); return a ? { at: Math.max(min, n.f + (a.t - t) / 60), live: true, away: a.away, occ: a.occ, trip: a.trip } : null; };
      N.api.reach = (trip, i, from) => { const b = Live.state.buses.find(x => x.trip === trip), x = b?.p && b.p.stops[i] === N.lines[b.line].dirs[b.p.dir].stops[i] ? b.times?.find(y => y[0] === i) : null, at = x ? epochMin(x[1]) : 0; return at > from ? at : 0; };
      Live.start(src, () => { soften(); mapTick(); pillTick(); }); setInterval(() => { if (!document.hidden) pillTick(); }, 1000); setInterval(() => { if (!document.hidden) { soften(); mapTick(); } }, 5000); render(); }
    const beat = () => { const m = now().min; if (m === last) return; last = m; if (Live.on) return; if (ui.view === "salidas" && !$("sheet").open && !$("search").open && !["SELECT", "INPUT"].includes(document.activeElement?.tagName)) render(); else mapTick(); };
    setInterval(beat, 2000); document.addEventListener("visibilitychange", () => { if (!document.hidden) beat(); });
  }
  $("z-fit").append(icon("fit")); $("z-in").onclick = () => BusMap.zoom(1.7); $("z-out").onclick = () => BusMap.zoom(1 / 1.7); $("z-fit").onclick = () => BusMap.fit();
  $("sheet").addEventListener("click", e => { if (e.target === $("sheet")) $("sheet").close(); });
  const hot = window.claude?.hot; hot?.snapshot?.(() => JSON.parse(JSON.stringify(ui))); if (hot?.ready) hot.ready(start); else start(hot?.data);
}
