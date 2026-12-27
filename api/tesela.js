// Calles del mapa: teselas del mapa base oficial del IGN (CC BY 4.0 scne.es), servidas desde la propia app.
// Así el móvil no contacta con terceros. Solo admite números y solo la zona de Córdoba.
const NEAR = [38.6, 37.2, -5.8, -3.9], WIDE = [39.2, 36.6, -7, -2.6], MAX = 400_000;
const row = (lat, n) => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2 * n, col = (lon, n) => (lon + 180) / 360 * n;
export function allowed(z, x, y) {
  if (![z, x, y].every(Number.isInteger) || z < 8 || z > 18) return false; const n = 2 ** z, [N, S, W, E] = z < 12 ? WIDE : NEAR;
  return x >= Math.floor(col(W, n)) && x <= Math.floor(col(E, n)) && y >= Math.floor(row(N, n)) && y <= Math.floor(row(S, n));
}
export default async function handler(req, res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  const fail = (code, age) => { res.statusCode = code; res.setHeader("Cache-Control", `public, max-age=0, s-maxage=${age}`); res.end(); };
  if (req.method !== "GET" && req.method !== "HEAD") return fail(405, 0);
  const q = new URL(req.url, "http://x").searchParams, [z, x, y] = ["z", "x", "y"].map(k => /^\d{1,7}$/.test(q.get(k) ?? "") ? +q.get(k) : NaN);
  if (!allowed(z, x, y)) return fail(404, 86400);
  try {
    const r = await fetch(`https://www.ign.es/wmts/ign-base?service=WMTS&request=GetTile&version=1.0.0&layer=IGNBaseTodo&style=default&format=image/jpeg&tilematrixset=GoogleMapsCompatible&tilematrix=${z}&tilerow=${y}&tilecol=${x}`, { signal: AbortSignal.timeout(8000), redirect: "error", headers: { "User-Agent": "Aucorsiva/1.0 (app personal de autobuses)" } });
    if (!r.ok || !/^image\/jpeg/.test(r.headers.get("content-type") ?? "")) throw new Error("HTTP " + r.status);
    const b = Buffer.from(await r.arrayBuffer()); if (b.length > MAX || b[0] !== 0xff || b[1] !== 0xd8) throw new Error("imagen no válida");
    res.statusCode = 200; res.setHeader("Content-Type", "image/jpeg"); res.setHeader("Cache-Control", "public, max-age=604800, s-maxage=2592000, stale-while-revalidate=2592000"); res.end(b);
  } catch (e) { console.error("tesela:", e?.message); fail(502, 10); }
}
