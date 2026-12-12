// EXP-2026-500 (experiments/proposed/EXP-2026-500-tide-sheet-vs-drain-sink.md): a tide sheet over a flat dead-end street.
// Does the sheet's level fall on the way to a sensor because of the solver (S1), because street inlets send it out a
// free off-site outlet (S2), or does a tide-feeling outfall bring it up the drain (S3)? CPU reference solver with the
// production Coupler, .inp writer and SWMM, as run.mjs. The pass lines are in the proposal, written before any run.
//   node benchmarks/compound/sheet.mjs                  S1, S2, S3 at n 0.016 and S1 at n 0.035 → results/sheet-<stamp>.json
//   node benchmarks/compound/sheet.mjs --cases S1 --n 0.016
// Reference (no solver output): the tide peak; the hand friction slope of the fill flow is ~3e-5 (under 1 cm in 150 m).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CpuSim } from '../physics/street/exec-cpu.mjs';
import { loadSWMM, SWMM } from '../../src/swmm.js';
import { Coupler } from '../../src/coupler.js';
import { LinkHub } from '../../src/links.js';
import { toINP, outfallCells, DESIGN_DEFAULTS } from '../../src/drainage.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const NX = 200, NY = 6, DX = 1, A = DX * DX;
const CANAL = 20, SENSOR = 150, INLETS = [50, 80, 110, 140, 170], ROW = 3;
const PEAK = +(process.env.SHEET_PEAK ?? 1.40), MEAN = +(process.env.SHEET_MEAN ?? 0.20), AMP = PEAK - MEAN, TPEAK = 4 * 3600, PERIOD = 12.42 * 3600, HOURS = +(process.env.SHEET_HOURS ?? 7);
const k = (i, j) => j * NX + i;
export const tide = (t) => MEAN + AMP * Math.cos(2 * Math.PI * (t - TPEAK) / PERIOD);

/** Canal bed -1.0 m for x < 20 m; street from 1.15 m at the canal rising 0.12 m over 130 m (sensor cell 1.27 m), on to a dead end. */
export function scene(n) {
  const z = new Float32Array(NX * NY), manning = new Float32Array(NX * NY);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const c = k(i, j);
    z[c] = i < CANAL ? -1.0 : 1.15 + (i - CANAL) * (0.12 / (SENSOR - CANAL));
    manning[c] = i < CANAL ? 0.03 : n;
  }
  return { z, manning };
}

function network(z, kind) { // kind: 'offsite' (S2) or 'canal' (S3)
  const node = (name, [i, j], o) => ({ name, p: [i + 0.5, j + 0.5], ground: z[k(i, j)], inletFine: [], grateOpen: [], grateCrest: [], ...o });
  const nodes = INLETS.map((x, m) => node('J' + m, [x, ROW], { invert: z[k(x, ROW)] - 1.5, depth: 1.5, outfall: false }));
  const out = kind === 'offsite'
    ? node('O1', [CANAL, ROW], { invert: -2.0, depth: 0.5, outfall: true, offsite: true, outfallType: 'NORMAL', gated: false })
    : node('O1', [10, ROW], { invert: -0.8, depth: 0.5, outfall: true, toStream: true, outfallType: 'FREE', gated: false });
  nodes.push(out);
  const pipes = [];
  for (let m = INLETS.length - 1; m >= 1; m--) pipes.push({ name: 'C' + m, from: m, to: m - 1, L: INLETS[m] - INLETS[m - 1], D: 0.45, inOffset: 0, outOffset: 0 });
  const L0 = +(process.env.SHEET_C0L ?? (INLETS[0] - out.p[0])), stub = +(process.env.SHEET_STUB ?? 0); // EXP-2026-502 knobs
  if (stub > 0) { // a short last pipe at the outfall: J0 -> JS (stub length from the outfall) -> O1
    const js = node('JS', [Math.round(out.p[0] - 0.5 + stub), ROW], { invert: out.invert + 0.001, depth: 3.0, outfall: false });
    nodes.splice(nodes.length - 1, 0, js); const o = nodes.length - 1, s = nodes.length - 2;
    pipes.push({ name: 'C0', from: 0, to: s, L: L0 - stub, D: 0.6, inOffset: 0, outOffset: 0 }, { name: 'CS', from: s, to: o, L: stub, D: 0.6, inOffset: 0, outOffset: 0 });
  } else pipes.push({ name: 'C0', from: 0, to: nodes.length - 1, L: L0, D: 0.6, inOffset: 0, outOffset: 0 });
  return { nodes, pipes, inlets: INLETS.map((x, m) => ({ node: m, cell: k(x, ROW), grates: 1 })), opts: { ...DESIGN_DEFAULTS, capture: null } };
}

