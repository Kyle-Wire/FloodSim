// EXP-2026-602 (experiments/proposed/EXP-2026-602-slow-fill-over-a-lip.md): is the slow fill over a shallow lip
// (EXP-2026-601 L1) physics or numerics? The champion's CPU reference solver (fp64) against open-channel hydraulics.
// Written for the sea-level rise thread (cycle 2), 12 Dec 2026, after the proposal was committed and before any run.
//
// Scene: a 1D-like channel, 3 cells wide, walls north and south. West: a lake held at a stage edge (crest + H), bed
// 0.5 m below the crest, then a frictionless 1:2 ramp up to a flat crest of length Lc with Manning n (the only rough
// cells), then a frictionless 1:2 drop to a pool 2 m below the crest that leaves by a free outfall (east 'outflow').
// Measured: the steady discharge per metre, the mean of h·u over the crest cells (uniform in a steady 1D flow).
// Reference (this file, independent of the solver): gradually varied flow over the crest. Critical depth at the
// crest's downstream end, energy at its upstream end = H (lake at rest, frictionless ramp): x(h) = ∫ (1 − Fr²)/Sf dh,
// Sf = n² q² / h^(10/3), from hc upward; bisection on q until the profile reaches energy H after Lc. With n = 0 it is
// the ideal broad-crested weir, q = √g (2H/3)^1.5 (reported as an upper bound).
//   node benchmarks/slr/sandbox/lip.mjs [--dx 1] [--heads 0.02,0.05,0.1,0.2] [--crests S,L] [--implicit]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CPUSolver } from '../../../src/solver-cpu.js';

const here = path.dirname(fileURLToPath(import.meta.url)), g = 9.81;
export const CRESTS = { S: { Lc: 3, n: 0.03 }, L: { Lc: 60, n: 0.035 } };

/** Reference discharge per metre over a flat crest of length Lc and Manning n with energy H at its upstream end. */
export function reference(H, Lc, n) {
  const ideal = Math.sqrt(g) * Math.pow(2 * H / 3, 1.5);
  if (!(n > 0)) return { q: ideal, ideal, hUp: H - ideal * ideal / (2 * g * (2 * H / 3) ** 2) };
  // energy at the upstream end of the crest for a given q: integrate x(h) from hc until x = Lc
  const energyUp = (q) => {
    const hc = Math.cbrt(q * q / g); let h = hc, x = 0; const dh0 = hc * 1e-5;
    while (x < Lc) {
      const step = Math.max(dh0, h * 1e-4), hm = h + 0.5 * step;
      const Fr2 = q * q / (g * hm ** 3), Sf = n * n * q * q / hm ** (10 / 3), dx = (1 - Fr2) / Sf * step;
      if (x + dx >= Lc) { h += step * (Lc - x) / dx; x = Lc; break; }
      x += dx; h += step; if (h > 10 * H + 1) break;
    }
    return { E: h + q * q / (2 * g * h * h), h };
  };
  let lo = 0, hi = ideal; // E(q) rises with q; E(ideal) > H once friction is on
  for (let it = 0; it < 80; it++) { const m = 0.5 * (lo + hi); if (energyUp(m).E > H) hi = m; else lo = m; }
  const q = 0.5 * (lo + hi);
  return { q, ideal, hUp: energyUp(q).h };
}

export function scene(dx, Lc, n) {
  const ny = 3, lake = 12, ramp = 1, drop = 4, pool = 10; // metres
  const nx = Math.round((lake + ramp + Lc + drop + pool) / dx);
  const z = new Float64Array(nx * ny), man = new Float64Array(nx * ny), crest = [];
  for (let i = 0; i < nx; i++) {
    const x = (i + 0.5) * dx; let zz, nn = 0;
    if (x < lake) zz = -0.5; else if (x < lake + ramp) zz = -0.5 + 0.5 * (x - lake) / ramp;
    else if (x < lake + ramp + Lc) { zz = 0; nn = n; crest.push(i); }
    else if (x < lake + ramp + Lc + drop) zz = -0.5 * (x - lake - ramp - Lc); else zz = -2;
    for (let j = 0; j < ny; j++) { z[j * nx + i] = zz; man[j * nx + i] = nn; }
  }
  return { nx, ny, z, man, crest, lakeEnd: lake };
}

