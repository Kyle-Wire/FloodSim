// Cycle 1 sandbox: the hand answers (CANDIDATE.md S1-S7), written before any case ran. No import from src/ (the
// runner checks): every answer here is computed independently of the code under test.
const g = 9.81;

/** S1a: the BED-1 curve and the A1 runoff laws, by hand. */
export const bieger = (A) => ({ W: 2.70 * A ** 0.352, D: 0.30 * A ** 0.213 });
export const bed1Curve = (A) => ({ W: 2.70 * 1.896 * A ** 0.352, D: 0.30 * 2.033 * A ** 0.213 });
export function bed1Law(A, q2) {
  const Ac = Math.min(2000, Math.max(10, A)), r = Math.log(Math.min(1.5, Math.max(0.03, q2 / A))), b = bieger(A);
  return { W: b.W * Math.exp(0.100 + 0.185 * Math.log(Ac) + 0.417 * r), D: b.D * Math.exp(0.967 + 0.327 * r) };
}
export const S1A_POINTS = [[50, 10], [300, 120], [800, 300], [5, 20], [3000, 30]]; // the last two clamp

/** S2a: Jarrett (1984) n = 0.39 S^0.38 R^-0.16, R in feet. */
export const jarrett = (S, R) => 0.39 * S ** 0.38 * (R / 0.3048) ** -0.16;
export const S2A_TABLE = [0.002, 0.005, 0.01, 0.02, 0.05].flatMap(S => [0.5, 1, 2, 4].map(R => [S, R, jarrett(S, R)]));

/** Strip hydraulics of a section [{ z (above the bed line), n, w (strip width, m) }] at depth d above the bed line. */
export function hyd(sec, d) {
  let A = 0, K = 0, T = 0;
  for (const s of sec) { const h = d - s.z; if (h > 0) { A += h * s.w; K += h ** (5 / 3) / s.n * s.w; T += s.w; } }
  return { A, K, T };
}
/** Normal depth of a strip section (depth-averaged flow, no lateral exchange: what a 2D model resolves). */
export function normalDepth(sec, Q, S) {
  let lo = 0.001, hi = 40;
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (hyd(sec, m).K * Math.sqrt(S) < Q) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
/** Valley section in 1 m strips: channel of width b (bed `fill` above the bed line, or a parabola of centre depth
 *  `para` below the banks), banks `bank` high, floodplain `fp` each side rising `side` per m; n per strip. */
export function valleySection({ b = 40, bank = 3, fp = 310, side = 1 / 1000, nCh = 0.035, nFp = 0.06, fill = 0, para = null, nChAt = null } = {}) {
  const out = [];
  for (let y = -(b / 2 + fp) + 0.25; y < b / 2 + fp; y += 0.5) {
    const a = Math.abs(y), inCh = a <= b / 2;
    let z = inCh ? fill : bank + side * (a - b / 2);
    if (inCh && para != null) z = bank - para * (1 - (2 * a / b) ** 2);
    out.push({ z, n: inCh ? (nChAt ?? nCh) : nFp, w: 0.5 });
  }
  return out;
}

/** S5a: rectangular channel normal depth, Manning on R = A/P with the walls (a real walled channel). */
export function walledDepth(W, Q, S, n) {
  let lo = 1e-4, hi = 30;
  for (let i = 0; i < 200; i++) { const h = (lo + hi) / 2, A = W * h, R = A / (W + 2 * h); if (A * R ** (2 / 3) * Math.sqrt(S) / n < Q) lo = h; else hi = h; }
  return (lo + hi) / 2;
}
/** The 2D model's own answer without walls (bed friction only), at its drawn width Wm. */
export function wideDepth(Wm, Q, S, n) { return ((Q / Wm) * n / Math.sqrt(S)) ** (3 / 5); }
/** F27: ln(model/true) = −0.6 ln(Wm/W) − 0.4 ln(1 + 2h/W). */
export const f27 = (Wm, W, h) => -0.6 * Math.log(Wm / W) - 0.4 * Math.log(1 + 2 * h / W);

/**
 * S3: 1D steady profile in a rectangular channel (width B, bed friction only, R = h, as the 2D model), slope S, n,
 * flow Q, from a held level at the downstream end (depth d0 at x = 0) upstream in steps of dx, with a point energy loss
 * K·V_up²/2g at x = xb (V_up the speed just upstream of it). → depth at each x (Map x → d)
 */
export function bridgeProfile({ B, S, n, Q, d0, L, xb, K, dx = 1 }) {
  const V = (d) => Q / (B * d), Sf = (d) => (n * V(d)) ** 2 / d ** (4 / 3), E = (d) => d + V(d) ** 2 / (2 * g);
  const dc = Math.cbrt((Q / B) ** 2 / g), out = new Map([[0, d0]]); let d = d0;
  const solve = (target) => { let lo = dc * 1.0001, hi = d + 20; for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (target(m) < 0) lo = m; else hi = m; } return (lo + hi) / 2; };
  for (let x = dx; x <= L + 1e-9; x += dx) {
    const d1 = d, e1 = E(d1) - S * dx, s1 = Sf(d1); // bed rises S·dx going upstream: depth energy drops by S·dx
    d = solve((d2) => E(d2) - (e1 + 0.5 * (s1 + Sf(d2)) * dx));
    if (K > 0 && x - dx < xb && x >= xb) { const dd = d; d = solve((du) => E(du) - E(dd) - K * V(du) ** 2 / (2 * g)); }
    out.set(Math.round(x * 1000) / 1000, d);
  }
  return out;
}
export const formulaAfflux = (K, V, y) => K * V * V / (2 * g) / (1 - V * V / (g * y));

/** S4a: a planted exponential approach to a level, with noise from a seeded generator. */
export function plantedSeries({ tau = 2400, a = 0.3, etaInf = 10, every = 300, hours = 6, noise = 0.002, seed = 7 } = {}) {
  let s = seed; const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const out = [];
  for (let t = 0; t <= hours * 3600; t += every) out.push({ t, eta: etaInf - a * Math.exp(-t / tau) + (rnd() - 0.5) * 2 * noise, qin: 100, qg: 100 * (1 - 0.2 * Math.exp(-t / tau)) });
  return { series: out, etaInf };
}
