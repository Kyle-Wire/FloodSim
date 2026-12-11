// Estimated channel bathymetry under hydro-flattened lidar (opt-in). 3DEP lidar has no returns from water, so rivers
// and lakes are flattened at the water surface on the flight day; the channel below it is missing, and with it most of
// a river's low-flow conveyance. This estimates it from regional hydraulic geometry:
//
//   1. the flattened surface: grown from the mapped river lines over cells that are flat to the millimetre (natural
//      ground carries centimetres of lidar noise; flattened water carries none) and within `tol` of their neighbour
//   2. drainage area per river: USGS NLDI where it enters the model (given), else D8 flow accumulation on the DEM
//   3. bankfull width W and depth D from the regional curves of Bieger et al. (2015, JAWRA 51(3), Supplementary Table 1):
//      W = a·A^b, D = c·A^d (A in km², metres), nationwide or by physiographic division
//   4. depth below the flattened surface at the centre: the bankfull centre depth (1.5 × the curves' mean depth, for a
//      parabolic section) less the bank height above that surface (the flight-day water already filled that part), at
//      least `minDepth`; a parabolic section across the flattened width
// The carved channel starts full to the lidar surface (that water was there when the lidar was flown). An estimate:
// replace it with surveyed sections where they exist.
import { priorityFlood, flowDirections } from './watershed.js';
import { edt } from './design.js';
import { bed3Predict } from './bed3.js';

/** Bieger et al. (2015) bankfull curves: width [a, b], depth [c, d], A in km², W and D in m. */
export const CURVES = {
  USA: { label: 'Nationwide (CONUS)', w: [2.70, 0.352], d: [0.30, 0.213] },
  LUP: { label: 'Laurentian Upland', w: [4.15, 0.308], d: [0.31, 0.202] },
  APL: { label: 'Atlantic Plain (Coastal Plain)', w: [2.22, 0.363], d: [0.24, 0.323] },
  AHI: { label: 'Appalachian Highlands (Piedmont, Blue Ridge, Valley and Ridge…)', w: [3.12, 0.415], d: [0.26, 0.287] },
  IPL: { label: 'Interior Plains', w: [2.56, 0.351], d: [0.38, 0.191] },
  IHI: { label: 'Interior Highlands (Ozarks, Ouachita)', w: [23.23, 0.121], d: [0.27, 0.267] },
  RMS: { label: 'Rocky Mountain System', w: [1.24, 0.435], d: [0.23, 0.225] },
  IMP: { label: 'Intermontane Plateaus', w: [1.11, 0.415], d: [0.07, 0.329] },
  PMS: { label: 'Pacific Mountain System', w: [2.76, 0.399], d: [0.23, 0.294] },
};
// Cycle 1 F1 (benchmarks/cycles/c1, CANDIDATE.md S1): the nationwide curve scaled by FloodSim BED-1's median measured
// over curve ratios at 91 non-RT USGS gauges near Q2 (benchmarks/rating/bed/results.json: width × 1.896, depth × 2.033).
// A separate choice: the curves above are unchanged, so a run that does not pick it is bit-identical.
export const BED1_SCALE = { W: 1.896, D: 2.033 };
/**
 * Cycle 1 F1, amendment A1 (gridzip-lab Protocol 28 / FINDINGS-28): BED-1's 91 gauges say the measured channel over the
 * nationwide curve grows with flood flow per km² of basin (Leopold & Maddock: geometry follows discharge). Bankfull W and
 * D (m) for a drainage area (km²) and its Q2 (median annual peak, m³/s), the area clamped to 10-2,000 km² and Q2/A to
 * 0.03-1.5 m³/s/km² inside the laws (the fit's range, widened slightly). Without a Q2 use CURVES.BED1.
 */
