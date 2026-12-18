// Steady-flow test mode (benchmarks/rating, RT-1): a river reach run at a stepped constant discharge with no rain and
// no infiltration, the water surface recorded at a gauge, so the model's level against flow can be checked against
// USGS field measurements. Opt-in only: the project's hidden `steadyTest` input holds the setup as JSON, e.g.
//   { "steps": [[2.1, 90], [5.3, 90], …],   flow m³/s and how long it is held, minutes
//     "ramp": 10,                            minutes of linear change between steps (default 10)
//     "fill": { "q": 32.5, "hours": 5 },     a warm-up at this flow before the steps (app/map.js warmUp), so the
//                                            reach and its floodplain hollows start full (RT-1 Revision 2)
//     "inflow": [lon, lat],                  the river entry nearest this point takes the flow (default the first)
//     "inflow2": { "at": [lon, lat],         FloodSim/EXP-2026-142, opt-in: a second river entry (nearest this point)
//                  "scale": 0.8 },           takes scale × the stepped flow, fill included (a joining river)
//     "gauge": { "site": "05470000", "name": "…", "lon": …, "lat": … },
//     "settle": { "startLevel": true,        the low ground connected to the held outlet edge starts at its level
//                 "change": 0.01,            then, after the fill hours, the fill goes on in 1 h chunks until the 95th
//                 "capHours": 24 } }         percentile of |Δ level| over the hour (cells wet at both ends) is under
//                                            this (m/h), stopping at capHours of run time in all (fill + steps)
// Nothing here changes a run without that input.

/** The setup, or null when the input is empty or not valid. */
export function parseSteady(text) {
  if (!text || !String(text).trim()) return null;
  let s; try { s = JSON.parse(text); } catch { return null; }
  if (!Array.isArray(s?.steps) || !s.steps.length || !s.steps.every(Array.isArray)) return null;
  const steps = s.steps.map(([q, min]) => [Number(q), Number(min)]);
  if (steps.some(([q, m]) => !(q >= 0) || !(m > 0))) return null;
  const fill = s.fill && Number(s.fill.q) >= 0 && Number(s.fill.hours) > 0 ? { q: Number(s.fill.q), hours: Number(s.fill.hours) } : undefined;
  const st = s.settle;
  const settle = st && typeof st === 'object' ? { startLevel: st.startLevel !== false, change: Number(st.change) > 0 ? Number(st.change) : 0.01,
    capHours: Number(st.capHours) > 0 ? Number(st.capHours) : 24, wetMin: Number(st.wetMin) > 0 ? Number(st.wetMin) : 0.05 } : undefined;
  return { ...s, fill, settle, steps, ramp: Number.isFinite(Number(s.ramp)) ? Math.max(0, Number(s.ramp)) : 10 };
}

/** FloodSim/EXP-2026-142: the test's second inflow, or null (absent or not valid: then the run has one inflow, as before). */
export function steadyInflow2(s) {
  const j = s?.inflow2; if (!j || !Array.isArray(j.at) || j.at.length !== 2 || !j.at.every(Number.isFinite)) return null;
  const scale = Number(j.scale); return scale > 0 && Number.isFinite(scale) ? { at: [Number(j.at[0]), Number(j.at[1])], scale } : null;
}

/** Total length of the stepped hydrograph, minutes. */
export const steadyMinutes = (s) => s.steps.reduce((a, [, m]) => a + m, 0);

/** Start and end (s) of each step's hold, after the ramp into it. → [{ q, t0, t1 }] */
export function stepWindows(s) {
  const out = []; let t = 0;
  for (let i = 0; i < s.steps.length; i++) {
    const [q, m] = s.steps[i], ramp = i ? Math.min(s.ramp, m / 2) * 60 : 0;
    out.push({ q, t0: t + ramp, t1: t + m * 60 }); t += m * 60;
  }
  return out;
}

/** The inflow (m³/s) at model time t (s): each step held, with a linear ramp from the previous step at its start. */
export function steadyFlow(s) {
  const w = stepWindows(s);
  return (t) => {
    for (let i = 0; i < w.length; i++) {
      if (t < w[i].t0) { const a = i ? w[i - 1].t1 : 0, p = (t - a) / (w[i].t0 - a); return w[i - 1].q + (w[i].q - w[i - 1].q) * Math.max(0, Math.min(1, p)); }
      if (t < w[i].t1) return w[i].q;
    }
    return w.at(-1).q;
  };
}

