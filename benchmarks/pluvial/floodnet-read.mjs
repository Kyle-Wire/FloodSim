// FloodNet-defined model reading (EXP-2026-212, proposal; not the official read until the coordinator accepts it).
// Provenance: written fresh for FloodSim's ponding thread, 16 Dec 2026, from the FloodNet column descriptions on NYC Open Data
// (kb2e-tjy3 `lowest_point_height_delta_inches` = H, height of the surface under the sensor above the lowest point in the
// immediate local area; aq7i-eu5q: a flood event is a run of readings > 10 mm).
// The read: local low z_low = lowest open (non-building) ground cell within R of the listed point; sensor surface
// z_s = z_low + H; model water level eta = highest water surface in the wet patch (depth > thr, 4-connected) holding the low;
// reading = max(0, eta - z_s). A dry low gives 0. Pure function, no I/O.

/**
 * @param g { z: Float32Array|number[] ground (m), depth: same (m), bld?: Uint8Array (1 = building), nx, ny, dx (m) }
 * @param at [i, j] listed point in cell coordinates (may sit in a building)
 * @param H  height of the sensor surface above the local low (m)
 * @param o  { R = 15 (m), thr = 0.01 (m, FloodNet's 10 mm) }
 * @returns { zLow, zs, eta, reading, low: [i, j], patch } (m; patch = wet cells joined to the low)
 */
export function floodnetRead(g, at, H, { R = 15, thr = 0.01 } = {}) {
  const { z, depth, bld, nx, ny, dx } = g;
  if (!(H >= 0)) throw new Error('floodnetRead: H must be a height >= 0 in metres');
  const r = Math.ceil(R / dx), [ci, cj] = at.map(Math.round);
  let low = -1, zLow = Infinity;
  for (let j = Math.max(0, cj - r); j <= Math.min(ny - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(nx - 1, ci + r); i++) {
    if (Math.hypot(i - ci, j - cj) * dx > R) continue; const k = j * nx + i;
    if (bld?.[k] || !Number.isFinite(z[k])) continue;
    if (z[k] < zLow) { zLow = z[k]; low = k; }
  }
  if (low < 0) return { zLow: null, zs: null, eta: null, reading: null, low: null, patch: 0 };
  const zs = zLow + H;
  if (!(depth[low] > thr)) return { zLow, zs, eta: null, reading: 0, low: [low % nx, (low / nx) | 0], patch: 0 };
  const seen = new Uint8Array(nx * ny), st = [low]; seen[low] = 1; let eta = -Infinity, n = 0;
  while (st.length) {
    const k = st.pop(), i = k % nx, j = (k / nx) | 0; n++; eta = Math.max(eta, z[k] + depth[k]);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue; const q = b * nx + a;
      if (seen[q] || bld?.[q] || !(depth[q] > thr)) continue; seen[q] = 1; st.push(q);
    }
  }
  return { zLow, zs, eta, reading: Math.max(0, eta - zs), low: [low % nx, (low / nx) | 0], patch: n };
}

/** Today's official read for comparison: max depth on the listed cell itself (m). */
export const listedCellRead = (g, at) => { const [i, j] = at.map(Math.round); return g.depth[j * g.nx + i] ?? null; };