export function bed1Bankfull(areaKm2, q2) {
  const A = Math.min(2000, Math.max(10, areaKm2)), r = Math.log(Math.min(1.5, Math.max(0.03, q2 / areaKm2)));
  const b = bankfull(areaKm2, CURVES.USA);
  return { W: b.W * Math.exp(0.100 + 0.185 * Math.log(A) + 0.417 * r), D: b.D * Math.exp(0.967 + 0.327 * r) };
}
CURVES.BED1 = { label: 'Nationwide, scaled by BED-1 (measured channels near Q2)', w: [CURVES.USA.w[0] * BED1_SCALE.W, CURVES.USA.w[1]], d: [CURVES.USA.d[0] * BED1_SCALE.D, CURVES.USA.d[1]] };
/**
 * BED-3 (benchmarks/rating/bed3, src/bed3.js): width and depth learned from USGS's measured channels at 5,747 gauges,
 * by drainage area, Q2, location, altitude and physiographic division. Not a power law: it sizes a channel only through
 * bed3Bankfull as carveChannels' bankfullAt hook (which needs the river's Q2 and location and `await loadBed3()`).
 * Picked with no hook, CURVES.BED3 carries the nationwide curve's numbers, so the carve is the nationwide one.
 * A separate choice: nothing else reads it, so a run that does not pick it is bit-identical.
 */
CURVES.BED3 = { label: 'Learned from measured channels (BED-3; needs Q2)', w: CURVES.USA.w, d: CURVES.USA.d, learned: true };
export { loadBed3 } from './bed3.js';
/**
 * BED-3 bankfull W and D (m) for a drainage area (km²) and Q2 (m³/s) at lat/lon (°), altitude alt (m, NaN if unknown)
 * and Fenneman division (code, or null to look it up from lat/lon). The flow is Q2 (bankfull). Also returns the p10-p90
 * band (band.D, and band.Dwide widened for an ungauged Q2) and the shape (max / mean depth). Call loadBed3() first.
 */
export function bed3Bankfull(areaKm2, q2, lat, lon, alt = NaN, division = null) {
  return bed3Predict({ areaKm2, q2, lat, lon, alt, division });
}
/**
 * Cycle 2 G1 (benchmarks/cycles/c2/FASTLOOP.md): the channel the lidar could not see is the water it was flown over,
 * not the bankfull section (c1 F1b carved bankfull W·D and set two Colorado rivers 0.8-1.0 m low). BED-3 width and mean
 * depth at the flight-day flow, taken as `ratio` × Q2 when the flight's flow is not known (leaf-off flights fly low to
 * moderate water). Same arguments as bed3Bankfull plus the ratio. Call loadBed3() first.
 */
export function bed3Flight(areaKm2, q2, lat, lon, alt = NaN, ratio = 0.1) {
  const p = bed3Predict({ areaKm2, q2, q: ratio * q2, lat, lon, alt });
  return { W: p.W, D: p.D, shape: p.shape };
}
/**
 * Cycle 2 G2 (FASTLOOP.md, lead H5): extra depth for the scour pool a road bridge leaves just below it, which the lidar
 * can't see under the water. Per station s (m along a stem, downstream positive) and bridges at sb (same chainage):
 * k · Dbf · 1 within half a bankfull width of the deck, then exp(−x / (2 W)) to 4 W downstream, 0 elsewhere. Untested
 * physics (B1 step 1 found the gap, not the cause): a switch for the fast loop, not a design rule.
 */
/**
 * Cycle 2 G6 (FASTLOOP P8): extra bed depth X (m) at the gauge reach, from a surveyed bed: full X within `reach` m of
 * the gauge's chainage s0 along the stem, tapering linearly to 0 at 2 × reach. s, s0 in metres.
 */
export function surveyDepth(s, s0, X, reach) {
  if (!(X > 0) || !(reach > 0)) return 0;
  const d = Math.abs(s - s0);
  return d <= reach ? X : d >= 2 * reach ? 0 : X * (2 - d / reach);
}
/**
 * Cycle 2 G36M: make a stem's bed non-rising downstream between chainages lo and hi (m). pts are [x, y] in cells in flow
 * order, cum their chainage (m), W their bankfull widths (m). Walks the line one cell at a time; at each point the lowest
 * ground on the cross-section within max(3 m, W/4) of the line is the bed; where it rises above the running minimum, that cell and its neighbours within
 * 1.5 cells are lowered to the minimum. Edits z in place. → { cells, vol } lowered.
 */