export async function runSheet(id, n, { every = 60, log = () => {} } = {}) {
  const S = scene(n), tEnd = HOURS * 3600, t0 = Date.now();
  const kind = id === 'S2' ? 'offsite' : id === 'S3' ? 'canal' : null;
  const net = kind ? network(S.z, kind) : null, simRef = { F: 1, nx: NX, ny: NY, mask: new Uint8Array(NX * NY).fill(1), z: S.z };
  const returns = net ? outfallCells(net.nodes, NX, simRef, new Set(net.inlets.map(g => g.cell))) : [];
  const stageCells = Array.from({ length: NY }, (_, j) => k(0, j));
  const sim = new CpuSim({ nx: NX, ny: NY, dx: DX, z: S.z, manning: S.manning, mask: simRef.mask, bc: { west: 'wall', east: 'wall', south: 'wall', north: 'wall' },
    hdry: 1e-5, hfront: 1e-3, dtDry: 2, inlets: net ? [...net.inlets.map(g => g.cell), ...returns.map(r => r.cell)] : [], stageCells });
  const z0 = tide(0);
  sim.setDepth((x, y, z) => (x < CANAL * DX ? Math.max(0, z0 - z) : 0)); sim.setStage(z0);
  let swmm = null, cp = null, hub = null;
  if (net) {
    swmm = await loadSWMM();
    swmm.open(toINP(net, { x0: 0, y1: NY * DX, dx: DX }, { durationS: tEnd + 600, pressurise: !process.env.SHEET_NOSLOT, hotStage: process.env.SHEET_HOT ? z0 : null, outfallStub: +(process.env.SHEET_STUB_INP ?? 0), outfallStubNode: process.env.SHEET_STUB_NODE ?? 'junction', ...(process.env.SHEET_NOLENGTHEN ? { routing: { lengthen: false } } : {}) }));
    cp = new Coupler(sim, net, swmm, S.z, { interval: 2, twoWay: true, returns, tailwater: 'stage', stageRamp: 0 });
    cp.stage = z0; hub = new LinkHub(sim, [cp], 2);
  }
  // EXP-2026-501 diagnostic (SHEET_LEDGER=1): every exchange, SWMM's own stored volume (nodes + pipe cross-sections,
  // full above the crown: slot storage not counted) against the integrated junction inflow and outfall pipe flow.
  const ledger = !!(process.env.SHEET_LEDGER && cp), L = { rows: [], inV: 0, outV: 0, tPrev: 0 };
  const segA = (y, D) => { if (y <= 0) return 0; if (y >= D) return Math.PI * D * D / 4; const r = D / 2, th = 2 * Math.acos((r - y) / r); return r * r * (th - Math.sin(th)) / 2; };
  const ledgerStep = (stage) => {
    const nN = swmm.count('NODE'), dt = sim.t - L.tPrev; L.tPrev = sim.t;
    let nodeV = 0, lat = 0; for (let i = 0; i < nN; i++) { nodeV += swmm.node('VOLUME', i); lat += swmm.node('LATFLOW', i); }
    let linkV = 0, maxHead = -Infinity; for (const q of net.pipes) { const li = swmm.index('LINK', q.name); linkV += segA(swmm.link('DEPTH', li), q.D) * q.L; }
    for (let i = 0; i < nN; i++) maxHead = Math.max(maxHead, swmm.node('HEAD', i));
    const q0 = swmm.link('FLOW', swmm.index('LINK', process.env.SHEET_STUB ? 'CS' : 'C0')), oi = swmm.index('NODE', 'O1'), qOut = Math.sign(q0) * Math.abs(swmm.node('INFLOW', oi)); // at the outfall itself (F30: INFLOW is unsigned there)
    L.inV += lat * dt; L.outV += qOut * dt;
    L.rows.push({ t: Math.round(sim.t), stage: +stage.toFixed(4), stored: +(nodeV + linkV).toFixed(3), nodeV: +nodeV.toFixed(3), linkV: +linkV.toFixed(3), inV: +L.inV.toFixed(3), outV: +L.outV.toFixed(3), miss: +(L.inV - L.outV - nodeV - linkV).toFixed(3), maxHead: +maxHead.toFixed(3) });
  };
  const sens = Array.from({ length: NY - 2 }, (_, j) => k(SENSOR, j + 1));
  const level = (s, c) => (s.h[c] > 1e-3 ? S.z[c] + s.h[c] : null);
  let peak = { level: -Infinity, t: 0 }, firstWet = null, profileAtPeak = null, streetVmax = 0;
  const series = [];
  for (let T = every; T <= tEnd + 1e-6; T += every) {
    while (sim.t < T - 1e-4) {
      const tn = hub ? Math.min(T, hub.tNext) : T;
      await sim.advance(tn);
      const z = tide(sim.t); sim.setStage(z);
      if (hub && sim.t >= hub.tNext - 1e-6) { cp.stage = z; await hub.exchange(); if (ledger) ledgerStep(z); }
    }
    const s = await sim.readState();
    let lv = -Infinity, wet = false; for (const c of sens) { const L = level(s, c); if (L != null) { wet = true; lv = Math.max(lv, L); } }
    if (wet && firstWet == null) firstWet = sim.t;
    if (wet && lv > peak.level) peak = { level: lv, t: sim.t };
    let sv = 0; for (let j = 0; j < NY; j++) for (let i = CANAL; i < NX; i++) sv += s.h[k(i, j)] * A; streetVmax = Math.max(streetVmax, sv);
    const canalL = S.z[k(10, ROW)] + s.h[k(10, ROW)];
    series.push({ t: Math.round(sim.t), tide: +tide(sim.t).toFixed(4), canal: +canalL.toFixed(4), sensor: wet ? +lv.toFixed(4) : null, streetV: +sv.toFixed(2), out: cp ? +cp.outVol[net.nodes.length - 1].toFixed(2) : 0 });
    if (Math.abs(sim.t - TPEAK) < every / 2) profileAtPeak = Array.from({ length: NX - CANAL }, (_, m) => { const c = k(CANAL + m, ROW); return s.h[c] > 1e-3 ? +(S.z[c] + s.h[c]).toFixed(4) : null; });
    if (series.length % 60 === 0) log(`  ${id} n ${n} t ${(sim.t / 3600).toFixed(1)} h`);
  }
  const s = await sim.readState();
  let cont = null; if (swmm) { const rpt = swmm.finish(); cont = SWMM.continuity(rpt, process.env.SHEET_SHAFT ? swmm.shaft : null); swmm.dispose?.(); } // SHEET_SHAFT: Core EXP-2026-701 A1
  return { case: id, n, wallSeconds: (Date.now() - t0) / 1000, tidePeak: PEAK, sensorGround: S.z[sens[0]], peak, firstWet, highWater: TPEAK, streetVmax,
    outVol: cp ? cp.outVol[net.nodes.length - 1] : 0, surfaceRel: s.mass.rel, swmm: cont, totals: cp ? { ...cp.totals } : null, profileAtPeak, series, ledger: ledger ? L.rows.filter((r, i) => i % 30 === 0) : undefined };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (f) => { const i = process.argv.indexOf(f); return i > 0 ? process.argv[i + 1] : null; };
  const runs = arg('--cases') ? arg('--cases').split(',').map(c => [c, +(arg('--n') ?? 0.016)]) : [['S1', 0.016], ['S2', 0.016], ['S3', 0.016], ['S1', 0.035]];
  const out = [];
  for (const [id, n] of runs) {
    const r = await runSheet(id, n, { log: console.log }); out.push(r);
    console.log(`${id} n ${n}: sensor peak ${r.peak.level.toFixed(3)} m at ${(r.peak.t / 3600).toFixed(2)} h (tide ${PEAK}), first wet ${r.firstWet == null ? 'never' : (r.firstWet / 3600).toFixed(2) + ' h'}, out ${r.outVol.toFixed(1)} m3, street max ${r.streetVmax.toFixed(1)} m3, surface ${r.surfaceRel?.toExponential?.(2)}, swmm ${JSON.stringify(r.swmm)}, ${r.wallSeconds.toFixed(0)} s`);
  }
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19) + 'Z';
  fs.mkdirSync(path.join(here, 'results'), { recursive: true });
  fs.writeFileSync(path.join(here, 'results', `sheet-${arg('--stamp') ?? stamp}.json`), JSON.stringify(out));
}
