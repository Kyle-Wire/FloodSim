// Cycle 1 sandbox runner (CANDIDATE.md S0-S7). One process runs the cases asked for and writes
// results/<time>-<cases>.json (never overwriting).
//   node benchmarks/cycles/c1/run.mjs S1,S2 [--candidate]      --candidate: every kept cycle 1 switch on (phase 2, A2)
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CPUSolver } from '../../../src/solver-cpu.js';
import { CURVES, bed1Bankfull, bed3Bankfull, loadBed3, carveChannels } from '../../../src/bathymetry.js';
import { jarrettN, channelN, componentSlope } from '../../../src/roughness.js';
import { steadyCheck, conveyanceEntry } from '../../../src/steady.js';
import { sectionGaugeCells, steadyGaugeCells } from '../../../src/waterlevels.js';
import * as R from './ref.mjs';
import { CH, channel } from '../../physics/bridge/channel.mjs';
import { runChannel } from '../../physics/bridge/run.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), want = new Set((argv[0] || 'S1,S2,S3,S4,S5,S6,S7').split(',')), CAND = argv.includes('--candidate');
const rows = [];
const check = (id, name, ok, detail = {}) => { rows.push({ id, name, pass: !!ok, ...detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id} ${name}  ${JSON.stringify(detail).slice(0, 400)}`); };
const note = (id, name, detail) => { rows.push({ id, name, note: true, ...detail }); console.log(`note  ${id} ${name}  ${JSON.stringify(detail).slice(0, 400)}`); };
const r3 = (v) => +(+v).toFixed(4);
// the refs must not import src/
if (/from ['"][./]*src\//.test(fs.readFileSync(path.join(here, 'ref.mjs'), 'utf8'))) throw new Error('ref.mjs imports src/');

// ------------------------------------------------------------------------------------------------ a generic valley
/**
 * A straight valley falling S toward x = 0 (held edge), sides walled. bedAt(y) → ground above the bed line; nAt(y) → n.
 * Inflow over the last two columns by conveyance at the 1D depth (as edge/run.mjs), or `point` on the centre cell.
 * steps: [[Q, seconds], …] (default [[Q, hours·3600]]); every 300 s `onRead` gets the solver.
 */
function valley({ S, W, Lx, dx, bedAt, nAt, Q, edgeDepth, hours = 4, steps = null, point = false, zExtra = null, solverOpts = {}, onRead = null, start = null, dynamicEntry = false }) {
  const nx = Math.round(Lx / dx), ny = Math.round(W / dx), yOf = (j) => -W / 2 + (j + 0.5) * dx, xOf = (i) => (i + 0.5) * dx;
  const z = new Float64Array(nx * ny), n = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; z[k] = S * xOf(i) + bedAt(yOf(j)) + (zExtra ? zExtra(xOf(i), yOf(j)) : 0); n[k] = nAt(yOf(j)); }
  const s = new CPUSolver({ nx, ny, dx, z, manning: n, bc: { west: 'wall', east: 'wall', south: 'wall', north: 'wall' }, stageCells: [...Array(ny).keys()].map(j => j * nx), ...(CAND ? { formLoss: new Float64Array(nx * ny) } : {}), ...solverOpts }); // A2: F5 out; F3 with no bridge field
  s.setStage(S * xOf(0) + edgeDepth);
  const st = steps ?? [[Q, hours * 3600]], wse0 = start ?? edgeDepth;
  // conveyance shares on the entry columns at the start depth (F7's function in both modes; point = one centre cell)
  const col = [...Array(ny).keys()].map(j => j * nx + nx - 1), w = point ? null : conveyanceEntry(col.map(k => z[k] - S * xOf(nx - 1)), n.filter((_, k) => k % nx === nx - 1), col.map((_, q) => q), wse0);
  s.rainRate = 1; const rf = new Float64Array(s.NX * s.NY); s.rainField = rf;
  const setQ = (q) => { for (let j = 0; j < ny; j++) for (const i of [nx - 2, nx - 1]) rf[s.idx(i, j)] = point ? (j === (ny >> 1) ? q / (2 * dx * dx) : 0) : q * w[j] / (2 * dx * dx); };
  s.setDepth((x, y, zz) => Math.max(0, S * x + wse0 - zz)); s.vol.initial = s.volume();
  let t = 0;
  for (const [q, dur] of st) {
    setQ(q); const t1 = t + dur;
    while (t < t1 - 1e-9) {
      if (dynamicEntry) { // A4: the app's form of F7 (src/inflow.js InflowLinks with entryN): shares by h^(5/3)/n now
        let sm = 0; const d = col.map((k, j) => s.h[s.idx(nx - 1, j)]); d.forEach((h, j) => { if (h > 0) sm += h ** (5 / 3) / n[col[j]]; });
        if (sm > 0) d.forEach((h, j) => { w[j] = h > 0 ? h ** (5 / 3) / n[col[j]] / sm : 0; }); setQ(q);
      }
      const nxt = Math.min(t1, t + (dynamicEntry ? 60 : 300)); while (s.t < nxt - 1e-9) s.step(nxt - s.t); t = s.t; if (!dynamicEntry || Math.abs(t / 300 - Math.round(t / 300)) < 1e-6) onRead && onRead(s, q, t); }
  }
  const at = (x) => Math.round(x / dx - 0.5), jOf = (y) => Math.round((y + W / 2) / dx - 0.5);
  /** mean water surface above the bed line over cells with |y| ≤ half at x */
  const level = (x, half = 0) => { const i = at(x); let a = 0, m = 0; for (let j = 0; j < ny; j++) if (Math.abs(yOf(j)) <= Math.max(half, dx / 2)) { const c = s.idx(i, j); a += s.h[c] + s.z[c] - S * xOf(i); m++; } return a / m; };
  /** flow through the column at x (m³/s, toward x = 0) */
  const flowAt = (x) => { const i = at(x); let a = 0; for (let j = 0; j < ny; j++) a += -s.hu[s.idx(i, j)] * dx; return a; };
  return { s, nx, ny, xOf, yOf, at, jOf, level, flowAt, z, n };
}
// valley() builds its readers after the run; for averaging we need them during it, so make a reader-first variant
function valleyAvg(args, xs, half = 0, lastS = 1800) {
  const T = args.steps ? args.steps.reduce((a, [, d]) => a + d, 0) : (args.hours ?? 4) * 3600, acc = xs.map(() => 0); let m = 0;
  const { S, W, dx } = args, yOf = (j) => -W / 2 + (j + 0.5) * dx, xOf = (i) => (i + 0.5) * dx, ny = Math.round(W / dx);
  const level = (s, x) => { const i = Math.round(x / dx - 0.5); let a = 0, c = 0; for (let j = 0; j < ny; j++) if (Math.abs(yOf(j)) <= Math.max(half, dx / 2)) { const k = s.idx(i, j); a += s.h[k] + s.z[k] - S * xOf(i); c++; } return a / c; };
  const v = valley({ ...args, onRead: (s, q, t) => { args.onRead && args.onRead(s, q, t); if (t > T - lastS - 1e-9) { xs.forEach((x, k) => { acc[k] += level(s, x); }); m++; } } });
  return { v, lv: acc.map(a => a / Math.max(1, m)) };
}

// the edge sandbox's valley (edge/ref.mjs V): b 40, bank 3, fp 310 each side rising 1 in 1,000
const EV = { b: 40, bank: 3, fp: 310, side: 1 / 1000, Lx: 5000 };
const evBed = (fill = 0) => (y) => { const a = Math.abs(y); return a <= EV.b / 2 ? fill : EV.bank + EV.side * (a - EV.b / 2); };
const evN = (nCh, nFp) => (y) => (Math.abs(y) <= EV.b / 2 ? nCh : nFp);
const EW = EV.b + 2 * EV.fp;

// ------------------------------------------------------------------------------------------------ S1 (F1)
if (want.has('S1')) {
  const cOk = Math.abs(CURVES.BED1.w[0] - 2.70 * 1.896) < 1e-12 && Math.abs(CURVES.BED1.d[0] - 0.30 * 2.033) < 1e-12 && CURVES.BED1.w[1] === 0.352 && CURVES.BED1.d[1] === 0.213;
  const lawErr = Math.max(...R.S1A_POINTS.map(([A, q]) => { const a = bed1Bankfull(A, q), b = R.bed1Law(A, q); return Math.max(Math.abs(a.W - b.W), Math.abs(a.D - b.D)); }));
  check('S1a', 'BED1 curve = national × (1.896, 2.033); runoff laws = hand to 1e-12', cOk && lawErr < 1e-12, { curve: cOk, lawErr });
  // S1b: B18b through CURVES.BED1 (the edge harness, 10 m cells, 4 h)
  if (!argv.includes('--skip-s1b')) {
    const node = process.execPath, edge = path.join(here, '../../physics/edge/run.mjs');
    const base = JSON.parse((() => { execSync(`${node} ${edge} B1 --dx 10 --hours 4`, { stdio: 'ignore' }); return fs.readFileSync(path.join(here, '../../physics/edge/raw/B1.json'), 'utf8'); })());
    const b5 = JSON.parse((() => { execSync(`${node} ${edge} B5 --dx 10 --hours 4`, { stdio: 'ignore' }); return fs.readFileSync(path.join(here, '../../physics/edge/raw/B5.json'), 'utf8'); })());
    const b18 = JSON.parse((() => { execSync(`${node} ${edge} B18b --dx 10 --hours 4`, { stdio: 'ignore' }); return fs.readFileSync(path.join(here, '../../physics/edge/raw/B18b.json'), 'utf8'); })());
    const xs = base.xs, close = xs.map((x, q) => (b5.ws_above_bedline[q] - b18.ws_above_bedline[q]) / (b5.ws_above_bedline[q] - base.ws_above_bedline[q]));
    const inRange = xs.map((x, q) => x >= 500 && x <= 3000 ? close[q] : null).filter(v => v != null);
    check('S1b', 'BED-1 carve closes ≥ 70 % of the hidden-channel bias (x 500-3,000 m)', inRange.every(c => c >= 0.70), { xs, true: base.ws_above_bedline, hidden: b5.ws_above_bedline, carved: b18.ws_above_bedline, closed: close.map(r3), carve: b18.carve_result });
  }
  // S1c: narrow stream, 12 m parabolic channel, 1.5 m mean depth, hidden below the flight-day water, 2 m cells
  {
    // --bed3 lat,lon,alt: the same case with BED-3 (src/bed3.js) sizing the carve at that place (BED-3b); the case was built
    // for BED-1's law, so the law's 10 % match is reported, not required; the level rule is the same
    const B3 = (() => { const i = argv.indexOf('--bed3'); return i >= 0 ? argv[i + 1].split(',').map(Number) : null; })();
    if (B3) await loadBed3();
    const lawAt = (a, q) => (B3 ? bed3Bankfull(a, q, B3[0], B3[1], B3[2]) : bed1Bankfull(a, q));
    const Wc = 12, Dm = 1.5, Dc = 1.5 * Dm, S = 0.002, Wv = 200, sideFp = 1 / 500, nCh = 0.035, nFp = 0.06, dx = 2, Lx = 1500, hidden = 0.75;
    const trueBed = (y) => { const a = Math.abs(y); return a <= Wc / 2 ? Dc - Dc * (1 - (2 * a / Wc) ** 2) : Dc + sideFp * (a - Wc / 2); }; // banks at Dc above the thalweg line
    const nAt = (y) => (Math.abs(y) <= Wc / 2 ? nCh : nFp);
    const strips = (bedFn) => { const out = []; for (let y = -Wv / 2 + 0.25; y < Wv / 2; y += 0.5) out.push({ z: bedFn(y), n: nAt(y), w: 0.5 }); return out; };
    const chOnly = []; for (let y = -Wc / 2 + 0.05; y < Wc / 2; y += 0.1) chOnly.push({ z: trueBed(y), n: nCh, w: 0.1 });
    const Qbf = R.hyd(chOnly, Dc).K * Math.sqrt(S), Q = 1.5 * Qbf;
    // the area for which bed1Bankfull gives W and D nearest 12 m and 1.5 m with Q2 = Qbf
    let A = 1, be = Infinity; for (let a = 1; a < 3000; a *= 1.001) { const b = bed1Bankfull(a, Qbf), e = Math.abs(Math.log(b.W / Wc)) + Math.abs(Math.log(b.D / Dm)); if (e < be) { be = e; A = a; } }
    const law = lawAt(A, Qbf), within = Math.abs(law.W / Wc - 1) <= 0.10 && Math.abs(law.D / Dm - 1) <= 0.10;
    const hiddenBed = (y) => (Math.abs(y) <= Wc / 2 ? Math.max(trueBed(y), Dc - hidden) : trueBed(y)); // flattened at the flight-day water
    const yTrue = R.normalDepth(strips(trueBed), Q, S);
    // the carve on the 2 m grid, from FloodSim's own carveChannels with the law
    const ny = Math.round(Wv / dx), nxg = Math.round(Lx / dx), yOf = (j) => -Wv / 2 + (j + 0.5) * dx, xOf = (i) => (i + 0.5) * dx;
    const zH = new Float64Array(nxg * ny), water = new Uint8Array(nxg * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nxg; i++) { const k = j * nxg + i; zH[k] = S * xOf(i) + hiddenBed(yOf(j)); if (Math.abs(yOf(j)) <= Wc / 2 && hiddenBed(yOf(j)) === Dc - hidden) water[k] = 1; }
    const cv = carveChannels(zH, nxg, ny, dx, water, { areaAt: () => A, bankfullAt: (c) => lawAt(c.areaKm2, Qbf) });
    const dzC = cv.dz, carvedRel = (j) => zH[j * nxg + (nxg >> 1)] - dzC[j * nxg + (nxg >> 1)] - S * xOf(nxg >> 1);
    const gridSec = (rel) => { const out = []; for (let j = 0; j < ny; j++) out.push({ z: rel(j), n: nAt(yOf(j)), w: dx }); return out; };
    const yCarvedGrid = R.normalDepth(gridSec(carvedRel), Q, S), yHiddenGrid = R.normalDepth(gridSec((j) => hiddenBed(yOf(j))), Q, S);
    const run = (zExtra, edgeD) => valleyAvg({ S, W: Wv, Lx, dx, bedAt: hiddenBed, nAt, Q, edgeDepth: edgeD, hours: 1.5, zExtra }, [750, 1000], Wc / 2 - 1).lv;
    const cellDz = (x, y) => { const i = Math.round(x / dx - 0.5), j = Math.round((y + Wv / 2) / dx - 0.5); return -dzC[j * nxg + i]; };
    const lvH = run(null, yHiddenGrid), lvC = run(cellDz, yCarvedGrid);
    const errC = lvC.map(v => v - yTrue), errH = lvH.map(v => v - yTrue);
    check(B3 ? `S1c-BED3 at ${B3.join(',')}` : 'S1c', 'narrow stream: carved within 0.10 m of the true channel, uncarved > 0.10 m high', (B3 || within) && errC.every(e => Math.abs(e) <= 0.10) && errH.every(e => e > 0.10),
      { A: r3(A), Qbf: r3(Qbf), law: { W: r3(law.W), D: r3(law.D) }, lawWithin10: within, yTrue: r3(yTrue), carved: lvC.map(r3), hidden: lvH.map(r3), errCarved: errC.map(r3), errHidden: errH.map(r3), carve: cv.comps.map(c => ({ W: r3(c.W), D: r3(c.D), bank: r3(c.bank), dc: r3(c.dc) })) });
  }
}

// ------------------------------------------------------------------------------------------------ S2 (F2)
if (want.has('S2')) {
  const err = Math.max(...R.S2A_TABLE.map(([S, Rr, nn]) => Math.abs(jarrettN(S, Rr) - nn)));
  const ruleOk = channelN(0.001, 1) === 0.035 && channelN(0.01, 1) === Math.max(0.030, R.jarrett(0.01, 1)) && channelN(0.0025, 4) === Math.max(0.030, R.jarrett(0.0025, 4));
  check('S2a', 'jarrettN = hand table to 1e-12; rule max(0.030, J) above S 0.002 else 0.035', err < 1e-12 && ruleOk, { err, ruleOk });
  // S2b: a meandering flattened band falling 1 in 300 with 1 cm steps, and a lake
  { const nx = 400, ny = 200, dx = 5, z = new Float64Array(nx * ny).fill(50), cells = [];
    for (let i = 0; i < nx; i++) { const jc = 100 + 40 * Math.sin(i / 40); for (let j = Math.round(jc - 3); j <= Math.round(jc + 3); j++) { const k = j * nx + i; cells.push(k); } }
    // distance along the meander from i = 0, and the 1 cm-stepped surface on it
    const s = new Float64Array(nx); for (let i = 1; i < nx; i++) s[i] = s[i - 1] + dx * Math.hypot(1, 40 / 40 * Math.cos(i / 40));
    for (const k of cells) z[k] = Math.floor((s[k % nx] / 300) * 100) / 100;
    const sl = componentSlope(z, nx, ny, dx, [...new Set(cells)]);
    const lake = []; for (let j = 10; j < 60; j++) for (let i = 10; i < 80; i++) lake.push(j * nx + i);
    const zl = new Float64Array(nx * ny).fill(12.3); const sl2 = componentSlope(zl, nx, ny, dx, lake);
    check('S2b', 'componentSlope within 5 % of 1/300 on a meander; < 1e-4 on a lake', Math.abs(sl * 300 - 1) <= 0.05 && sl2 < 1e-4, { slope: sl, ratio: r3(sl * 300), lake: sl2 }); }
  // S2c: B1 valley at S 0.01 and 0.02, channel n from jarrettN at the 1D hydraulic radius
  for (const S of (process.env.S2C_SLOPES || "0.01,0.02").split(",").map(Number)) {
    let nC = 0.035; for (let it = 0; it < 30; it++) { const sec = R.valleySection({ nCh: nC, nFp: 0.06 }), d = R.normalDepth(sec, 600, S), h = R.hyd(sec.filter(x => x.n === nC || Math.abs(x.z) < 1e-9), d); nC = channelN(S, h.A / 40); }
    const sec = R.valleySection({ nCh: nC, nFp: 0.06 }), yn = R.normalDepth(sec, 600, S);
    const xs = [500, 1000, 2000, 3000], { lv } = valleyAvg({ S, W: EW, Lx: EV.Lx, dx: 10, bedAt: evBed(), nAt: evN(nC, 0.06), Q: 600, edgeDepth: yn, hours: 2 }, xs, EV.b / 2 - 5);
    const dCh = yn, V = 600 / R.hyd(sec, yn).A, Fr = V / Math.sqrt(9.81 * dCh);
    const ok = lv.every(l => Math.abs(l - yn) <= Math.max(0.05, 0.02 * yn));
    check('S2c', `S ${S}: 2D within 2 % (or 5 cm) of 1D normal depth with Jarrett n ${nC.toFixed(4)}`, ok, { S, n: r3(nC), yn: r3(yn), levels: lv.map(r3), Fr_mean_section: r3(Fr) });
  }
}

// ------------------------------------------------------------------------------------------------ S3 (F3)
if (want.has('S3')) {
  const T = 2 * 3600, base = runChannel(CPUSolver, 0, T), ups = [10, 50, 100, 300];
  const ch0 = channel(0), d0 = ch0.yn, x0 = ch0.xOf(0);
  // the 1D reference from the held level at the first cell centre; distances from there
  const prof = (K) => R.bridgeProfile({ B: CH.B, S: CH.S, n: CH.n0, Q: CH.Q, d0, L: 1400, xb: CH.xb - x0, K, dx: 0.5 });
  const p0 = prof(0);
  for (const K of [0.05, 0.42]) {
    const r = runChannel(CPUSolver, K, T), pK = prof(K);
    const at = (p, m) => p.get(Math.round((CH.xb - x0 + m) * 1000) / 1000) ?? p.get(Math.round((CH.xb - x0 + m) * 2) / 2);
    const two = ups.map(m => r.levels[m] - base.levels[m]), one = ups.map(m => at(pK, m) - at(p0, m)), ratio = two.map((v, q) => v / one[q]);
    const ok = [1, 2].every(q => Math.abs(ratio[q] - 1) <= 0.10);
    check('S3a', `K ${K}: 2D afflux within 10 % of the 1D profile with the loss at 50 and 100 m`, ok, { ups, afflux2D: two.map(r3), afflux1D: one.map(r3), ratio: ratio.map(r3), formula: r3(R.formulaAfflux(K, base.V, base.y)) });
    if (K === 0.05) { const f = R.formulaAfflux(K, base.V, base.y), rr = one[0] / f; check('S3b', '1D reference = K V²/2g/(1 − Fr²) within 5 % at 10 m (K 0.05)', Math.abs(rr - 1) <= 0.05, { oneD: r3(one[0]), formula: r3(f), ratio: r3(rr) }); }
  }
}

// ------------------------------------------------------------------------------------------------ S4 (F4)
if (want.has('S4')) {
  { const { series, etaInf } = R.plantedSeries(); let bad = 0, first = null, fitErr = null;
    for (let q = 12; q < series.length; q++) { const c = steadyCheck(series.slice(0, q + 1)); if (c.steady) { if (first == null) { first = series[q].t; fitErr = c.etaInf - etaInf; } if (Math.abs(series[q].eta - etaInf) > 0.005 + 0.002) bad++; } }
    // the rule: η∞ within 5 mm when declared, never declared while |η∞ − η| > 5 mm (η true, noise-free: etaInf − a e^(−t/τ))
    let wrong = 0; for (let q = 12; q < series.length; q++) { const c = steadyCheck(series.slice(0, q + 1)), truth = etaInf - 0.3 * Math.exp(-series[q].t / 2400); if (c.steady && Math.abs(truth - etaInf) > 0.005) wrong++; }
    check('S4a', 'planted exponential: η∞ within 5 mm; never steady while > 5 mm off', first != null && Math.abs(fitErr) <= 0.005 && wrong === 0, { firstSteady_h: first && r3(first / 3600), fitErr: fitErr && r3(fitErr), wrong, bad }); }
  // S4b: B1 valley + floodplain hollows, steps 600 → 300 → 150, 24 h each; gauge at x 2,500
  const hollowsFor = (share) => { // pits 100 m × 60 m, 0.75 m deep, on both floodplains, spaced to cover `share` of the floodplain
    const pit = 100 * 60, fpA = 2 * EV.fp * EV.Lx, nPit = Math.round(share * fpA / pit), perSide = Math.ceil(nPit / 2), cols = Math.ceil(perSide / 3), pitsAt = [];
    for (let q = 0; q < nPit; q++) { const side = q % 2 ? 1 : -1, m = q >> 1, c = m % cols, r = Math.floor(m / cols); pitsAt.push({ x0: 200 + c * (4600 / cols), y0: side * (EV.b / 2 + 40 + r * 90), side }); }
    return (x, y) => { for (const p of pitsAt) if (x >= p.x0 && x < p.x0 + 100 && (p.side > 0 ? y >= p.y0 && y < p.y0 + 60 : y <= p.y0 && y > p.y0 - 60)) return -0.75; return 0; };
  };
  const shares = (process.env.S4_SHARES || '0.05,0.15,0.30').split(',').map(Number), H = Number(process.env.S4_HOURS || 24) * 3600, Qs = [600, 300, 150];
  const res = [];
  for (const share of shares) {
    const sec = R.valleySection({ nCh: 0.035, nFp: 0.06 }), yn600 = R.normalDepth(sec, 600, 1 / 2000);
    const series = Qs.map(() => []); let qi = 0, tStep = 0, vref = null;
    const v = valley({ S: 1 / 2000, W: EW, Lx: EV.Lx, dx: 10, bedAt: evBed(), nAt: evN(0.035, 0.06), Q: 600, edgeDepth: yn600, steps: Qs.map(q => [q, H]), zExtra: hollowsFor(share),
      onRead: (s, q, t) => { qi = Math.min(2, Math.floor((t - 1e-6) / H)); tStep = t - qi * H;
        // read the gauge (channel centre at x 2,500) and the flow through its column
        const i = Math.round(2500 / 10 - 0.5), ny = s.ny; let a = 0, m = 0, fl = 0; for (let j = 0; j < ny; j++) { const c = s.idx(i, j), y = -EW / 2 + (j + 0.5) * 10; fl += -s.hu[c] * 10; if (Math.abs(y) <= 15) { a += s.h[c] + s.z[c] - (1 / 2000) * (i + 0.5) * 10; m++; } }
        series[qi].push({ t: tStep, eta: a / m, qin: Qs[qi], qg: fl }); } });
    void vref; void v;
    for (let k = 0; k < 3; k++) {
      const se = series[k], truth = se.at(-1).eta, secK = R.normalDepth(sec, Qs[k], 1 / 2000), Vm = Qs[k] / R.hyd(sec, secK).A, hold6 = 6 * EV.Lx / Vm;
      let newT = null, newErr = null, wrongNew = 0, rt2T = null, rt2Err = null;
      for (let q = 1; q < se.length; q++) {
        const c = steadyCheck(se.slice(0, q + 1)), err = se[q].eta - truth;
        if (c.steady && Math.abs(err) > 0.005) wrongNew++;
        if (c.steady && newT == null) { newT = se[q].t; newErr = err; }
        if (rt2T == null && q >= 2 && Math.abs(se[q].eta - se[q - 2].eta) < 0.001 && Math.abs(se[q].qin - se[q].qg) / se[q].qin < 0.01 && Math.abs(se[q - 1].qin - se[q - 1].qg) / se[q - 1].qin < 0.01) { rt2T = se[q].t; rt2Err = err; }
      }
      const q6 = se.find(r => r.t >= hold6), rt3Err = q6 ? q6.eta - truth : null;
      res.push({ share, Q: Qs[k], truth: r3(truth), newT_h: newT && r3(newT / 3600), newErr: newErr && r3(newErr), wrongNew, rt3Hold_h: r3(hold6 / 3600), rt3Err: rt3Err && r3(rt3Err), rt2T_h: rt2T && r3(rt2T / 3600), rt2Err: rt2Err && r3(rt2Err), within15x: newT != null && newT <= 1.5 * hold6 });
    }
  }
  const neverWrong = res.every(r => r.wrongNew === 0), fast = res.filter(r => r.within15x).length;
  check('S4b', 'never steady while > 5 mm from the 24 h level; within 1.5 × RT-3 hold in ≥ 6 of 9', neverWrong && fast >= Math.min(6, Math.round(6 * res.length / 9)), { fast, of: res.length, cases: res });
}

// ------------------------------------------------------------------------------------------------ S5 (F5)
function walledChannel({ W, dx, S = 0.002, n = 0.035, Q, wall, L = 2000, minutes = 50 }) {
  const pad = 2 * dx, ny = Math.ceil((W + 2 * pad) / dx), nx = Math.round(L / dx), y0 = (ny * dx - W) / 2, z = new Float64Array(nx * ny);
  let ncell = 0; const isCh = (j) => { const yc = (j + 0.5) * dx; return yc > y0 && yc < y0 + W; };
  for (let j = 0; j < ny; j++) { if (isCh(j)) ncell++; for (let i = 0; i < nx; i++) z[j * nx + i] = S * (i + 0.5) * dx + (isCh(j) ? 0 : 4); }
  const Wm = ncell * dx, hHand = R.walledDepth(W, Q, S, n), chJ = [...Array(ny).keys()].filter(isCh);
  const s = new CPUSolver({ nx, ny, dx, z, manning: n, bc: { west: 'wall', east: 'wall', south: 'wall', north: 'wall' }, stageCells: chJ.map(j => j * nx), ...(wall ? { wallFriction: true } : {}) });
  s.setStage(S * 0.5 * dx + hHand); s.setDepth((x, y, zz) => Math.max(0, S * x + hHand - zz) * (zz < S * x + 3 ? 1 : 0));
  s.rainRate = 1; s.rainField = new Float64Array(s.NX * s.NY); for (const j of chJ) for (const i of [nx - 2, nx - 1]) s.rainField[s.idx(i, j)] = Q / chJ.length / (2 * dx * dx);
  const T = minutes * 60; let acc = 0, m = 0;
  while (s.t < T - 1e-9) { const nxt = Math.min(T, s.t + 120); while (s.t < nxt - 1e-9) s.step(nxt - s.t);
    if (s.t > T - 900 - 1e-9) { for (let i = Math.round(1300 / dx); i < Math.round(1800 / dx); i++) for (const j of chJ) { acc += s.h[s.idx(i, j)]; m++; } } }
  return { Wm, h: acc / m, hHand, cells: Wm / dx };
}
if (want.has('S5')) {
  const Ws = process.env.S5_W ? process.env.S5_W.split(',').map(Number) : [6, 10, 20, 40], cases = []; for (const W of Ws) for (const dx of [1, 2, 4]) if (W / dx >= 3) cases.push({ W, dx });
  const out = [];
  for (const { W, dx } of cases) {
    const S = 0.002, n = 0.035, Q = (() => { const h = 1.5, A = W * h, Rr = A / (W + 2 * h); return A * Rr ** (2 / 3) * Math.sqrt(S) / n; })();
    const on = walledChannel({ W, dx, Q, wall: true }), off = walledChannel({ W, dx, Q, wall: false });
    const eOn = on.h / on.hHand - 1, eOff = off.h / off.hHand - 1, f27 = R.f27(off.Wm, W, off.hHand), lnOff = Math.log(off.h / off.hHand);
    out.push({ W, dx, cells: on.cells, hand: r3(on.hHand), on: r3(on.h), off: r3(off.h), errOn: r3(eOn), errOff: r3(eOff), f27: r3(f27), lnOff: r3(lnOff) });
    console.log(`S5 W ${W} dx ${dx}: hand ${on.hHand.toFixed(3)} on ${on.h.toFixed(3)} (${(eOn * 100).toFixed(1)} %) off ${off.h.toFixed(3)} (${(eOff * 100).toFixed(1)} %) F27 ${f27.toFixed(3)} vs ${lnOff.toFixed(3)}`);
  }
  check('S5a', 'walls on: every case within 5 % of Manning with R = A/P, and closer than off', out.every(o => Math.abs(o.errOn) <= 0.05 && Math.abs(o.errOn) < Math.abs(o.errOff)), { cases: out });
  check('S5b', 'walls off: F27 formula within 0.03 in ln depth', out.every(o => Math.abs(o.lnOff - o.f27) <= 0.03), { worst: r3(Math.max(...out.map(o => Math.abs(o.lnOff - o.f27)))) });
  if (!process.env.S5_W || process.env.S5_REST) {
  // S5c: gentle ground: the B1 valley with and without the term, channel level moves < 1 %
  { const sec = R.valleySection({ nCh: 0.035, nFp: 0.06 }), yn = R.normalDepth(sec, 600, 1 / 2000), xs = [1000, 2000, 3000];
    const a = valleyAvg({ S: 1 / 2000, W: EW, Lx: EV.Lx, dx: 10, bedAt: evBed(), nAt: evN(0.035, 0.06), Q: 600, edgeDepth: yn, hours: 2, solverOpts: { wallFriction: false } }, xs, 15).lv;
    const b = valleyAvg({ S: 1 / 2000, W: EW, Lx: EV.Lx, dx: 10, bedAt: evBed(), nAt: evN(0.035, 0.06), Q: 600, edgeDepth: yn, hours: 2, solverOpts: { wallFriction: true } }, xs, 15).lv;
    const rel = a.map((v, q) => Math.abs(b[q] - v) / v);
    check('S5c', 'gentle valley (10 m cells): channel level moves < 1 %', rel.every(r => r < 0.01), { off: a.map(r3), on: b.map(r3), rel: rel.map(r3) }); }
  // S5d: still water (BR-4's basin) with the term on
  { const nx = 20, ny = 20, dx = 2, z = new Float64Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = 0.2 * Math.sin(i * 0.7) * Math.cos(j * 0.5) + (i === 10 && j < 15 ? 3 : 0);
    const s = new CPUSolver({ nx, ny, dx, z, manning: 0.03, wallFriction: true }); s.setDepth((x, y, zz) => Math.max(0, 1 - zz));
    let vmax = 0; while (s.t < 1800) { s.step(1800 - s.t); for (let q = 0; q < s.h.length; q++) if (s.h[q] > 1e-6) vmax = Math.max(vmax, Math.hypot(s.hu[q], s.hv[q]) / s.h[q]); }
    check('S5d', 'still water stays still with the term on', vmax < 1e-9, { vmax, wallCells: s.wallCells.length }); }
  }
}

// ------------------------------------------------------------------------------------------------ S6 (F6)
if (want.has('S6')) {
  // a 2 m grid, 300 × 200 cells: a 20 m channel bending around (0, 0)-ish; water surface with a 2 % cross-slope at the bend
  const nx = 300, ny = 200, z = new Float64Array(nx * ny), h = new Float64Array(nx * ny), stem = [];
  const cy = (i) => 100 + 30 * Math.sin(i / 60);                // channel centre line (cells)
  for (let i = 0; i < nx; i += 5) stem.push([i, cy(i)]);
  const centreLevel = (i) => 10 + 0.001 * i * 2;                  // the 1D level along the channel
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, off = (j + 0.5 - cy(i + 0.5)) * 2;       // metres across from the centre line
    const inCh = Math.abs(off) <= 10, cross = 0.02 * off * Math.cos(i / 60); // superelevation: up to 2 % across the bend
    z[k] = inCh ? centreLevel(i) - 2 : centreLevel(i) + 0.5 + Math.abs(off) * 0.01; h[k] = inCh ? Math.max(0, centreLevel(i) + cross - z[k]) : 0;
  }
  // a bridge deck 6 cells wide across the channel near the gauge: dry deck cells
  const bi = 152; for (let j = 0; j < ny; j++) for (const i of [bi, bi + 1, bi + 2]) { const k = j * nx + i; if (h[k] > 0 && j % 4 === 0) { h[k] = 0; z[k] += 5; } } // piers: every 4th cell dry
  const g = { nx, ny, z }, cases = [];
  const gi = 150, gj = Math.round(cy(150) + 37.5 + 0.5); // the gauge on a dry terrace 75 m off the channel centre
  for (const [name, gc] of [['terrace 75 m', [gi, gj]], ['01608000 shape (60 m off the line)', [120, Math.round(cy(120) - 30)]], ['11372000 shape (set back 45 m)', [200, Math.round(cy(200) + 22.5)]]]) {
    const r = sectionGaugeCells(g, h, stem, gc, { halfAlong: 5 }), want1D = centreLevel(Math.round(r?.at?.[0] ?? gc[0]));
    const dryIn = r ? r.cells.filter(k => h[k] <= 0.1).length : -1;
    // the old reader: water mask = h > 0 at build time (the mapped line's cells), r 30, r50 25 cells
    const water = Uint8Array.from(h, v => (v > 0 ? 1 : 0)), cc = { nx, ny, z, mask: new Uint8Array(nx * ny).fill(1) }, k0 = gc[1] * nx + gc[0];
    const old = steadyGaugeCells(cc, water, k0, 30, 25), oldDry = old.filter(k => h[k] <= 0.1).length, oldLv = old.filter(k => h[k] > 0.1).map(k => z[k] + h[k]).sort((a, b) => a - b);
    cases.push({ name, level: r && r3(r.level), oneD: r3(want1D), err: r && r3(r.level - want1D), spread: r && r3(r.spread), cells: r?.cells.length, dryIn, oldCells: old.length, oldDry, oldLevel: oldLv.length ? r3(oldLv[oldLv.length >> 1]) : null });
  }
  const a = cases[0];
  check('S6a', 'terrace gauge 75 m off, bend cross-slope, bridge: level within 0.01 m of the 1D centre, no dry cell', a.err != null && Math.abs(a.err) <= 0.01 && a.dryIn === 0, a);
  check('S6b', 'RT-2 fault shapes (01608000, 11372000): channel cells, no dry cell', cases.slice(1).every(c => c.cells > 0 && c.dryIn === 0), { cases: cases.slice(1) });
}

// ------------------------------------------------------------------------------------------------ S7 (F7)
if (want.has('S7')) {
  const sec = R.valleySection({ nCh: 0.035, nFp: 0.06 }), yn = R.normalDepth(sec, 600, 1 / 2000), xs = [4400, 4500, 4600, 4700, 4800];
  const base = { S: 1 / 2000, W: EW, dx: 10, bedAt: evBed(), nAt: evN(0.035, 0.06), Q: 600, edgeDepth: yn, hours: 3 };
  const a = valleyAvg({ ...base, Lx: 5000, point: true }, xs, 15).lv, b = valleyAvg({ ...base, Lx: 5000 }, xs, 15).lv;
  const c = valleyAvg({ ...base, Lx: 8000 }, xs, 15).lv; // 3 km longer: the same x is 3.3 km below the entry
  if (process.env.S7B) { // A4: the app's dynamic shares (every 60 s from the depth now) against the same long valley
    const d = valleyAvg({ ...base, Lx: 5000, dynamicEntry: true }, xs, 15).lv, dErr = d.map((v, q) => v - c[q]);
    check('S7b', 'dynamic conveyance entry (app form): within 0.01 m of the long-valley level 300 m below the entry', Math.abs(dErr[xs.indexOf(4700)]) <= 0.01, { xs, dynamic: d.map(r3), long: c.map(r3), errDynamic: dErr.map(r3) });
  }
  const bErr = b.map((v, q) => v - c[q]), aErr = a.map((v, q) => v - c[q]), q300 = xs.indexOf(4700);
  const firstA = xs.slice().reverse().find((x, q) => Math.abs(aErr[xs.length - 1 - q]) <= 0.01);
  check('S7', 'conveyance entry: within 0.01 m of the long-valley level 300 m below the entry', Math.abs(bErr[q300]) <= 0.01, { xs, point: a.map(r3), conveyance: b.map(r3), long: c.map(r3), errConveyance: bErr.map(r3), errPoint: aErr.map(r3), pointWithin1cmFrom_m: firstA ? 5000 - firstA : null });
}

// ------------------------------------------------------------------------------------------------ S8 (phase 2, A2)
// Every kept switch together on one stream: hidden channel carved by the BED-1 law (F1), channel n by Jarrett from the
// carved section's slope (F2), conveyance entry (F7), steady by the balance fit (F4), gauge read on the section (F6).
if (want.has('S8')) {
  const Wc = 12, Dm = 1.5, Dc = 1.5 * Dm, S = 0.005, Wv = 200, sideFp = 1 / 500, nFp = 0.06, dx = 2, Lx = 1500, hidden = 0.75, hours = Number(process.env.S8_HOURS || 2.5);
  const trueBed = (y) => { const a = Math.abs(y); return a <= Wc / 2 ? Dc - Dc * (1 - (2 * a / Wc) ** 2) : Dc + sideFp * (a - Wc / 2); };
  const hiddenBed = (y) => (Math.abs(y) <= Wc / 2 ? Math.max(trueBed(y), Dc - hidden) : trueBed(y));
  const chOnly = (bed, n) => { const o = []; for (let y = -Wc / 2 + 0.05; y < Wc / 2; y += 0.1) o.push({ z: bed(y), n, w: 0.1 }); return o; };
  const strips = (bed, nCh) => { const o = []; for (let y = -Wv / 2 + 0.25; y < Wv / 2; y += 0.5) o.push({ z: bed(y), n: Math.abs(y) <= Wc / 2 ? nCh : nFp, w: 0.5 }); return o; };
  // truth: the true channel, n by the same Jarrett rule at its own hydraulic radius
  const Qbf = R.hyd(chOnly(trueBed, 0.035), Dc).K * Math.sqrt(S), Q = 1.5 * Qbf;
  let nT = 0.035; for (let it = 0; it < 30; it++) { const y = R.normalDepth(strips(trueBed, nT), Q, S), h = R.hyd(chOnly(trueBed, nT), Math.min(y, Dc)); nT = channelN(S, h.A / Wc); }
  const yTrue = R.normalDepth(strips(trueBed, nT), Q, S);
  let A = 1, be = Infinity; for (let a = 1; a < 3000; a *= 1.001) { const b = bed1Bankfull(a, Qbf), e = Math.abs(Math.log(b.W / Wc)) + Math.abs(Math.log(b.D / Dm)); if (e < be) { be = e; A = a; } }
  // the candidate's build: carve (F1), slope + Jarrett n on the carved water (F2)
  const ny = Math.round(Wv / dx), nxg = Math.round(Lx / dx), yOf = (j) => -Wv / 2 + (j + 0.5) * dx, xOf = (i) => (i + 0.5) * dx;
  const zH = new Float64Array(nxg * ny), water = new Uint8Array(nxg * ny), wCells = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nxg; i++) { const k = j * nxg + i; zH[k] = S * xOf(i) + hiddenBed(yOf(j)); if (Math.abs(yOf(j)) <= Wc / 2 && hiddenBed(yOf(j)) === Dc - hidden) { water[k] = 1; wCells.push(k); } }
  const cv = carveChannels(zH, nxg, ny, dx, water, { areaAt: () => A, bankfullAt: (c) => lawAt(c.areaKm2, Qbf) });
  const zC = zH.map((v, k) => v - cv.dz[k]), slope = componentSlope(zC, nxg, ny, dx, wCells);
  const mid = nxg >> 1, carvedRel = (j) => zC[j * nxg + mid] - S * xOf(mid), gridSec = (nCh) => [...Array(ny).keys()].map(j => ({ z: carvedRel(j), n: Math.abs(yOf(j)) <= Wc / 2 ? nCh : nFp, w: dx }));
  let nC = 0.035; for (let it = 0; it < 30; it++) { const sec = gridSec(nC), y = R.normalDepth(sec, Q, S), h = R.hyd(sec.filter(c => c.n === nC), y); nC = channelN(slope, h.A / Wc); }
  const yCarved = R.normalDepth(gridSec(nC), Q, S);
  // the run: conveyance entry, gauge series every 300 s at x 750 (a floodplain gauge 30 m off the channel)
  const gI = Math.round(750 / dx - 0.5), gJ = Math.round((30 + Wv / 2) / dx - 0.5), stem = []; for (let i = 0; i < nxg; i += 5) stem.push([i, ny / 2 - 0.5]);
  const series = []; let sec = null, steadyAt = null, fitAt = null;
  const interiorH = (s) => { const h = new Float64Array(nxg * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nxg; i++) h[j * nxg + i] = s.h[s.idx(i, j)]; return h; };
  const { level, s: sv } = valley({ S, W: Wv, Lx, dx, bedAt: hiddenBed, nAt: (y) => (Math.abs(y) <= Wc / 2 ? nC : nFp), Q, edgeDepth: yCarved, hours,
    zExtra: (x, y) => -cv.dz[Math.round((y + Wv / 2) / dx - 0.5) * nxg + Math.round(x / dx - 0.5)],
    onRead: (s, q, t) => { const h = interiorH(s), r = sectionGaugeCells({ nx: nxg, ny, z: zC }, h, stem, [gI, gJ], { halfAlong: 5 });
      let qg = 0; for (let j = 0; j < ny; j++) qg += -s.hu[s.idx(gI, j)] * dx;
      series.push({ t, eta: r ? r.level : NaN, qin: q, qg }); const c = steadyCheck(series); if (c.steady && steadyAt == null) { steadyAt = t; fitAt = c.etaInf; } sec = r; } });
  const end = series.at(-1).eta, wantLv = S * xOf(gI) + yTrue, centre = level(xOf(gI), Wc / 2 - 1) + S * xOf(gI);
  const dry = sec ? sec.cells.filter(k => sv.h[sv.idx(k % nxg, (k / nxg) | 0)] <= 0.1).length : -1;
  const ok = steadyAt != null && Math.abs(fitAt - end) <= 0.01 && Math.abs(end - wantLv) <= 0.10 && Math.abs(end - centre) <= 0.01 && dry === 0;
  check('S8', 'all kept switches on one stream: section level within 0.10 m of the true channel (Jarrett n), steady fit within 1 cm of the end, reader = centre within 1 cm', ok,
    { A: r3(A), Qbf: r3(Qbf), Q: r3(Q), nTrue: r3(nT), nCarved: r3(nC), slope: +slope.toFixed(6), yTrue: r3(yTrue), yCarved1D: r3(yCarved), yHidden1D_n035: r3(R.normalDepth(strips(hiddenBed, 0.035), Q, S)),
      end: r3(end - S * xOf(gI)), err: r3(end - wantLv), centreMinusReader: r3(centre - end), steadyAt_h: steadyAt && r3(steadyAt / 3600), fitMinusEnd: fitAt != null ? r3(fitAt - end) : null, dryInSection: dry, sectionCells: sec?.cells.length, balance: r3(Math.abs(series.at(-1).qg - Q) / Q) });
}

// ------------------------------------------------------------------------------------------------ write
const commit = (() => { try { return execSync('git rev-parse --short HEAD', { cwd: here }).toString().trim(); } catch { return null; } })();
const dirty = (() => { try { return execSync('git status --porcelain -- src', { cwd: here }).toString().trim().length > 0; } catch { return null; } })();
const res = { run: new Date().toISOString(), commit, srcDirty: dirty, cases: [...want], candidate: CAND, pass: rows.filter(r => !r.note).every(r => r.pass), rows };
fs.mkdirSync(path.join(here, 'results'), { recursive: true });
const fn = path.join(here, 'results', res.run.replace(/[:.]/g, '-') + '-' + [...want].join('_') + (CAND ? '-cand' : '') + '.json');
if (fs.existsSync(fn)) throw new Error('exists'); fs.writeFileSync(fn, JSON.stringify(res, null, 1));
console.log(res.pass ? 'ALL PASS' : 'FAILED', fn);