export function monoStem(z, nx, ny, dx, pts, cum, W, lo, hi) {
  let run = Infinity, cells = 0, vol = 0; const P = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)));
    for (let t = 0; t < n; t++) { const f = t / n, s = cum[i] + (cum[i + 1] - cum[i]) * f; if (s >= lo && s <= hi) P.push([ax + (bx - ax) * f, ay + (by - ay) * f, (W[i] || 0) + ((W[i + 1] || 0) - (W[i] || 0)) * f]); }
  }
  for (let p = 0; p < P.length; p++) {
    const [ci, cj, w] = P[p], q = P[Math.min(P.length - 1, p + 1)], o = P[Math.max(0, p - 1)];
    let tx = q[0] - o[0], ty = q[1] - o[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    // the cross-section through this point (normal to the line), so a narrow sill is not seen past along the stem
    const r = Math.max(3, w / 4) / dx, ks = [];
    for (let u = -r; u <= r + 1e-9; u += 0.5) { const i = Math.round(ci - ty * u), j = Math.round(cj + tx * u); if (i >= 0 && j >= 0 && i < nx && j < ny && !ks.includes(j * nx + i)) ks.push(j * nx + i); }
    if (!ks.length) continue;
    let zl = Infinity, kl = -1; for (const k of ks) if (z[k] < zl) { zl = z[k]; kl = k; }
    if (zl <= run) { run = zl; continue; }
    for (const k of ks) if (Math.hypot((k % nx) - (kl % nx), ((k / nx) | 0) - ((kl / nx) | 0)) <= 1.5 && z[k] > run) { vol += (z[k] - run) * dx * dx; z[k] = run; cells++; }
  }
  return { cells, vol };
}
export function scourDepth(s, sb, Wbf, Dbf, k) {
  let best = 0;
  for (const b of sb) {
    const x = s - b; let f = 0;
    if (x >= -Wbf / 2 && x <= Wbf / 2) f = 1; else if (x > Wbf / 2 && x <= 4 * Wbf) f = Math.exp(-(x - Wbf / 2) / (2 * Wbf));
    best = Math.max(best, k * Dbf * f);
  }
  return best;
}
/**
 * Cycle 2 G2: where lines (e.g. bridge decks, [[x, y], …] in cells) cross a polyline (the stem, cells, in flow order).
 * → chainages along the stem in metres (cell size dx), sorted.
 */
export function stemCrossings(stem, lines, dx, tol = 0) { // tol (m): each deck's end segments are extended by tol, for a stem a few metres off the mapped deck end (MN 05063398, P3)
  const cum = [0]; for (let i = 1; i < stem.length; i++) cum.push(cum[i - 1] + Math.hypot(stem[i][0] - stem[i - 1][0], stem[i][1] - stem[i - 1][1]) * dx);
  const out = [];
  for (const L0 of lines) {
    const L = L0.map(p => [...p]), ext = (i, j) => { const dxy = [L[i][0] - L[j][0], L[i][1] - L[j][1]], d = Math.hypot(...dxy); if (d > 0 && tol > 0) { L[i][0] += dxy[0] / d * tol / dx; L[i][1] += dxy[1] / d * tol / dx; } };
    if (L.length > 1) { ext(0, 1); ext(L.length - 1, L.length - 2); }
    for (let a = 0; a + 1 < L.length; a++) {
    const [p0, p1] = [L[a], L[a + 1]];
    for (let i = 0; i + 1 < stem.length; i++) {
      const [q0, q1] = [stem[i], stem[i + 1]], rx = p1[0] - p0[0], ry = p1[1] - p0[1], sx = q1[0] - q0[0], sy = q1[1] - q0[1], den = rx * sy - ry * sx;
      if (!den) continue;
      const t = ((q0[0] - p0[0]) * sy - (q0[1] - p0[1]) * sx) / den, u = ((q0[0] - p0[0]) * ry - (q0[1] - p0[1]) * rx) / den;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) out.push(cum[i] + u * (cum[i + 1] - cum[i]));
    }
  }
  }
  return out.sort((x, y) => x - y);
}
/** Bankfull width and depth (m) for a drainage area (km²). */
export function bankfull(areaKm2, curve = CURVES.USA) {
  return { W: curve.w[0] * areaKm2 ** curve.w[1], D: curve.d[0] * areaKm2 ** curve.d[1] };
}

