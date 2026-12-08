// BED-3: channel width, mean depth and shape (max / mean depth) learned from USGS's measured channels (HYDRoSWOT, CC0;
// 5,747 gauges; benchmarks/rating/bed3). Gradient-boosted trees with p10 / p50 / p90 outputs, exported by
// benchmarks/rating/bed3/export.py to src/bed3-model.js (~3 MB, loaded on first use so a page that never picks BED3
// never fetches it). No dependencies. Features (phase 1): ln drainage area, ln Q2, ln(Q2 / area), ln(Q / Q2), latitude,
// longitude, altitude (m), Fenneman physiographic division. No channel material: this is the ungauged version.
// Grouped 5-fold CV by state: depth R²(ln) 0.71, median |ln(pred/meas)| 0.22 (Bieger nationwide 0.55, BED-1 law 0.32).
// The p10-p90 band is widened by model.bandK (1.30) about p50 in ln depth so that it holds ~80 % of measured depths
// when Q2 itself carries regression-like error.

let MODEL = null;
/** Load the model (once). Node and browsers both take the dynamic import. */
export async function loadBed3() {
  if (!MODEL) MODEL = (await import('./bed3-model.js')).BED3_MODEL;
  return MODEL;
}
/** The loaded model, or null before loadBed3() resolves. */
export const bed3Model = () => MODEL;
/** Use a model object directly (tests). */
export function setBed3Model(m) { MODEL = m; }

/** One exported regressor at a feature vector x (features in model order; NaN = missing). */
export function evalTrees(E, x) {
  const v = E.p.map(c => x[c]);
  for (const k in E.c) { const cs = E.c[k], q = cs.indexOf(v[k]); v[k] = Number.isNaN(v[k]) || q < 0 ? NaN : q; }
  let out = E.b;
  for (const t of E.t) {
    let n = t[0];
    while (typeof n !== 'number') {
      const [f, thr, l, r, ml] = n, a = v[f];
      let left;
      if (Number.isNaN(a)) left = ml === 1;
      else if (Array.isArray(thr)) left = ((thr[a >> 5] >>> (a & 31)) & 1) === 1;
      else left = a <= thr;
      n = t[left ? l : r];
    }
    out += n;
  }
  return out;
}

/** Fenneman division code ('AHI', 'IPL', …, 'NA' outside CONUS) at a point, from the model's 0.1° run-length grid. */
export function divisionAt(lat, lon, m = MODEL) {
  const g = m.grid, j = Math.floor((lat - g.lat0) / g.step), i = Math.floor((lon - g.lon0) / g.step);
  if (!(j >= 0 && j < g.ny && i >= 0 && i < g.nx)) return 'NA';
  const row = g.rows[j]; let col = 0;
  for (let p = 0; p < row.length;) {
    const code = row.charCodeAt(p) - 65; let q = p + 1; while (q < row.length && row[q] >= '0' && row[q] <= '9') q++;
    col += q > p + 1 ? +row.slice(p + 1, q) : 1;
    if (i < col) return g.codes[code];
    p = q;
  }
  return 'NA';
}

/** Feature vector in model order. alt in metres (NaN if unknown); division a code or null (looked up from lat/lon). */
export function bed3Features({ areaKm2, q2, q = q2, lat, lon, alt = NaN, division = null }, m = MODEL) {
  const div = division ?? divisionAt(lat, lon, m), d = m.divisions.indexOf(div);
  return [Math.log(areaKm2), Math.log(q2), Math.log(q2 / areaKm2), Math.log(q / q2), lat, lon, Number.isFinite(alt) ? alt : NaN, d < 0 ? m.divisions.indexOf('NA') : d];
}

/**
 * Width, mean depth and shape at flow q (default q2 = bankfull) for a river with drainage area areaKm2 (km²), median
 * annual peak q2 (m³/s), location lat/lon (°), altitude alt (m) and Fenneman division (or null to look it up).
 * → { W, D, shape, Dmax, band: { W: [p10, p90], D: [p10, p90], Dwide: [lo, hi] (widened by bandK), shape: [p10, p90] } }
 */
export function bed3Predict(args, m = MODEL) {
  if (!m) throw new Error('BED-3 model not loaded: await loadBed3() first');
  const x = bed3Features(args, m), e = (k) => evalTrees(m.models[k], x);
  const [d1, d5, d9, w1, w5, w9, s1, s5, s9] = ['lnD0.1', 'lnD0.5', 'lnD0.9', 'lnW0.1', 'lnW0.5', 'lnW0.9', 'shape0.1', 'shape0.5', 'shape0.9'].map(e);
  const K = m.bandK ?? 1, D = Math.exp(d5), shape = Math.min(3, Math.max(1, s5));
  return { W: Math.exp(w5), D, shape, Dmax: shape * D,
    band: { W: [Math.exp(w1), Math.exp(w9)], D: [Math.exp(d1), Math.exp(d9)], Dwide: [Math.exp(d5 - K * (d5 - d1)), Math.exp(d5 + K * (d9 - d5))], shape: [s1, s9] } };
}
