// Rise-then-fall test of the water-level edge (CPU reference). Beach rising 1 % inland from a flat shelf at z=0 on the
// south rows; stage cells on the south edge. Tide 0.5 -> 1.0 m (1 h), then falls to -0.5 m (below the shelf bed) by 3 h,
// held to 5 h. Expected: the beach above the falling tide drains; nothing stale is held at the edge.
import { CPUSolver, GH } from '../../../src/solver-cpu.js';
for (const bcName of ['wall', 'outflow']) {
  const nx = 20, ny = 80, dx = 2, z = new Float32Array(nx * ny), n = new Float32Array(nx * ny).fill(0.03);
  // row j=0 is the edge with the stage; shelf rows 0..4 at z=0, then 1 % slope
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = j < 5 ? 0 : (j - 4) * dx * 0.01;
  const stageCells = Array.from({ length: nx }, (_, i) => i);
  const s = new CPUSolver({ nx, ny, dx, z, manning: n, bc: { west: 'wall', east: 'wall', south: bcName, north: 'wall' }, hdry: 1e-5, hfront: 1e-3, dtDry: 2, stageCells });
  const tide = (t) => t < 3600 ? 0.5 + 0.5 * t / 3600 : t < 10800 ? 1.0 - 1.5 * (t - 3600) / 7200 : -0.5;
  s.setDepth((x, y, zz) => Math.max(0, 0.5 - zz)); s.setStage(0.5);
  const NX = nx + 2 * GH, cell = (i, j) => (j + GH) * NX + i + GH;
  const rep = (lab) => { let v = 0, mx = 0; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const h = s.h[cell(i, j)]; v += h * dx * dx; mx = Math.max(mx, h); }
    console.log(bcName, lab, 't', s.t.toFixed(0), 'stage', tide(s.t).toFixed(2), 'vol m3', v.toFixed(2), 'max h', mx.toFixed(4), 'edge h', s.h[cell(10, 0)].toFixed(4), 'ghost h', s.h[(GH - 1) * NX + 10 + GH].toFixed(4), 'wse at j=30', (s.h[cell(10, 30)] + z[30 * nx + 10]).toFixed(3)); };
  let next = 0;
  while (s.t < 18000) { s.setStage(tide(s.t)); s.step(Math.min(10, 18000 - s.t)); if (s.t >= next) { rep(''); next += 1800; } }
  rep('END');
}