const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
/** How many of the 8 neighbours match z[k] within `flat` (a flattened surface: most of them; noisy ground: few). */
function flatNeighbours(z, nx, ny, k, flat) {
  const i = k % nx, j = (k / nx) | 0; let n = 0;
  for (const [di, dj] of N8) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < nx && b < ny && Math.abs(z[b * nx + a] - z[k]) <= flat) n++; }
  return n;
}
/**
 * The hydro-flattened water surface: grown from seed cells (mapped river lines) over 4-neighbours that are flat (at
 * least 4 of their 8 neighbours within `flat`, so edge cells beside a bank still count) and within `tol` of the cell
 * they are reached from. Seeds on rough ground (a stream too small to be flattened) stay as they are. → Uint8Array mask
 */
export function flatWater(z, nx, ny, seeds, { tol = 0.02, flat = 0.003, maxCells = Infinity } = {}) {
  const m = new Uint8Array(nx * ny), q = [];
  for (const k of seeds) if (k >= 0 && !m[k]) { m[k] = 1; q.push(k); }
  let n = q.length;
  for (let h = 0; h < q.length && n < maxCells; h++) {
    const k = q[h], i = k % nx, j = (k / nx) | 0;
    for (const [di, dj] of N8.slice(0, 4)) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue;
      const p = b * nx + a; if (m[p] || Math.abs(z[p] - z[k]) > tol || flatNeighbours(z, nx, ny, p, flat) < 4) continue;
      m[p] = 1; q.push(p); n++;
    }
  }
  return m;
}
/** D8 flow accumulation (cells draining through each cell, itself included) on the depression-filled DEM. */
export function accumulation(z, nx, ny, { inject = [] } = {}) {
  const zf = priorityFlood(Float64Array.from(z), nx, ny), dir = flowDirections(zf, nx, ny), N = nx * ny;
  const D8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]; // the order flowDirections indexes
  const order = Uint32Array.from({ length: N }, (_, k) => k).sort((a, b) => zf[b] - zf[a]), acc = new Float64Array(N).fill(1);
  for (const { k, cells } of inject) if (k >= 0 && k < N) acc[k] += cells; // cycle 1 F1b (A6b): off-model area entering at k
  for (const k of order) { const d = dir[k]; if (d < 0) continue; const i = k % nx + D8[d][0], j = ((k / nx) | 0) + D8[d][1]; acc[j * nx + i] += acc[k]; }
  return acc;
}
/** Connected components of a mask (8-neighbours). → { id: Int32Array (−1 outside), count } */
function labels(mask, nx, ny) {
  const id = new Int32Array(nx * ny).fill(-1); let n = 0;
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || id[s] >= 0) continue;
    const st = [s]; id[s] = n;
    while (st.length) { const k = st.pop(), i = k % nx, j = (k / nx) | 0; for (const [di, dj] of N8) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= ny) continue; const p = b * nx + a; if (mask[p] && id[p] < 0) { id[p] = n; st.push(p); } } }
    n++;
  }
  return { id, count: n };
}
/** Separable square max filter of radius r (cells). */
function maxFilter(v, nx, ny, r) {
  const tmp = new Float32Array(nx * ny), out = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let m = 0; for (let a = Math.max(0, i - r); a <= Math.min(nx - 1, i + r); a++) m = Math.max(m, v[j * nx + a]); tmp[j * nx + i] = m; }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { let m = 0; for (let b = Math.max(0, j - r); b <= Math.min(ny - 1, j + r); b++) m = Math.max(m, tmp[b * nx + i]); out[j * nx + i] = m; }
  return out;
}

