// Puente con el servicio en vivo oficial de Aucorsa (GTFS-Realtime, publicado en el Punto de Acceso Nacional).
// Hace falta porque Aucorsa no permite leerlo directamente desde el navegador. No recibe parámetros,
// no guarda nada y solo consulta estas tres direcciones fijas. Las matrículas nunca salen de aquí.
const BASE = "https://api.aucorsa.es/GTFSRTapi/api/";
const TTL = 4000, TIMEOUT = 6000, MAX_BYTES = 3_000_000;

// Lector mínimo de protobuf. Esquema: número de campo -> [nombre, tipo o submensaje, repetido]
const TR = { 1: ["translation", { 1: ["text", "s"] }, 1] };
const TRIP = { 1: ["tripId", "s"], 4: ["scheduleRelationship", "v"], 5: ["routeId", "s"] }, EVENT = { 2: ["time", "v"] };
const SCHEMA = {
  1: ["header", { 3: ["timestamp", "v"] }],
  2: ["entity", {
    3: ["tripUpdate", { 1: ["trip", TRIP], 2: ["stopTimeUpdate", { 1: ["stopSequence", "v"], 2: ["arrival", EVENT], 3: ["departure", EVENT], 5: ["scheduleRelationship", "v"] }, 1] }],
    4: ["vehicle", { 1: ["trip", TRIP], 2: ["position", { 1: ["latitude", "f"], 2: ["longitude", "f"], 4: ["odometer", "d"] }], 5: ["timestamp", "v"], 9: ["occupancyStatus", "v"] }],
    5: ["alert", { 5: ["informedEntity", { 2: ["routeId", "s"], 5: ["stopId", "s"] }, 1], 10: ["headerText", TR], 11: ["descriptionText", TR] }]
  }, 1]
};
export function decode(buf, schema = SCHEMA, start = 0, end = buf.length) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), out = {}; let p = start;
  const varint = () => { let r = 0, m = 1; for (let i = 0; i < 10; i++) { if (p >= end) throw new Error("mensaje cortado"); const b = buf[p++]; r += (b & 127) * m; if (b < 128) return r; m *= 128; } throw new Error("varint no válido"); };
  while (p < end) {
    const tag = varint(), field = Math.floor(tag / 8), wire = tag % 8, def = schema[field]; let v;
    if (wire === 0) v = varint();
    else if (wire === 1) { if (p + 8 > end) throw new Error("mensaje cortado"); v = def?.[1] === "d" ? dv.getFloat64(p, true) : 0; p += 8; }
    else if (wire === 5) { if (p + 4 > end) throw new Error("mensaje cortado"); v = def?.[1] === "f" ? dv.getFloat32(p, true) : 0; p += 4; }
    else if (wire === 2) { const n = varint(); if (p + n > end) throw new Error("mensaje cortado"); if (def) v = def[1] === "s" ? new TextDecoder().decode(buf.subarray(p, p + n)) : typeof def[1] === "object" ? decode(buf, def[1], p, p + n) : undefined; p += n; }
    else throw new Error("tipo desconocido");
    if (def && v !== undefined) def[2] ? (out[def[0]] ||= []).push(v) : out[def[0]] = v;
  }
  return out;
}

