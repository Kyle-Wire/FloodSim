// Cycle 1 S0: every switch off gives bit-identical arrays to main (c2319a8). Run in both trees and compare the hashes:
//   node benchmarks/cycles/c1/s0.mjs <tree root>   → prints one JSON line of hashes
import { createHash } from 'node:crypto';
import path from 'node:path';
const root = path.resolve(process.argv[2] || '.');
const { CPUSolver } = await import(path.join(root, 'src/solver-cpu.js'));
const { carveChannels, CURVES } = await import(path.join(root, 'src/bathymetry.js'));
const hash = (...arrs) => { const h = createHash('sha256'); for (const a of arrs) h.update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); return h.digest('hex').slice(0, 16); };
const out = {};
// 1. a bumpy valley with banks, rain, a held edge, implicit friction off and on, 15 min
for (const imp of [false, true]) {
  const nx = 120, ny = 40, dx = 5, z = new Float64Array(nx * ny), n = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, y = Math.abs(j - 20); z[k] = 0.001 * i * dx + (y < 4 ? 0 : 2 + 0.05 * y) + 0.1 * Math.sin(i * 0.3) * Math.cos(j * 0.4); n[k] = y < 4 ? 0.035 : 0.06; }
  const s = new CPUSolver({ nx, ny, dx, z, manning: n, implicitFriction: imp, stageCells: [...Array(ny).keys()].map(j => j * nx) });
  s.setStage(1.5); s.rainRate = 2e-5; s.setDepth((x, y, zz) => Math.max(0, 0.001 * x + 1.5 - zz));
  while (s.t < 900) s.step(900 - s.t);
  out[`valley_imp${imp}`] = hash(s.h, s.hu, s.hv);
}
// 2. the carve with the nationwide curve and a regional curve (unchanged by F1)
{ const nx = 80, ny = 60, z = new Float64Array(nx * ny), water = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; const w = Math.abs(j - 30) < 5; z[k] = w ? 10 : 12 + 0.01 * Math.abs(j - 30) + 0.003 * ((i * 7 + j * 3) % 5); if (w) water[k] = 1; }
  for (const c of ['USA', 'IPL']) out[`carve_${c}`] = hash(carveChannels(z, nx, ny, 2, water, { areaAt: () => 150, curve: CURVES[c] }).dz); }
console.log(JSON.stringify(out));