/**
 * Carve the estimated channel. z: the 1 m DEM (not changed); water: the flattened surface (flatWater); areaAt(k) →
 * extra drainage area (km²) entering at water cell k from off the model (NLDI at a river entry), or 0. curve: CURVES
 * entry. → { dz: Float32Array (depth carved below the surface, ≥ 0), comps: [{ cells, areaKm2, W, D, bank, dc, volume }], volume }
 */
export function carveChannels(z, nx, ny, dx, water, { areaAt = () => 0, entries = [], reach = 40, curve = CURVES.USA, minDepth = 0.3, minCells = 20, acc = null, bankfullAt = null } = {}) {
  const N = nx * ny, dz = new Float32Array(N), { id, count } = labels(water, nx, ny);
  acc ??= accumulation(z, nx, ny);
  const cellKm2 = dx * dx / 1e6, comps = Array.from({ length: count }, () => ({ cells: [], areaKm2: 0, ext: 0 }));
  for (let k = 0; k < N; k++) if (id[k] >= 0) { const c = comps[id[k]]; c.cells.push(k); c.areaKm2 = Math.max(c.areaKm2, acc[k] * cellKm2); c.ext = Math.max(c.ext, areaAt(k) || 0); }
  // rivers entering from off the model ([{ x, y } in cells, areaKm2 }]): their area goes to the nearest flattened water
  for (const e of entries) {
    let best = -1, bd = Infinity; const r = Math.ceil(reach / dx), i0 = Math.round(e.x), j0 = Math.round(e.y);
    for (let j = Math.max(0, j0 - r); j <= Math.min(ny - 1, j0 + r); j++) for (let i = Math.max(0, i0 - r); i <= Math.min(nx - 1, i0 + r); i++) { const k = j * nx + i; if (id[k] < 0) continue; const d = Math.hypot(i - e.x, j - e.y); if (d < bd) { bd = d; best = k; } }
    if (best >= 0) comps[id[best]].ext = Math.max(comps[id[best]].ext, e.areaKm2);
  }
  const d2 = edt(Uint8Array.from(water, v => (v ? 0 : 1)), nx, ny).d2, e = Float32Array.from(d2, v => (Number.isFinite(v) ? Math.sqrt(v) : 0)); // cells to the water's edge
  let total = 0;
  for (const c of comps) {
    if (c.cells.length < minCells) { c.skipped = true; continue; }
    c.areaKm2 += c.ext; const { W, D } = (bankfullAt && bankfullAt(c)) || bankfull(c.areaKm2, curve); Object.assign(c, { W, D }); // bankfullAt: cycle 1 F1 hook (e.g. bed1Bankfull with a known Q2); null → the curve
    // bank height above the flattened surface: from each edge cell, the highest ground within half the bankfull width
    // walking straight away from the water (the bank top); the median over the edge
    const rises = [], R = Math.max(3, Math.min(15, Math.round(W / 2 / dx)));
    for (const k of c.cells) {
      const i = k % nx, j = (k / nx) | 0;
      for (const [di, dj] of N8.slice(0, 4)) {
        const a1 = i + di, b1 = j + dj; if (a1 < 0 || b1 < 0 || a1 >= nx || b1 >= ny || water[b1 * nx + a1]) continue;
        let top = -Infinity; for (let s = 1; s <= R; s++) { const a = i + s * di, b = j + s * dj; if (a < 0 || b < 0 || a >= nx || b >= ny || water[b * nx + a]) break; top = Math.max(top, z[b * nx + a]); }
        if (Number.isFinite(top)) rises.push(top - z[k]);
      }
    }
    rises.sort((p, q) => p - q); c.bank = rises.length ? Math.max(0, rises[rises.length >> 1]) : 0;
    // the curves give the mean bankfull depth; a parabolic section is 1.5 × as deep at its centre
    c.Dmax = 1.5 * D; c.dc = Math.min(c.Dmax, Math.max(minDepth, c.Dmax - c.bank));
    c.volume = 0;
  }
  // parabolic section: depth = dc · (1 − (1 − e/h)²), h the half-width (largest distance to the edge nearby)
  const rMax = Math.max(2, Math.ceil(Math.max(...comps.filter(c => !c.skipped).map(c => c.W ?? 0), 4) / dx));
  const h = maxFilter(e, nx, ny, Math.min(60, rMax));
  for (let k = 0; k < N; k++) {
    if (id[k] < 0) continue; const c = comps[id[k]]; if (c.skipped) continue;
    const t = Math.min(1, e[k] / Math.max(1, h[k])), d = c.dc * (1 - (1 - t) ** 2);
    dz[k] = d; c.volume += d * dx * dx; total += d * dx * dx;
  }
  return { dz, comps: comps.filter(c => !c.skipped).map(({ cells, ...rest }) => ({ ...rest, cells: cells.length })), volume: total };
}

