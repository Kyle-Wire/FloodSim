// Channel roughness that rises with slope (cycle 1 F2; benchmarks/cycles/c1/CANDIDATE.md S2). Opt-in: nothing here runs
// unless a build asks for channelN 'jarrett'.
//
// Every water cell takes n 0.035 from the land-cover table (src/terrain.js MANNING[11]) whatever the stream. Steep
// streams carry far more resistance: Jarrett (1984, J. Hydraul. Eng. 110(11); USGS WRI 84-4247), from 75 Colorado
// measurements with S 0.002-0.09 and R 0.5-7 ft, n = 0.39 S^0.38 R^-0.16 with R in feet. The rule used here:
// n_channel = max(0.030, Jarrett(S, R)) where S > 0.002 (Jarrett's lower bound), else the table's 0.035.
// Floodplain n is never changed.

/** Jarrett's n for slope S (m/m) and hydraulic radius R (m). */
export function jarrettN(S, R) {
  return 0.39 * Math.pow(Math.max(S, 1e-6), 0.38) * Math.pow(Math.max(R, 0.05) / 0.3048, -0.16);
}

/** The channel n the rule gives at slope S and hydraulic radius R. */
export const channelN = (S, R, base = 0.035) => (S > 0.002 ? Math.max(0.030, jarrettN(S, R)) : base);

// 16 moves (4 straight, 4 diagonal, 8 knight's) so path lengths through a raster river are within ~1.5 % of the
// true length at any heading (4-connected steps overstate a 45° reach by 41 %: S2 run 1)
const MOVES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]];
/**
 * The water-surface slope of one connected river (cells of a flattened-water mask), from the lidar surface: shortest
 * path length through the river's own cells from its lowest cell (Dijkstra over 16 moves), then the least-squares
 * slope of surface height against that distance. A lake gives about 0. → slope (m/m, ≥ 0)
 */
export function componentSlope(z, nx, ny, dx, cells) {
  if (cells.length < 3) return 0;
  const inC = new Map(cells.map((k, q) => [k, q])); let lo = cells[0];
  for (const k of cells) if (z[k] < z[lo]) lo = k;
  const dist = new Float64Array(cells.length).fill(Infinity), heap = [[0, lo]]; dist[inC.get(lo)] = 0;
  const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) {
    const [d0, k] = pop(); if (d0 > dist[inC.get(k)]) continue;
    const i = k % nx, j = (k / nx) | 0;
    for (const [di, dj] of MOVES) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
      const p = b * nx + a, m = inC.get(p); if (m === undefined) continue;
      const nd = d0 + dx * Math.hypot(di, dj); if (nd < dist[m]) { dist[m] = nd; push([nd, p]); }
    }
  }
  let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
  cells.forEach((k, m) => { if (!Number.isFinite(dist[m])) return; const x = dist[m], y = z[k]; n++; sx += x; sy += y; sxx += x * x; sxy += x * y; });
  const den = n * sxx - sx * sx; if (n < 3 || den <= 0) return 0;
  return Math.max(0, (n * sxy - sx * sy) / den);
}

/**
 * Per-cell Manning n with the slope rule on river cells: manning (Float32/64Array, changed in place copy returned),
 * comps: [{ cells: [k…], R }] (R: hydraulic radius to use, m, e.g. the bankfull depth), z the lidar surface.
 * → { n: new array, comps: [{ slope, n }] }
 */
export function channelRoughness(manning, z, nx, ny, dx, comps) {
  const n = Float64Array.from(manning), out = [];
  for (const c of comps) {
    const S = componentSlope(z, nx, ny, dx, c.cells), nc = channelN(S, c.R, 0.035);
    if (S > 0.002) for (const k of c.cells) n[k] = nc;
    out.push({ slope: S, n: S > 0.002 ? nc : null });
  }
  return { n, comps: out };
}

/** Connected components (8-neighbours) of a mask, largest first. → [[k…], …] */
export function waterComponents(mask, nx, ny, minCells = 20) {
  const id = new Int32Array(nx * ny).fill(-1), out = [];
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || id[s] >= 0) continue;
    const st = [s], cells = []; id[s] = out.length;
    while (st.length) { const k = st.pop(), i = k % nx, j = (k / nx) | 0; cells.push(k);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if ((di || dj) && a >= 0 && b >= 0 && a < nx && b < ny) { const p = b * nx + a; if (mask[p] && id[p] < 0) { id[p] = out.length; st.push(p); } } } }
    out.push(cells);
  }
  return out.filter(c => c.length >= minCells).sort((a, b) => b.length - a.length);
}