export function runCase({ H, crest, dx = 1, implicit = false, maxHours = 3 }) {
  const { Lc, n } = CRESTS[crest], S = scene(dx, Lc, n), t0 = Date.now();
  const stageCells = [0, S.nx, 2 * S.nx]; // the west column
  const s = new CPUSolver({ nx: S.nx, ny: S.ny, dx, z: S.z, manning: S.man, bc: { west: 'wall', east: 'outflow', south: 'wall', north: 'wall' },
    hdry: 1e-5, hfront: 1e-3, dtDry: 2, stageCells, ...(implicit ? { implicitFriction: true } : {}) });
  s.setDepth((x, y, zz) => (x < S.lakeEnd ? H - zz : 0)); s.setStage(H);
  const qNow = () => { let a = 0, m = 0; for (const i of S.crest) for (let j = 0; j < S.ny; j++) { a += s.hu[s.idx(i, j)]; m++; } return a / m; };
  const spread = () => { const q = S.crest.map(i => s.hu[s.idx(i, 1)]); return (Math.max(...q) - Math.min(...q)) / Math.max(1e-12, Math.abs(qNow())); };
  const every = 120, series = []; let steady = false, q = 0;
  for (let T = every; T <= maxHours * 3600; T += every) {
    s.run(T); q = qNow(); series.push({ t: T, q });
    const k = series.length; if (k >= 6) { const old = series[k - 6].q; if (Math.abs(q - old) <= 0.002 * Math.abs(q)) { steady = true; break; } }
  }
  const ref = reference(H, Lc, n), mb = s.massBalance();
  return { H, crest, Lc, n, dx, implicit, q, ref: ref.q, ideal: ref.ideal, ratio: q / ref.q, steady, tSteady: series.at(-1).t, crestSpread: spread(),
    hCrestUp: s.h[s.idx(S.crest[0], 1)], hRefUp: ref.hUp, books: mb.rel, steps: s.steps, wallSeconds: (Date.now() - t0) / 1000, series };
}

export const TOL = { S: 0.10, L: 0.15 };
export const verdict = (r) => r.steady && Math.abs(r.ratio - 1) <= TOL[r.crest] && Math.abs(r.books) <= 1e-9;

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2), opt = (k) => (args.includes('--' + k) ? args[args.indexOf('--' + k) + 1] : null);
  const dx = +(opt('dx') ?? 1), heads = (opt('heads') ?? '0.02,0.05,0.1,0.2').split(',').map(Number), crests = (opt('crests') ?? 'S,L').split(','), implicit = args.includes('--implicit');
  const out = { written: new Date().toISOString().replace(/[:.]/g, '-'), exp: 'FloodSim/EXP-2026-602', engine: `CPUSolver fp64, node ${process.version}`, dx, implicit, runs: [] };
  for (const crest of crests) for (const H of heads) {
    const r = runCase({ H, crest, dx, implicit }); out.runs.push(r);
    console.log(`${verdict(r) ? 'PASS' : 'FAIL'}  crest ${crest} (${r.Lc} m, n ${r.n})  H ${H.toFixed(2)} m  q ${r.q.toFixed(5)}  ref ${r.ref.toFixed(5)}  ratio ${r.ratio.toFixed(3)}  ideal weir ${r.ideal.toFixed(5)}  ` +
      `h@crest-up ${r.hCrestUp.toFixed(4)} (ref ${r.hRefUp.toFixed(4)})  steady ${r.steady} @${r.tSteady}s  spread ${(100 * r.crestSpread).toFixed(2)} %  books ${r.books.toExponential(1)}  ${r.wallSeconds.toFixed(0)} s`);
  }
  const dir = path.join(here, 'results'); fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `lip-${out.written}-dx${dx}${implicit ? '-implicit' : ''}.json`); fs.writeFileSync(file, JSON.stringify(out)); console.log('wrote', path.relative(process.cwd(), file));
}
