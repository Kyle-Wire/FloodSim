// Bridge face loss sandbox on CPUSolver (CASES.md BR-1 to BR-6; BR-7 is in the GPU suite). Writes results/<time>.json, never
// overwriting. Usage: node benchmarks/physics/bridge/run.mjs [--hours 2]
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CPUSolver } from '../../../src/solver-cpu.js';
import { bridgeLossField } from '../../../src/channels.js';
import { GridRef, fromUTM } from '../../../src/geo.js';
import { CH, channel, handAfflux } from './channel.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), hours = Number(argv[argv.indexOf('--hours') + 1] || 2) || 2;
const only = argv.includes('--only') ? argv[argv.indexOf('--only') + 1].split(',') : null, want = (id) => !only || only.includes(id);
const rows = [], check = (id, name, ok, detail) => { rows.push({ id, name, pass: !!ok, ...detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id} ${name}  ${JSON.stringify(detail)}`); };

/** Step to time t (the solver's own CFL steps, the last one cut to land on t). */
const stepTo = (s, t) => { while (s.t < t - 1e-9) s.step(t - s.t); };

/** Run the channel for T s; level 100 m upstream and speed 50 m upstream averaged over the last 30 min, and the books. */
export function runChannel(Solver, K, T, extra = {}) {
  const ch = channel(K, extra);
  const s = new Solver({ ...ch.opts, ...(extra.implicitFriction ? { implicitFriction: true } : {}) });
  s.setStage(ch.stage); s.rainRate = 1; s.rainField = ch.rainField((i, j) => s.idx(i, j), s.NX * s.NY);
  s.setDepth(ch.depth); s.setVelocity(() => [ch.u0, 0]); s.vol.initial = s.volume();
  const rowMean = (i, f) => { let a = 0; for (let j = 1; j < ch.ny - 1; j++) a += f(s.idx(i, j)); return a / (ch.ny - 2); };
  const iu = ch.at(CH.xb + 100), iv = ch.at(CH.xb + 50);
  let lv = 0, vv = 0, yy = 0, n = 0; const up = [10, 50, 100, 300], at = up.map(m => ch.at(CH.xb + m)), lvs = up.map(() => 0);
  while (s.t < T - 1e-9) { stepTo(s, Math.min(T, s.t + 300));
    if (s.t > T - 1800 - 1e-9) { at.forEach((i, q) => { lvs[q] += rowMean(i, c => s.h[c] + s.z[c]) - CH.S * ch.xOf(i); }); lv += rowMean(iu, q => s.h[q] + s.z[q]) - CH.S * ch.xOf(iu); vv += rowMean(iv, q => Math.abs(s.hu[q]) / s.h[q]); yy += rowMean(iv, q => s.h[q]); n++; } }
  const v = s.vol, books = (v.initial + v.rain - v.outflow - s.volume()) / Math.max(1, v.rain);
  return { level: lv / n, V: vv / n, y: yy / n, books, s, levels: Object.fromEntries(up.map((m, q) => [m, lvs[q] / n])) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const T = hours * 3600, t0 = Date.now();
  // BR-1, BR-3
  const base = want('BR-1') || want('BR-3') ? runChannel(CPUSolver, 0, T) : null;
  for (const K of base ? [0.05, 0.42] : []) {
    const r = runChannel(CPUSolver, K, T), af = r.level - base.level, hand = handAfflux(K, base.V, base.y), ratio = af / hand;
    check('BR-1', `afflux K ${K}`, ratio >= 0.85 && ratio <= 1.15, { afflux: +af.toFixed(4), hand: +hand.toFixed(4), ratio: +ratio.toFixed(3), V: +base.V.toFixed(3), y: +base.y.toFixed(3) });
    rows.push({ id: 'note', name: `afflux K ${K} by distance upstream (reported only)`, ...Object.fromEntries(Object.keys(r.levels).map(m => [`${m} m`, +(r.levels[m] - base.levels[m]).toFixed(4)])), hand: +hand.toFixed(4) });
    if (K === 0.42) check('BR-3', 'books at K 0.42', Math.abs(r.books) <= 1e-4, { books: r.books });
  }
  // BR-2: off is identical (10 min, every run stepped the same way: 300 s chunks as runChannel)
  if (want('BR-2')) { const a = runChannel(CPUSolver, 0, 600).s, ch = channel(0);
    const b = runChannel(CPUSolver, 0, 600, { zeros: true }).s, d = runChannel(CPUSolver, 0, 600, { dryLoss: true }).s;
    const same = (x, y) => ['h', 'hu', 'hv'].every(k => x[k].every((v, q) => Object.is(v, y[k][q])));
    check('BR-2', 'off is bit-identical (none, zeros, dry cells only)', same(a, b) && same(a, d) && b.lossCells.length === 0 && d.lossCells.length === 2 * ch.nx, { zeros: same(a, b), dryOnly: same(a, d) }); }
  // BR-4: still water
  if (want('BR-4')) { const nx = 20, ny = 20, dx = 2, z = new Float64Array(nx * ny), fl = new Float64Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { z[j * nx + i] = 0.2 * Math.sin(i * 0.7) * Math.cos(j * 0.5); if (i === 10) fl[j * nx + i] = 0.42 / (2 * dx); }
    const s = new CPUSolver({ nx, ny, dx, z, manning: 0.03, formLoss: fl }); s.setDepth((x, y, zz) => Math.max(0, 1 - zz));
    let vmax = 0; while (s.t < 1800) { s.step(1800 - s.t); for (let q = 0; q < s.h.length; q++) if (s.h[q] > 1e-6) vmax = Math.max(vmax, Math.hypot(s.hu[q], s.hv[q]) / s.h[q]); }
    check('BR-4', 'still water stays still', vmax < 1e-9, { vmax }); }
  // BR-5: the field sums to K/2 along paths across the deck (perpendicular to the bridge line)
  if (want('BR-5')) { const N = 240, grid = new GridRef({ zone: 18, x0: 0, y0: 0, x1: N, y1: N, dx: 1 }), ll = (x, y) => fromUTM(x, grid.y1 - y, 18), f = { nx: N, ny: N }, K = 0.42;
    let worst = 0; const out = [];
    for (const deg of [0, 30, 45]) for (const F of [1, 2, 4]) {
      const th = deg * Math.PI / 180, ux = Math.cos(th), uy = Math.sin(th), cx = N / 2, cy = N / 2; // the bridge line runs along (ux, uy)
      const fld = bridgeLossField(grid, f, F, [{ line: [ll(cx - 80 * ux, cy - 80 * uy), ll(cx + 80 * ux, cy + 80 * uy)], width: 8 }], K).formLoss, cn = N / F;
      let lo = Infinity, hi = -Infinity, sm = 0, np = 0;
      for (let off = -40; off <= 40; off += 2.3) { // paths along the normal (−uy, ux), offset along the line
        const px = cx + off * ux, py = cy + off * uy; let sum = 0; const ds = 0.05;
        for (let t = -30; t < 30; t += ds) { const x = px - t * uy, y = py + t * ux, I = Math.floor(x / F), J = Math.floor(y / F); if (I >= 0 && J >= 0 && I < cn && J < cn) sum += fld[J * cn + I] * ds; }
        lo = Math.min(lo, sum / (K / 2)); hi = Math.max(hi, sum / (K / 2)); sm += sum / (K / 2); np++;
      }
      worst = Math.max(worst, Math.abs(lo - 1), Math.abs(hi - 1)); out.push({ deg, F, lo: +lo.toFixed(3), hi: +hi.toFixed(3), mean: +(sm / np).toFixed(3) });
    }
    check('BR-5', 'field sums to K/2 across the deck (within 10 %)', worst <= 0.10, { worst: +worst.toFixed(3), cases: out }); }
  // BR-6: refusals (CPU; the GPU's are in the GPU suite)
  if (want('BR-6')) { const ch = channel(0.42); let threw = false; try { new CPUSolver({ ...ch.opts, lts: true }); } catch { threw = true; }
    check('BR-6', 'formLoss with lts throws (CPU)', threw, {}); }
  // implicit form (with F26 implicitFriction): reported, not a pass rule
  if (want('note')) { const r0 = runChannel(CPUSolver, 0, T, { implicitFriction: true }), r = runChannel(CPUSolver, 0.42, T, { implicitFriction: true }), af = r.level - r0.level;
    rows.push({ id: 'note', name: 'K 0.42 with implicitFriction (reported only)', afflux: +af.toFixed(4), hand: +handAfflux(0.42, r0.V, r0.y).toFixed(4) }); console.log('note  implicit', af.toFixed(4)); }
  const commit = (() => { try { return execSync('git rev-parse --short HEAD', { cwd: here }).toString().trim(); } catch { return null; } })();
  const dirty = (() => { try { return execSync('git status --porcelain -- src', { cwd: here }).toString().trim().length > 0; } catch { return null; } })();
  const res = { run: new Date().toISOString(), commit, srcDirty: dirty, hours, only, seconds: Math.round((Date.now() - t0) / 1000), pass: rows.filter(r => r.id !== 'note').every(r => r.pass), rows };
  mkdirSync(join(here, 'results'), { recursive: true });
  const fn = join(here, 'results', res.run.replace(/[:.]/g, '-') + '.json'); if (existsSync(fn)) throw new Error('exists'); writeFileSync(fn, JSON.stringify(res, null, 2));
  console.log(res.pass ? 'ALL PASS' : 'FAILED', fn, `${res.seconds} s`);
  process.exit(res.pass ? 0 : 1);
}