/** Extra fill hours a settle may add: the cap less the fill and the steps (never below 0). */
export const settleBudgetH = (s) => !s?.settle || !s.fill ? 0 : Math.max(0, s.settle.capHours - s.fill.hours - steadyMinutes(s) / 60);

/**
 * Plan A15 start: water depth that fills every cell reachable from `seeds` (8-connected through cells with ground
 * below `level`, inside `mask` when given) up to `level`. z: bed level per cell (nx × ny, row-major). → Float32Array
 */
export function fillToLevel(z, nx, ny, seeds, level, mask) {
  const d = new Float32Array(nx * ny), seen = new Uint8Array(nx * ny), q = new Int32Array(nx * ny); let a = 0, b = 0;
  const ok = (k) => !seen[k] && (!mask || mask[k]) && Number.isFinite(z[k]) && z[k] < level;
  for (const k of seeds ?? []) if (k >= 0 && k < nx * ny && ok(k)) { seen[k] = 1; q[b++] = k; }
  while (a < b) {
    const k = q[a++], i = k % nx, j = (k - i) / nx; d[k] = level - z[k];
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = i + di, jj = j + dj; if ((di || dj) && ii >= 0 && jj >= 0 && ii < nx && jj < ny) { const n = jj * nx + ii; if (ok(n)) { seen[n] = 1; q[b++] = n; } }
    }
  }
  return d;
}

/**
 * Plan A15 settle test over one hour: depths h0 and h1 (same grid, bed z fixed, so Δ level = Δ depth) at its two ends.
 * → { p95: 95th percentile of |Δ level| (m) over cells wet (≥ wetMin) at both ends, n: those cells, wet1: cells wet at
 * the end, rise: mean Δ level (m) }; p95 is Infinity when no cell is wet at both ends.
 */
export function settleStat(h0, h1, wetMin = 0.05) {
  const dv = []; let wet1 = 0, sum = 0;
  for (let k = 0; k < h1.length; k++) {
    if (h1[k] >= wetMin) wet1++;
    if (h0[k] >= wetMin && h1[k] >= wetMin) { const x = h1[k] - h0[k]; dv.push(Math.abs(x)); sum += x; }
  }
  if (!dv.length) return { p95: Infinity, n: 0, wet1, rise: 0 };
  const f = Float64Array.from(dv).sort();
  return { p95: f[Math.min(f.length - 1, Math.floor(0.95 * f.length))], n: f.length, wet1, rise: sum / f.length };
}

/** After an hour's settle test m (settleStat) with `extra` hours already added: 'settled', 'cap' or 'more'. */
export function settleNext(s, m, extra) {
  if (m.p95 < s.settle.change) return 'settled';
  return extra + 1 > settleBudgetH(s) ? 'cap' : 'more';
}

/**
 * The steady-flow test's river entry (RT-3): the mapped river entry nearest the test's own inflow point, if one lies
 * within maxCells of it; otherwise the inflow point itself. The test's inflow point is on the USGS NLDI main stem at
 * the domain edge, so a reach OpenStreetMap maps no stream into (RT-2: 13147900, 07326000, 03431060) still gets its
 * river, and a mapped side stream far from the stem is not taken for it. entries: [{ at: [i, j] (fine cells), name }].
 */
export function steadyEntryAt(entries, inflowCell, maxCells) {
  if (!inflowCell) return entries[0] ?? null;
  const [fi, fj] = inflowCell, d = (e) => Math.hypot(e.at[0] - fi, e.at[1] - fj);
  const near = entries.length ? entries.reduce((a, b) => (d(b) < d(a) ? b : a)) : null;
  return near && d(near) <= maxCells ? near : { at: [fi, fj], name: 'NLDI main stem', fromStem: true };
}

