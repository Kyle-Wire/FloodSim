// Edge sandbox: the hand answers (1D steady, gradually varied flow), written before any 2D run. No import from src/.
//
// The valley: a straight compound channel falling 1 in 2,000 toward x = 0 (the downstream edge). A 40 m channel, 3 m
// deep below its banks; a floodplain 310 m each side of it rising 1 in 1,000 away from the channel. Manning n 0.035 in
// the channel, n_fp on the floodplain. Uniform-flow conveyance is summed over 1 m strips (depth-averaged flow without
// lateral exchange, as a 2D shallow-water model resolves it): K(ws) = Σ h^(5/3) / n · dy.
//
// Answers: normal depth; the backwater (M1) profile from an edge held above it; the drawdown (M2) profile from critical
// depth at a free edge; the reach length over which an edge error dies away.
export const V = { S: 1 / 2000, b: 40, bank: 3, fp: 310, side: 1 / 1000, nCh: 0.035, Q: 600, Lx: 5000, z0: 100 };

export function bedAt(y, o = {}) { // bed height above the channel's bed line at cross-valley offset y (m)
  const { b, bank, side } = { ...V, ...o }, fill = o.fill ?? 0, a = Math.abs(y);
  return a <= b / 2 ? fill : bank + side * (a - b / 2);
}

export function section(o = {}) { // 1 m strips across the valley: [{z (rel. to the bed line), n}]
  const { b, fp, nCh } = { ...V, ...o }, nFp = o.nFp ?? 0.06, out = [];
  for (let y = -(b / 2 + fp) + 0.5; y < b / 2 + fp; y += 1) out.push({ z: bedAt(y, o), n: Math.abs(y) <= b / 2 ? nCh : nFp });
  return out;
}

export function hyd(sec, d) { // d: water depth above the bed line → area, conveyance, top width
  let A = 0, K = 0, T = 0;
  for (const s of sec) { const h = d - s.z; if (h > 0) { A += h; K += h ** (5 / 3) / s.n; T += 1; } }
  return { A, K, T };
}

export function normalDepth(sec, Q = V.Q, S = V.S) {
  let lo = 0.01, hi = 30;
  for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (hyd(sec, m).K * Math.sqrt(S) < Q) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

export function criticalDepth(sec, Q = V.Q, g = 9.81) { // minimum specific energy (compound section)
  let best = [Infinity, 0];
  for (let d = 0.05; d < 15; d += 0.005) { const { A } = hyd(sec, d); if (A <= 0) continue; const E = d + Q * Q / (2 * g * A * A); if (E < best[0]) best = [E, d]; }
  return best[1];
}

/** Standard step upstream from depth d0 at x = 0 to x = L (prismatic, bed rising S per m): depth at each step. */
export function profile(sec, d0, L = V.Lx, { Q = V.Q, S = V.S, dx = 10, g = 9.81 } = {}) {
  const out = [[0, d0]]; let d = d0;
  for (let x = dx; x <= L + 1e-9; x += dx) {
    const h1 = hyd(sec, d), v1 = Q / h1.A, e1 = d + v1 * v1 / (2 * g), sf1 = (Q / h1.K) ** 2;
    // the depth upstream: d2 + V2²/2g = d1 + V1²/2g − S·dx + S̄f·dx (depths above a bed line that rises S·dx)
    let lo = 0.01, hi = d + 10;
    const F = (d2) => { const h2 = hyd(sec, d2), v2 = Q / h2.A, sf2 = (Q / h2.K) ** 2; return d2 + v2 * v2 / (2 * g) - (e1 - S * dx + 0.5 * (sf1 + sf2) * dx); };
    const dc = criticalDepth(sec, Q, g); lo = Math.max(lo, dc);
    if (F(lo) > 0) { d = dc; out.push([x, d]); continue; }
    for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (F(m) < 0) lo = m; else hi = m; }
    d = (lo + hi) / 2; out.push([x, d]);
  }
  return out;
}

export const at = (prof, x) => { const p = prof.find(([xx]) => xx >= x - 1e-9); return p ? p[1] : NaN; };

/** Every hand answer the cases use (water surface above the channel's bed line, so add V.z0 + S·x for elevation). */
export function answers() {
  const s06 = section({ nFp: 0.06 }), s12 = section({ nFp: 0.12 }), sFill = section({ nFp: 0.06, fill: 2 });
  const yn06 = normalDepth(s06), yn12 = normalDepth(s12), ynFill = normalDepth(sFill), yc = criticalDepth(s06);
  const xs = [250, 500, 1000, 2000, 3000];
  const m1 = profile(s06, yn06 + 1.0), m2 = profile(s06, yc);
  const decay = [250, 500, 1000, 2000, 3000, 4000, 5000].map(x => [x, +(at(m1, x) - yn06).toFixed(3)]);
  const D = V.bank, Ls = 0.7 * D / V.S;
  return {
    valley: V, normal_depth: { fp006: +yn06.toFixed(3), fp012: +yn12.toFixed(3), channel_missing_2m: +ynFill.toFixed(3) },
    critical_depth: +yc.toFixed(3),
    B2_backwater_1m: xs.map(x => [x, +at(m1, x).toFixed(3)]),
    B3_free_edge_critical: xs.map(x => [x, +at(m2, x).toFixed(3)]),
    C_edge_error_left: decay, samuels_L_m: Ls,
    roughness_effect_m: +(yn12 - yn06).toFixed(3), missing_channel_effect_m: +(ynFill - yn06).toFixed(3),
  };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) console.log(JSON.stringify(answers(), null, 1));
