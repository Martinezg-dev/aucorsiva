"use strict";
// Datos personales: solo en este dispositivo. Todo lo que se lee se valida campo a campo.
const Store = (() => {
  const KEY = "ribera.v1", TYPES = ["lectura", "recarga", "viaje"], MAX = 50000;
  const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const blank = () => ({ favs: [], home: null, walk: 5, low: 300, gps: null, spots: { casa: null, trabajo: null }, log: [] });
  function clean(x) {
    const s = blank();
    if (!x || typeof x !== "object") return s;
    const keys = new Set(Net.stops.map(p => p.key)), nTowns = DATA.towns.length;
    if (Array.isArray(x.favs)) s.favs = [...new Set(x.favs)].filter(k => typeof k === "string" && keys.has(k)).slice(0, 40);
    if (typeof x.home === "string" && DATA.towns.some(t => t[0] === x.home)) s.home = x.home;
    if (int(x.walk, 0, 45)) s.walk = x.walk;
    if (int(x.low, 0, 5000)) s.low = x.low;
    if (typeof x.gps === "boolean") s.gps = x.gps;
    for (const k of ["casa", "trabajo"]) { const v = x.spots?.[k]; if (typeof v === "string" && (keys.has(v) || v.startsWith("T:") && DATA.towns.some(t => t[0] === v.slice(2)))) s.spots[k] = v; }
    if (Array.isArray(x.log)) for (const e of x.log.slice(-2000)) {
      if (!e || !TYPES.includes(e.type) || !int(e.t, 1.7e12, 4.1e12) || !int(e.amt, 0, MAX)) continue;
      const o = { t: e.t, type: e.type, amt: e.amt };
      if (e.type === "viaje") {
        if (int(e.single, 0, MAX)) o.single = e.single;
        if (int(e.from, 0, nTowns - 1) && int(e.to, 0, nTowns - 1)) { o.from = e.from; o.to = e.to; }
      }
      s.log.push(o);
    }
    return s;
  }
  let ok = true, data = blank();
  try { data = clean(JSON.parse(localStorage.getItem(KEY))); } catch { ok = false; }
  let asked = false; // pide que el sistema no borre los datos por falta de uso
  const keep = () => { if (!asked) { asked = true; navigator.storage?.persist?.().catch(() => {}); } };
  function save() { try { localStorage.setItem(KEY, JSON.stringify(data)); ok = true; } catch { ok = false; } return ok; }
  save();
  const balance = log => {
    let b = null;
    for (const e of log) b = e.type === "lectura" ? e.amt : b === null ? null : b + (e.type === "recarga" ? e.amt : -e.amt);
    return b;
  };
  const cents = txt => { const m = /^(\d{1,3})(?:[.,](\d{1,2}))?$/.exec(String(txt).trim()); return m ? +m[1] * 100 + +((m[2] || "0").padEnd(2, "0")) : null; };
  return { clean, cents, balance, save, get ok() { return ok; }, get data() { return data; },
    add(e) { data.log.push(e); keep(); return save(); },
    remove(e) { data.log = data.log.filter(x => x !== e); return save(); },
    wipe() { data = blank(); try { localStorage.removeItem(KEY); } catch { ok = false; } } };
})();
if (typeof module !== "undefined") module.exports = Store;
