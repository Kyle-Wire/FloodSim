// Sheet case S1 (CASES.md): a tide sheet over a flat dead-end street. FloodSim CPU reference solver against a separate
// 1-D zero-inertia (diffusive wave) solver written here. Expected answer and pass rules are fixed in CASES.md.
//   node benchmarks/compound/sheet.mjs [--check]
import { CpuSim } from '../physics/street/exec-cpu.mjs';

const DX = 2, W = 10, BAY = 10, L = 140, NYs = L / DX, NX = W, NY = BAY + NYs, ZS = 1.23, N = 0.02, TEND = 4 * 3600, XS = 130;
const tide = (t) => 1.40 - 0.9 * (1 - Math.cos(2 * Math.PI * (t - 7200) / (12.42 * 3600)));

// separate reference: 1-D zero-inertia, explicit, 0.5 m cells, Manning; cell 0 is held at the tide over the street lip
function reference() {
  const dx = 0.5, n = Math.round(L / dx), h = new Float64Array(n), is = Math.round(XS / dx) - 1; let t = 0, peak = 0, tFront = null;
  while (t < TEND) {
    const hb = Math.max(0, tide(t) - ZS), q = new Float64Array(n + 1); let vmax = 1e-6;
    for (let f = 0; f < n; f++) { // face f lies between cell f-1 (or the bay) and cell f
      const hl = f === 0 ? hb : h[f - 1], hr = h[f], hf = Math.max(hl, hr), s = (hl - hr) / dx;
      if (hf > 1e-6 && s !== 0) { q[f] = Math.sign(s) * Math.pow(hf, 5 / 3) * Math.sqrt(Math.abs(s)) / N; vmax = Math.max(vmax, Math.abs(q[f]) / hf + Math.sqrt(9.81 * hf)); }
    }
    const diff = Math.max(...Array.from(h, (v, i) => Math.pow(Math.max(v, hb, 1e-4), 5 / 3) / (2 * N * Math.sqrt(Math.max(1e-6, Math.abs((i ? h[i - 1] : hb) - v) / dx))))); // diffusivity of the zero-inertia equation
    const dt = Math.min(0.25 * dx / vmax, 0.2 * dx * dx / Math.max(diff, 1e-9), 1);
    for (let i = 0; i < n; i++) { let out = Math.max(0, -q[i]) + Math.max(0, q[i + 1]); const lim = out * dt > h[i] * dx && out > 0 ? (h[i] * dx) / (out * dt) : 1; if (lim < 1) { if (q[i] < 0) q[i] *= lim; if (q[i + 1] > 0) q[i + 1] *= lim; } }
    for (let i = 0; i < n; i++) h[i] = Math.max(0, h[i] + dt * (q[i] - q[i + 1]) / dx);
    t += dt; if (h[is] > peak) peak = h[is]; if (tFront == null && h[is] > 0.05) tFront = t;
  }
  return { peakLevel: ZS + peak, tFront };
}

async function floodsim() {
  const z = new Float32Array(NX * NY), manning = new Float32Array(NX * NY).fill(N), k = (i, j) => j * NX + i;
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) z[k(i, j)] = j < BAY ? -1 : ZS;
  const stageCells = Array.from({ length: NX }, (_, i) => k(i, 0)), js = BAY + Math.round(XS / DX) - 1, s0 = k(NX >> 1, js);
  const sim = new CpuSim({ nx: NX, ny: NY, dx: DX, z, manning, mask: new Uint8Array(NX * NY).fill(1), bc: { west: 'wall', east: 'wall', south: 'wall', north: 'wall' }, hdry: 1e-5, hfront: 1e-3, dtDry: 2, inlets: [], stageCells });
  const t00 = tide(0); sim.setDepth((x, y, zz) => (zz < 0 ? Math.max(0, t00 - zz) : 0)); sim.setStage(t00);
  let peak = 0, tFront = null, lip = 0;
  for (let T = 30; T <= TEND + 1e-6; T += 30) {
    while (sim.t < T - 1e-4) { await sim.advance(Math.min(T, sim.t + 10)); sim.setStage(tide(sim.t)); }
    const h = (await sim.readState()).h; if (h[s0] > peak) peak = h[s0]; if (tFront == null && h[s0] > 0.05) tFront = T; lip = Math.max(lip, h[k(NX >> 1, BAY)]);
  }
  return { peakLevel: ZS + peak, tFront, lipPeakLevel: ZS + lip };
}

const t0 = Date.now(), ref = reference(), fs = await floodsim();
const rows = [
  ['(a) reference peak at 130 m within 0.02 m of 1.40', Math.abs(ref.peakLevel - 1.40) <= 0.02, ref.peakLevel.toFixed(3)],
  ['(b) FloodSim peak at 130 m within 0.02 m of the reference', Math.abs(fs.peakLevel - ref.peakLevel) <= 0.02, `${fs.peakLevel.toFixed(3)} vs ${ref.peakLevel.toFixed(3)}`],
  ['(c) FloodSim front (0.05 m) at 130 m no more than 10 min after the reference', fs.tFront != null && ref.tFront != null && fs.tFront - ref.tFront <= 600, `${fs.tFront == null ? 'never' : (fs.tFront / 60).toFixed(1)} vs ${ref.tFront == null ? 'never' : (ref.tFront / 60).toFixed(1)} min`],
];
for (const [c, p, g] of rows) console.log(`${p ? 'PASS' : 'FAIL'}  S1  ${c}: ${g}`);
console.log(JSON.stringify({ ref, floodsim: fs, wallSeconds: (Date.now() - t0) / 1000 }));
process.exit(process.argv.includes('--check') && rows.some(r => !r[1]) ? 1 : 0);
