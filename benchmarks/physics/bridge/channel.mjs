// The bridge sandbox channel (CASES.md BR-1, BR-3): the model audit's F-B21 channel, with the loss now from the solver's
// own formLoss. Shared by run.mjs (CPU) and the GPU suite (BR-7).
//   40 m wide, walled, 2.5 km, slope 0.001, n 0.035, Q 264 m³/s, 5 m cells, bridge row at x = 1,000 m.
export const CH = { g: 9.81, S: 0.001, n0: 0.035, B: 40, L: 2500, Q: 264, xb: 1000, dx: 5 };

/** Normal depth of the walled rectangle (Newton on Manning). */
export function normalDepth({ B, S, n0, Q } = CH) {
  let h = 3; for (let k = 0; k < 60; k++) { const A = B * h, P = B + 2 * h; h -= (A ** (5 / 3) / P ** (2 / 3) * Math.sqrt(S) / n0 - Q) / (B * 5 / 3 * (A / P) ** (2 / 3) * Math.sqrt(S) / n0); }
  return h;
}

/** Hand afflux K·V²/2g / (1 − Fr²) at upstream speed V and depth y. */
export const handAfflux = (K, V, y, g = CH.g) => K * V * V / (2 * g) / (1 - V * V / (g * y));

/** Solver options for the channel; K > 0 puts kb = K / (2 dx) on the bridge row. → { opts, setup(s), read(s), vel(s), ib } */
export function channel(K, { dx = CH.dx, dryLoss = false, zeros = false } = {}) {
  const { S, n0, B, L, Q, xb } = CH, yn = normalDepth();
  const nx = Math.round(L / dx), ny = Math.round(B / dx) + 2, xOf = (i) => (i + 0.5) * dx;
  const z = new Float64Array(nx * ny), n = new Float64Array(nx * ny), ib = Math.round(xb / dx - 0.5);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, wall = j === 0 || j === ny - 1; z[k] = S * xOf(i) + (wall ? 50 : 0); n[k] = n0; }
  let formLoss;
  if (K > 0 || dryLoss || zeros) {
    formLoss = new Float64Array(nx * ny);
    if (K > 0) for (let j = 1; j < ny - 1; j++) formLoss[j * nx + ib] = K / (2 * dx);
    if (dryLoss) for (let i = 0; i < nx; i++) formLoss[i] = 1, formLoss[(ny - 1) * nx + i] = 1; // the wall rows: always dry
  }
  const stageCells = [...Array(ny).keys()].filter(j => j > 0 && j < ny - 1).map(j => j * nx);
  const opts = { nx, ny, dx, z, manning: n, bc: { west: 'wall', east: 'wall', south: 'wall', north: 'wall' }, stageCells, ...(formLoss ? { formLoss } : {}) };
  // inflow as a rain field on the last two columns (as the audit), outflow through the held level at the west end
  const rainField = (idx, N) => { const r = new Float64Array(N); for (let j = 1; j < ny - 1; j++) for (const i of [nx - 2, nx - 1]) r[idx(i, j)] = (Q / (ny - 2)) / (2 * dx * dx); return r; };
  const depth = (x, y, zz) => Math.max(0, S * x + yn - zz) * (zz < S * x + 10 ? 1 : 0);
  const at = (x) => Math.round(x / dx - 0.5);
  return { opts, nx, ny, ib, yn, xOf, at, rainField, depth, stage: S * xOf(0) + yn, u0: -Q / (B * yn) };
}