/**
 * Cycle 1 F1b (CANDIDATE.md A6): the channel below unflattened lidar, section by section along mapped river lines.
 * flatWater only finds hydro-flattened water; on a creek the lidar is not flattened and that mask stays a 1-2 cell
 * trench along the mapped line. Here, every `step` m along each line: the thalweg is the lowest lidar point within one
 * bankfull width W of the line; the bankfull level is where the lidar section's top width around the thalweg equals W;
 * the lidar area below it is A_l; the missing area W·D − A_l (≥ 0) is carved as a parabola of width W centred on the
 * middle of that bankfull span (A6a), centre depth 1.5·missing/W, at most 1.5 D. Ground is only lowered.
 * lines: [{ pts: [[x, y], …] in cells, W, D }] → { dz: Float32Array, mask: Uint8Array, lines: [{ W, D, sections, meanDc }] }
 */
/**
 * Cycle 1 F1b (A6b): drainage area per station along a mapped line. pts in cells; acc: D8 accumulation (cells) with
 * off-model entries injected. The line is resampled every `step` m (inside the grid only); a station's area is the
 * largest accumulation within r m of it, then a running median over ±win m so a junction does not size a side line.
 * → { pts: [[x, y], …], area: [km², …] }
 */
export function stationAreas(acc, nx, ny, dx, pts, { step = 5, r = 6, win = 20 } = {}) {
  const dense = [];
  for (let s = 0; s + 1 < pts.length; s++) {
    const [ax, ay] = pts[s], [bx, by] = pts[s + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * dx / step));
    for (let t = 0; t < n; t++) dense.push([ax + (bx - ax) * t / n, ay + (by - ay) * t / n]);
  }
  if (pts.length) dense.push(pts[pts.length - 1]);
  const keep = dense.filter(([x, y]) => x >= 0 && y >= 0 && x <= nx - 1 && y <= ny - 1), rc = Math.ceil(r / dx), cellKm2 = dx * dx / 1e6;
  const raw = keep.map(([x, y]) => {
    let a = 0; const i0 = Math.round(x), j0 = Math.round(y);
    for (let j = Math.max(0, j0 - rc); j <= Math.min(ny - 1, j0 + rc); j++) for (let i = Math.max(0, i0 - rc); i <= Math.min(nx - 1, i0 + rc); i++)
      if ((i - x) ** 2 + (j - y) ** 2 <= rc * rc) a = Math.max(a, acc[j * nx + i]);
    return a * cellKm2;
  });
  const h = Math.round(win / step), area = raw.map((_, k) => { const w = raw.slice(Math.max(0, k - h), k + h + 1).sort((p, q) => p - q); return w[w.length >> 1]; });
  return { pts: keep, area };
}
/**
 * Cycle 1 F1b (A6c): the parts of a resampled line ({ pts, area } from stationAreas) farther than d cells from a
 * reference polyline (the NHD main stem, in cells); → [{ pts, area }] runs of at least two points.
 */
