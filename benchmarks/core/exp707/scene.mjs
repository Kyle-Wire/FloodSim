// Core EXP-2026-707: the step-weir scene (no Node imports, so the browser GPU suite loads it too). A lake held at stage H
// above a frictionless 3 m crest at z = 0, the lake bed dz below the crest, a step (ramp 1 m) or ramp, then a drop to a
// pool; q is read in the lake (cell qAt) against the ideal broad-crested weir from rest, ref = sqrt(g) (2H/3)^1.5.
const g = 9.81;
// the scene's solver options (CPU or GPU) and initial depth; A3 (GPU port) builds the same scene on the GPU
export function weirScene({ H, dz, ramp = 1, dx = 1, Lc = 3 }) {
  const ny = 3, lake = 12, drop = 4, pool = 10, nx = Math.round((lake + ramp + Lc + drop + pool) / dx);
  const z = new Float64Array(nx * ny);
  for (let i = 0; i < nx; i++) { const x = (i + 0.5) * dx; let zz;
    if (x < lake) zz = -dz; else if (x < lake + ramp) zz = -dz + dz * (x - lake) / ramp; else if (x < lake + ramp + Lc) zz = 0;
    else if (x < lake + ramp + Lc + drop) zz = -0.5 * (x - lake - ramp - Lc); else zz = -2;
    for (let j = 0; j < ny; j++) z[j * nx + i] = zz; }
  const opts = { nx, ny, dx, z, manning: 0, bc: { west: 'wall', east: 'outflow', south: 'wall', north: 'wall' }, hdry: 1e-5, hfront: 1e-3, dtDry: 2, stageCells: [0, nx, 2 * nx] };
  return { nx, ny, z, opts, depth: (x, y, zz) => (x < lake ? H - zz : 0), qAt: nx + 2, ref: Math.sqrt(g) * (2 * H / 3) ** 1.5 };
}

// A3: the same idea with the step at 45 degrees to the grid (an independent 2D path): lake where x + y < 14 m, a 1 m
// step up to a crest (14..20 m), a drop to a pool; stage cells on the west and south edges, outflow east and north
export function diagScene({ H, dz }) {
  const nx = 24, ny = 24, dx = 1, z = new Float64Array(nx * ny), st = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const d = (i + 0.5 + j + 0.5) / Math.SQRT2; z[j * nx + i] = d < 10 ? -dz : d < 14 ? 0 : -2; }
  for (let i = 0; i < nx; i++) if (z[i] < 0 && (i + 0.5 + 0.5) / Math.SQRT2 < 10) st.push(i);
  for (let j = 1; j < ny; j++) if ((0.5 + j + 0.5) / Math.SQRT2 < 10) st.push(j * nx);
  const opts = { nx, ny, dx, z, manning: 0, bc: { west: 'wall', east: 'outflow', south: 'wall', north: 'outflow' }, hdry: 1e-5, hfront: 1e-3, dtDry: 2, stageCells: st };
  return { nx, ny, z, opts, depth: (x, y, zz) => ((x + y) / Math.SQRT2 < 10 ? H - zz : 0) };
}