const OCC = ["EMPTY", "MANY_SEATS_AVAILABLE", "FEW_SEATS_AVAILABLE", "STANDING_ROOM_ONLY", "CRUSHED_STANDING_ROOM_ONLY", "FULL"];
const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
const id = v => typeof v === "string" && /^[\w.-]{1,60}$/.test(v) ? v : null;
const text = t => String(t?.translation?.[0]?.text ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 240);
const T0 = 1.7e9, T1 = 4.1e9;
// Deja solo lo que la app usa, validado campo a campo.
export function trim(vp, tu, al) {
  const v = [], u = [], a = [];
  for (const { vehicle: x } of (vp?.entity ?? []).slice(0, 500)) {
    const trip = id(x?.trip?.tripId), route = id(x?.trip?.routeId), lat = num(x?.position?.latitude, 37, 39), lon = num(x?.position?.longitude, -6, -4), ts = num(x?.timestamp, T0, T1);
    if (!trip || !route || lat === null || lon === null || ts === null) continue;
    const o = typeof x.occupancyStatus === "number" ? x.occupancyStatus : OCC.indexOf(x.occupancyStatus);
    v.push([trip, route, +lat.toFixed(5), +lon.toFixed(5), num(x.position.odometer, 0, 1e6), ts, o >= 0 && o < OCC.length ? o : null]);
  }
  // Se descartan los viajes cancelados, las paradas suprimidas y unas llegadas mucho más viejas que las posiciones.
  const off = (r, n, s) => r === n || r === s, old = num(vp?.header?.timestamp, T0, T1) - num(tu?.header?.timestamp, T0, T1) > 180;
  for (const { tripUpdate: x } of old ? [] : (tu?.entity ?? []).slice(0, 1000)) {
    if (off(x?.trip?.scheduleRelationship, 3, "CANCELED")) continue;
    const trip = id(x?.trip?.tripId), route = id(x?.trip?.routeId); if (!trip || !route) continue;
    const s = (x.stopTimeUpdate ?? []).slice(0, 120).filter(y => !off(y.scheduleRelationship, 1, "SKIPPED")).map(y => [num(y.stopSequence, 1, 500), num(y.arrival?.time ?? y.departure?.time, T0, T1)]).filter(y => y[0] !== null && y[1] !== null);
    if (s.length) u.push([trip, route, s]);
  }
  for (const { alert: x } of (al?.entity ?? []).slice(0, 60)) {
    const e = (x?.informedEntity ?? []).slice(0, 200), t = text(x?.headerText); if (t) a.push([[...new Set(e.map(y => id(y.routeId)).filter(Boolean))], t, text(x.descriptionText)]);
  }
  return { t: num(vp?.header?.timestamp, T0, T1) ?? Math.floor(Date.now() / 1000), v, u, a };
}

async function get(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT), redirect: "error", headers: { "User-Agent": "Aucorsiva/1.0 (app personal de autobuses)" } });
  if (!r.ok) throw new Error("HTTP " + r.status);
  const b = new Uint8Array(await r.arrayBuffer()); if (b.length > MAX_BYTES) throw new Error("respuesta demasiado grande"); return b;
}
async function feed(name) {
  try { const x = decode(await get(BASE + name)); if (x.header) return x; throw new Error("sin cabecera"); }
  catch { return JSON.parse(new TextDecoder().decode(await get(BASE + name + "/debug"))); }
}
let cache = null, busy = null;
let al0 = null, alAt = 0; // los avisos cambian poco: se piden una vez por minuto
async function alerts() { if (Date.now() - alAt > 60000) { alAt = Date.now(); al0 = await feed("alert").catch(() => al0); } return al0; }
async function load() {
  const [vp, tu, al] = await Promise.all([feed("vehicleposition"), feed("tripupdate"), alerts()]);
  return JSON.stringify({ n: Date.now(), ...trim(vp, tu, al) });
}
export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8"); res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "GET" && req.method !== "HEAD") { res.statusCode = 405; return res.end('{"error":"método no permitido"}'); }
  if (req.url.includes("?")) { res.statusCode = 400; res.setHeader("Cache-Control", "public, max-age=0, s-maxage=3600"); return res.end('{"error":"sin parámetros"}'); }
  try {
    if (!cache || Date.now() - cache.at > TTL) { busy ||= load().then(body => { cache = { at: Date.now(), body }; }).finally(() => { busy = null; }); await busy; }
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=4, stale-while-revalidate=4"); res.statusCode = 200; res.end(cache.body);
  } catch (e) { console.error("directo:", e?.message); res.setHeader("Cache-Control", "public, max-age=0, s-maxage=5"); res.statusCode = 502; res.end('{"error":"Aucorsa no responde"}'); }
}