export function partsAwayFrom(sa, ref, d) {
  const near = ([x, y]) => { for (let s = 0; s + 1 < ref.length; s++) { const [ax, ay] = ref[s], [bx, by] = ref[s + 1], vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / l2)) : 0; if (Math.hypot(x - ax - t * vx, y - ay - t * vy) <= d) return true; } return false; };
  const out = []; let cur = null;
  sa.pts.forEach((p, k) => { if (near(p)) { cur = null; return; } if (!cur) out.push(cur = { pts: [], area: [] }); cur.pts.push(p); cur.area.push(sa.area[k]); });
  return out.filter(r => r.pts.length > 1);
}
/**
 * Lines may carry per-point sizes (Wp, Dp aligned to pts, cycle 1 A6b) in place of W, D; stations where W < minW are
 * skipped and the carve is not bridged across them.
 */
export function sectionCarve(z, nx, ny, dx, lines, { step = 5, minW = 0, flatTol = 0 } = {}) { // flatTol > 0 (c2 G5): carve only hydro-flattened stations
  const N = nx * ny, dz = new Float32Array(N), mask = new Uint8Array(N);
  const at = (x, y) => { const i = Math.round(x), j = Math.round(y); return i >= 0 && j >= 0 && i < nx && j < ny ? z[j * nx + i] : NaN; };
  const out = [];
  for (const ln of lines) {
    const pts = ln.pts, per = Array.isArray(ln.Wp); if (pts.length < 2 || (!per && !(ln.W > 0 && ln.D > 0))) continue;
    // stations every `step` m along the line, with unit tangents (and, per point, the size interpolated along)
    const st = []; let carry = 0;
    for (let s = 0; s + 1 < pts.length; s++) {
      const [ax, ay] = pts[s], [bx, by] = pts[s + 1], L = Math.hypot(bx - ax, by - ay) * dx; if (!(L > 0)) continue;
      const tx = (bx - ax) * dx / L, ty = (by - ay) * dx / L;
      for (let d = carry; d <= L; d += step) {
        const f = d / L, W = per ? ln.Wp[s] + (ln.Wp[s + 1] - ln.Wp[s]) * f : ln.W, D = per ? ln.Dp[s] + (ln.Dp[s + 1] - ln.Dp[s]) * f : ln.D;
        const X = ln.Xp ? ln.Xp[s] + (ln.Xp[s + 1] - ln.Xp[s]) * f : 0; // c2 G2: extra depth (scour) at this station
        st.push({ x: ax + (bx - ax) * f, y: ay + (by - ay) * f, tx, ty, W, D, X, n: st.length });
      }
      carry = (carry - L) % step; if (carry < 0) carry += step;
    }
    const du = 0.5, secs = [];
    for (const p of st) {
      const { W, D } = p; if (!(W > 0 && D > 0) || W < minW) continue;
      const nxv = -p.ty, nyv = p.tx, prof = (cx, cy, r) => { const u = [], v = []; for (let q = -r; q <= r + 1e-9; q += du) { const x = cx + nxv * q / dx, y = cy + nyv * q / dx; u.push(q); v.push(at(x, y)); } return { u, v }; };
      // thalweg: lowest lidar within W of the line
      const a = prof(p.x, p.y, W); let kmin = -1;
      for (let k = 0; k < a.v.length; k++) if (Number.isFinite(a.v[k]) && (kmin < 0 || a.v[k] < a.v[kmin])) kmin = k;
      if (kmin < 0) continue;
      const cx = p.x + nxv * a.u[kmin] / dx, cy = p.y + nyv * a.u[kmin] / dx, zt = a.v[kmin];
      const b = prof(cx, cy, W), c0 = Math.round(W / du);
      // top width at level L: the contiguous run around the centre where lidar is below L
      const span = (L) => { let l = c0, r = c0; while (l > 0 && Number.isFinite(b.v[l - 1]) && b.v[l - 1] < L) l--; while (r < b.v.length - 1 && Number.isFinite(b.v[r + 1]) && b.v[r + 1] < L) r++; return [l, r]; };
      let lo = zt, hi = zt + 10;
      for (let it = 0; it < 40; it++) { const mid = (lo + hi) / 2, [l, r] = span(mid); if ((r - l + 1) * du >= W) hi = mid; else lo = mid; }
      const Lbf = hi, [l, r] = span(Lbf); let Al = 0; for (let k = l; k <= r; k++) Al += Math.max(0, Lbf - b.v[k]) * du;
      // c2 G5: a station is hydro-flattened when most of the central half of the bankfull span sits within flatTol of the
      // lowest lidar (a flat water surface, bed unseen); where the lidar shows relief across the channel, its bed is seen
      let flat = true;
      if (flatTol > 0) { const q0 = Math.round(l + (r - l) / 4), q1 = Math.round(r - (r - l) / 4); let nf = 0, nt = 0;
        for (let k = q0; k <= q1; k++) if (Number.isFinite(b.v[k])) { nt++; if (b.v[k] - zt <= flatTol) nf++; }
        flat = nt > 0 && nf / nt >= 0.6; }
      const miss = Math.max(0, W * D - Al), dc = (flat ? Math.min(1.5 * D, 1.5 * miss / W) : 0) + (p.X || 0);
      // centre the carve on the middle of the bankfull span: on an unflattened water surface the lowest point is noise
      const um = (b.u[l] + b.u[r]) / 2, mx = cx + nxv * um / dx, my = cy + nyv * um / dx;
      secs.push({ x: mx, y: my, dc, Al, Lbf, W, n: p.n, flat });
    }
    // smooth the thalweg centres (3-point) so the carved channel does not zigzag cell to cell
    const cs = secs.map((s, k) => { const p = secs[Math.max(0, k - 1)], q = secs[Math.min(secs.length - 1, k + 1)]; return { x: (p.x + s.x + q.x) / 3, y: (p.y + s.y + q.y) / 3, dc: s.dc, W: s.W, n: s.n }; });
    for (let k = 0; k + 1 < cs.length; k++) {
      const A = cs[k], B = cs[k + 1]; if (B.n !== A.n + 1) continue; // a skipped station: no bridge
      const half = Math.max(A.W, B.W) / 2, hc = half / dx, vx = B.x - A.x, vy = B.y - A.y, l2 = vx * vx + vy * vy;
      const i0 = Math.max(0, Math.floor(Math.min(A.x, B.x) - hc - 1)), i1 = Math.min(nx - 1, Math.ceil(Math.max(A.x, B.x) + hc + 1));
      const j0 = Math.max(0, Math.floor(Math.min(A.y, B.y) - hc - 1)), j1 = Math.min(ny - 1, Math.ceil(Math.max(A.y, B.y) + hc + 1));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const t = l2 > 0 ? Math.max(0, Math.min(1, ((i - A.x) * vx + (j - A.y) * vy) / l2)) : 0, e = Math.hypot(i - (A.x + t * vx), j - (A.y + t * vy)) * dx;
        if (e >= half) continue; const dcv = A.dc + t * (B.dc - A.dc), d = dcv * (1 - (e / half) ** 2), kk = j * nx + i;
        if (d > dz[kk]) dz[kk] = d; mask[kk] = 1;
      }
    }
    out.push({ W: per ? Math.max(0, ...secs.map(q => q.W)) : ln.W, D: per ? null : ln.D, sections: secs.length, flat: secs.filter(q => q.flat).length, meanDc: secs.length ? secs.reduce((s, q) => s + q.dc, 0) / secs.length : 0 });
  }
  return { dz, mask, lines: out };
}
