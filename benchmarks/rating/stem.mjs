// The NHD main stem through a gauge as one polyline in flow order, with chainage s (m, 0 at the gauge's projection,
// + downstream). Fix for the stem-order bug found in NBI-1 (FloodSim PR 46, benchmarks/rating/nbi/RESULTS.md): the old
// chain() in check-sites.mjs walked the UM and DM point sets outward from the gauge, and when the gauge's own flowline is
// longer than the navigation distance (18 of 23 DEV sites) UM and DM return the SAME flowline, so along() always picked
// the upstream copy and every structure got s < 0. Same algorithm as nbi/nbi-check-fixed.mjs.
const R = 6371000, rad = Math.PI / 180;
export const xy = ([lon, lat], lat0) => [lon * rad * R * Math.cos(lat0 * rad), lat * rad * R];
const coords = f => f.geometry.type === 'MultiLineString' ? f.geometry.coordinates.flat() : f.geometry.coordinates;
const id = f => String(f.properties?.nhdplus_comid ?? f.properties?.comid ?? '');
const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7;

/** up, down: NLDI UM and DM flowline features; gauge [lon, lat]; comid of the gauge's flowline. → [{ p: [x, y], s }] */
export function chain(up, down, gauge, comid) {
  const lat0 = gauge[1], all = [...up, ...down];
  const startF = all.find(f => id(f) === String(comid)) ?? down[0] ?? up[0]; if (!startF) return [];
  let pts = [...coords(startF)]; const used = new Set([id(startF)]);
  for (let grow = true; grow;) {
    grow = false;
    for (const f of down) if (!used.has(id(f)) && same(coords(f)[0], pts.at(-1))) { pts.push(...coords(f).slice(1)); used.add(id(f)); grow = true; }
    for (const f of up) if (!used.has(id(f)) && same(coords(f).at(-1), pts[0])) { pts = [...coords(f).slice(0, -1), ...pts]; used.add(id(f)); grow = true; }
  }
  const P = pts.map(p => xy(p, lat0)); let s = 0;
  const line = P.map((p, i) => { if (i) s += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]); return { p, s }; });
  const s0 = along(line, xy(gauge, lat0)).s; for (const q of line) q.s -= s0;
  return line;
}

/** Chainage and offset of pt ([x, y] m) nearest the line. */
export function along(line, pt) {
  let best = { d: Infinity, s: NaN };
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], dx = b.p[0] - a.p[0], dy = b.p[1] - a.p[1], L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((pt[0] - a.p[0]) * dx + (pt[1] - a.p[1]) * dy) / L2));
    const d = Math.hypot(a.p[0] + t * dx - pt[0], a.p[1] + t * dy - pt[1]);
    if (d < best.d) best = { d, s: a.s + t * (b.s - a.s) };
  }
  return best;
}
