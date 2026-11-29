// Watch points: water depth over time at named places a project chooses (a house's walls, a door, a yard), recorded
// every simulated minute of a run and saved as watch_points.json beside its grids. The grids keep only peaks and
// times (max_depth, t_wet, t_above15); a buyer's playground needs the whole storm at the house, minute by minute.
// A project lists its points in watch_points.json in the project folder:
//   { "points": [{ "name": "rear wall", "lon": -75.15, "lat": 39.94, "radiusM": 1.5 }, ...] }
// or with "ring": [[lon, lat], ...] (a footprint) instead of lon/lat: every cell within radiusM outside that outline.
// Pure functions only; app/map.js reads the frames and writes the file.
import { toUTM } from './geo.js';

/** Cells of the run grid (c, coarsening F of the fine grid) for each point: within radiusM of the point, or within
 *  radiusM outside a ring (never inside it, where a building is). Points off the grid or off the mask get no cells. */
export function watchCells(fine, c, F, points) {
  const s = fine.dx * F;
  const xy = (lon, lat) => toUTM(lon, lat, fine.zone);
  const ij = (x, y) => [(x - fine.x0) / s - 0.5, (fine.y1 - y) / s - 0.5];
  return points.map((p) => {
    const R = Math.max(p.radiusM ?? 1, s / 2), cells = [];
    const ring = p.ring ? p.ring.map(([lo, la]) => xy(lo, la)) : null;
    const pts = ring ?? [xy(p.lon, p.lat)];
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
    const [i0, j1] = ij(Math.min(...xs) - R, Math.min(...ys) - R), [i1, j0] = ij(Math.max(...xs) + R, Math.max(...ys) + R);
    for (let j = Math.max(0, Math.floor(j0)); j <= Math.min(c.ny - 1, Math.ceil(j1)); j++)
      for (let i = Math.max(0, Math.floor(i0)); i <= Math.min(c.nx - 1, Math.ceil(i1)); i++) {
        const k = j * c.nx + i; if (c.mask && !c.mask[k]) continue;
        const x = fine.x0 + (i + 0.5) * s, y = fine.y1 - (j + 0.5) * s;
        const d = ring ? (inside(ring, x, y) ? Infinity : distToRing(ring, x, y)) : Math.hypot(x - pts[0][0], y - pts[0][1]);
        if (d <= R + 0.01) cells.push(k); // a centimetre of slack: lon/lat round trips land a hair off a cell centre
      }
    return cells;
  });
}

function inside(ring, x, y) {
  let v = false;
  for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
    const [xa, ya] = ring[a], [xb, yb] = ring[b];
    if ((ya > y) !== (yb > y) && x < ((xb - xa) * (y - ya)) / (yb - ya) + xa) v = !v;
  }
  return v;
}
function distToRing(ring, x, y) {
  let d = Infinity;
  for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
    const [xa, ya] = ring[b], [xb, yb] = ring[a], dx = xb - xa, dy = yb - ya, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((x - xa) * dx + (y - ya) * dy) / L)) : 0;
    d = Math.min(d, Math.hypot(x - xa - t * dx, y - ya - t * dy));
  }
  return d;
}

/** One reading: for each point, the deepest water on its cells and the highest water surface (m), from a solver frame
 *  `out` ([h, speed] per cell) and the bed z. Dry (h ≤ dryM) reads 0 depth and a null surface. */
export function watchRow(cellsByPoint, out, z, dryM = 0.001) {
  return cellsByPoint.map((cells) => {
    let h = 0, w = null;
    for (const k of cells) { const d = out[2 * k]; if (d > dryM) { if (d > h) h = d; const s = z[k] + d; if (w === null || s > w) w = s; } }
    return [Math.round(h * 1000) / 1000, w === null ? null : Math.round(w * 1000) / 1000];
  });
}

/** A recorder: call `at(t, out)` with every frame; it keeps one reading per `everyS` of simulated time (the first frame
 *  at or after each mark), plus the run's last moment with `at(t, out, true)`; `record()` gives the file. */
export function watcher(points, cellsByPoint, z, everyS = 60) {
  const t = [], depth = [], wse = []; let next = 0;
  return {
    at(ts, out, last = false) {
      if (ts < next - 1e-6 && !(last && ts > (t.at(-1) ?? -1))) return false;
      const row = watchRow(cellsByPoint, out, z);
      t.push(Math.round(ts)); depth.push(row.map(r => r[0])); wse.push(row.map(r => r[1]));
      next = (Math.floor(ts / everyS) + 1) * everyS; return true;
    },
    record() {
      return {
        note: 'per point, each reading: the deepest water on its cells (m) and the highest water surface (m, the DEM datum; null when dry). t: seconds from the start of the run.',
        everyS, points: points.map((p, m) => ({ name: p.name, ...(p.ring ? { ring: p.ring } : { lon: p.lon, lat: p.lat }), radiusM: p.radiusM ?? 1, cells: cellsByPoint[m].length })),
        t, depth, wse,
      };
    },
  };
}

/** Check a project's watch_points.json; → { points } or throws with a plain reason. */
export function parseWatchPoints(text) {
  const j = JSON.parse(text), pts = j?.points;
  if (!Array.isArray(pts) || !pts.length) throw new Error('watch_points.json: "points" must be a non-empty list');
  if (pts.length > 64) throw new Error('watch_points.json: at most 64 points');
  for (const p of pts) {
    if (typeof p.name !== 'string' || !p.name) throw new Error('watch_points.json: every point needs a name');
    const ok = p.ring ? Array.isArray(p.ring) && p.ring.length >= 3 && p.ring.every(q => Number.isFinite(q[0]) && Number.isFinite(q[1])) : Number.isFinite(p.lon) && Number.isFinite(p.lat);
    if (!ok) throw new Error(`watch_points.json: "${p.name}" needs lon and lat, or a ring of at least 3 [lon, lat]`);
    if (p.radiusM != null && !(p.radiusM > 0 && p.radiusM <= 50)) throw new Error(`watch_points.json: "${p.name}" radiusM must be over 0 and at most 50`);
  }
  return { points: pts };
}
