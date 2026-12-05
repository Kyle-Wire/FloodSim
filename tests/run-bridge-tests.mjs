// Bridge form loss (o.formLoss, src/channels.js bridgeLossField): the CPU checks of benchmarks/physics/bridge that run in
// seconds. The afflux cases (BR-1, BR-3) take ~15 min: node benchmarks/physics/bridge/run.mjs. GPU: npm run test:gpu.
// Usage: node tests/run-bridge-tests.mjs
import { CPUSolver } from '../src/solver-cpu.js';
import { bridgeLossField } from '../src/channels.js';
import { GridRef, fromUTM } from '../src/geo.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) fails++; };

// one step on a flat, frictionless, uniform stream: the loss cell's speed is u / (1 + dt·kb·|u|), the others keep u
{
  const nx = 12, ny = 3, dx = 2, kb = 0.05, fl = new Float64Array(nx * ny); fl[nx + 6] = kb;
  const mk = (o) => { const s = new CPUSolver({ nx, ny, dx, z: new Float64Array(nx * ny), manning: 0, bc: { west: 'open', east: 'open', south: 'wall', north: 'wall' }, ...o }); s.setDepth(() => 1); s.setVelocity(() => [2, 0]); return s; };
  const a = mk({}), b = mk({ formLoss: fl }), dt = a.step(0.1); b.step(0.1);
  const c = b.idx(6, 1), u0 = a.hu[c] / a.h[c], u1 = b.hu[c] / b.h[c], other = b.idx(2, 1);
  check('the loss cell slows by 1 + dt·kb·|u|', Math.abs(u1 - u0 / (1 + dt * kb * u0)) < 1e-12, `${u1.toFixed(6)} vs ${(u0 / (1 + dt * kb * u0)).toFixed(6)}`);
  check('depth untouched, other cells untouched', a.h[c] === b.h[c] && a.hu[other] === b.hu[other]);
  const im = mk({ formLoss: fl, implicitFriction: true }); im.step(0.1); const ui = im.hu[c] / im.h[c], A = dt * kb * u0;
  check('implicit form (implicitFriction): u / ½(1 + √(1 + 4·dt·kb·|u|))', Math.abs(ui - u0 / (0.5 * (1 + Math.sqrt(1 + 4 * A)))) < 1e-12);
}
// off: no formLoss, all zeros and dry cells only are bit-identical
{
  const nx = 30, ny = 6, dx = 2, z = new Float64Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = (j === 0 || j === ny - 1) ? 5 : -0.002 * i * dx;
  const dry = new Float64Array(nx * ny); for (let i = 0; i < nx; i++) dry[i] = 1;
  const run = (o) => { const s = new CPUSolver({ nx, ny, dx, z, manning: 0.03, bc: { west: 'wall', east: 'outflow', south: 'wall', north: 'wall' }, ...o }); s.setDepth((x, y, zz) => zz < 1 ? 0.5 : 0); while (s.t < 120) s.step(120 - s.t); return s; };
  const a = run({}), b = run({ formLoss: new Float64Array(nx * ny) }), c = run({ formLoss: dry });
  const same = (x, y) => ['h', 'hu', 'hv'].every(k => x[k].every((v, q) => Object.is(v, y[k][q])));
  check('off is bit-identical (none, all zeros)', same(a, b));
  check('a loss only on cells that stay dry changes nothing', same(a, c));
}
// still water stays still
{
  const nx = 20, ny = 20, dx = 2, z = new Float64Array(nx * ny), fl = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { z[j * nx + i] = 0.2 * Math.sin(i * 0.7) * Math.cos(j * 0.5); if (i === 10) fl[j * nx + i] = 0.42 / (2 * dx); }
  const s = new CPUSolver({ nx, ny, dx, z, manning: 0.03, formLoss: fl }); s.setDepth((x, y, zz) => Math.max(0, 1 - zz));
  let vmax = 0; while (s.t < 600) { s.step(600 - s.t); for (let q = 0; q < s.h.length; q++) if (s.h[q] > 1e-6) vmax = Math.max(vmax, Math.hypot(s.hu[q], s.hv[q]) / s.h[q]); }
  check('still water stays still with a loss band', vmax < 1e-9, vmax.toExponential(1));
}
// refusals and shape
{
  let threw = false; try { new CPUSolver({ nx: 8, ny: 8, dx: 1, z: new Float64Array(64), manning: 0.03, lts: true, formLoss: new Float64Array(64).fill(0.1) }); } catch { threw = true; }
  check('formLoss with local time stepping throws', threw);
  threw = false; try { new CPUSolver({ nx: 8, ny: 8, dx: 1, z: new Float64Array(64), manning: 0.03, formLoss: new Float64Array(10) }); } catch { threw = true; }
  check('formLoss of the wrong length throws', threw);
}
// the field: K/2 along paths at right angles across a straight deck, at 1 and 2 m cells and 0°, 30°, 45°
{
  const N = 160, grid = new GridRef({ zone: 18, x0: 0, y0: 0, x1: N, y1: N, dx: 1 }), ll = (x, y) => fromUTM(x, grid.y1 - y, 18), f = { nx: N, ny: N }, K = 0.42;
  let worst = 0;
  for (const deg of [0, 30, 45]) for (const F of [1, 2]) {
    const th = deg * Math.PI / 180, ux = Math.cos(th), uy = Math.sin(th), c = N / 2, cn = N / F;
    const r = bridgeLossField(grid, f, F, [{ line: [ll(c - 50 * ux, c - 50 * uy), ll(c + 50 * ux, c + 50 * uy)], width: 8 }], K);
    for (let off = -25; off <= 25; off += 3.1) { let sum = 0; for (let t = -20; t < 20; t += 0.05) { const x = c + off * ux - t * uy, y = c + off * uy + t * ux, I = Math.floor(x / F), J = Math.floor(y / F); sum += r.formLoss[J * cn + I] * 0.05; } worst = Math.max(worst, Math.abs(sum / (K / 2) - 1)); }
  }
  check('bridge field: K/2 across the deck within 10 % (1 and 2 m cells, 0 to 45°)', worst <= 0.10, `worst ${(worst * 100).toFixed(1)} %`);
  const none = bridgeLossField(grid, f, 2, [], K);
  check('no bridges: no loss', none.cells === 0 && none.bridges === 0 && none.formLoss.every(v => v === 0));
}
console.log(fails ? `${fails} FAILED` : 'all bridge tests passed');
process.exit(fails ? 1 : 0);