/**
 * Cycle 1 F4 (benchmarks/cycles/c1 S4): is the reach steady? series: readings [{ t (s), eta (gauge level, m), qin
 * (inflow, m³/s), qg (flow through the gauge section, m³/s) }], oldest first, every few minutes. Fits
 * η(t) = η∞ − a·e^(−t/τ) to the readings in the last `window` s (τ on a log grid from 2 min to 20 h, η∞ and a by least
 * squares), and calls the reach steady when the fitted level now is within dEta of η∞ and the gauge passes the inflow
 * within dQ (share). A level-only test passes while floodplain storage is still filling (RT-2 Revision 7: the level held
 * within 1 mm while the gauge passed 3-5 % less than the inflow); this one needs the books to balance as well.
 * → { steady, etaInf, etaNow, tau, gap (m), balance (share), n }
 */
export function steadyCheck(series, { dEta = 0.005, dQ = 0.005, window = 3600 } = {}) {
  if (!series?.length) return { steady: false, n: 0 };
  const tEnd = series.at(-1).t, w = series.filter(r => r.t >= tEnd - window - 1e-9), n = w.length, last = series.at(-1);
  const balance = last.qin > 0 ? Math.abs(last.qin - last.qg) / last.qin : Infinity;
  if (n < 5) return { steady: false, n, balance };
  const ts = w.map(r => r.t - tEnd), ys = w.map(r => r.eta);
  let best = null;
  for (let p = 0; p <= 60; p++) {
    const tau = 120 * Math.pow(600, p / 60); // 2 min … 20 h
    // y = c0 + c1·e^(t/τ) with t ≤ 0 (c1 = −a·e^(−tEnd/τ)): linear least squares in (c0, c1)
    let s1 = 0, sx = 0, sxx = 0, sy = 0, sxy = 0;
    for (let q = 0; q < n; q++) { const x = Math.exp(ts[q] / tau); s1++; sx += x; sxx += x * x; sy += ys[q]; sxy += x * ys[q]; }
    const den = s1 * sxx - sx * sx; if (!(Math.abs(den) > 1e-18)) continue;
    const c1 = (s1 * sxy - sx * sy) / den, c0 = (sy - c1 * sx) / s1;
    let sse = 0; for (let q = 0; q < n; q++) { const e = ys[q] - c0 - c1 * Math.exp(ts[q] / tau); sse += e * e; }
    if (!best || sse < best.sse) best = { sse, tau, c0, c1 };
  }
  if (!best) { const m = ys.reduce((a, b) => a + b, 0) / n; best = { tau: Infinity, c0: m, c1: 0 }; }
  const etaInf = best.c0, etaNow = best.c0 + best.c1, gap = Math.abs(etaInf - etaNow);
  return { steady: gap < dEta && balance < dQ, etaInf, etaNow, tau: best.tau, gap, balance, n };
}

/**
 * Cycle 1 F7 (S7): share a river's inflow over its entry section by conveyance (h^(5/3)/n, h = wse − z), as the USGS
 * FDST 2D guidance and HEC-RAS 2D do, instead of one cell. cells: the entry section's cells; z, n: per cell.
 * → Float64Array of shares (sum 1); all on the deepest cell when none is wet.
 */
export function conveyanceEntry(z, n, cells, wse) {
  const w = new Float64Array(cells.length); let s = 0, deep = 0;
  cells.forEach((k, q) => { const h = wse - z[k]; if (z[k] < z[cells[deep]]) deep = q; if (h > 0) { w[q] = h ** (5 / 3) / n[k]; s += w[q]; } });
  if (!(s > 0)) { w[deep] = 1; return w; }
  for (let q = 0; q < w.length; q++) w[q] /= s;
  return w;
}

/**
 * River cycle c7, EXP-2026-126 (the fill switch `fillK=sized`, a page URL parameter; off by default): the steps to put in one
 * submit of the fill's advance(), sized as the run loop sizes its batches, ceil(need / dtAvg) + 2 (at most 64, today's fixed
 * K). Steps past the target are zero-length but still run every kernel over the grid, so 64 per 2 s exchange is mostly empty
 * work where a 2 s window needs 8-20 steps. Too few only costs another submit: advance() loops until the target.
 */
export function fillBatchK(need, dtAvg, cap = 64) {
  if (!(need > 0)) return 1;
  return dtAvg > 0 ? Math.max(1, Math.min(cap, Math.ceil(need / dtAvg) + 2)) : cap;
}
