// One-system sandbox (CASES.md): rain, a storm drain, a tide edge and a river in one small run, on the CPU reference
// solver with the production Coupler, LinkHub, InflowLinks, .inp writer and SWMM. Cases, expected answers and pass
// rules are fixed in CASES.md; this file builds the scene, runs each case under both outfall rules and scores it.
//   node benchmarks/compound/run.mjs                 every case, both rules → results/<stamp>.json + a table
//   node benchmarks/compound/run.mjs --cases K3,K8   some cases
//   node benchmarks/compound/run.mjs --check         exit 1 unless the kept rule ('local') passes every case
// References use the terrain array and hand formulas only (no solver output).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CpuSim } from '../physics/street/exec-cpu.mjs';
import { loadSWMM, SWMM } from '../../src/swmm.js';
import { Coupler, startStages } from '../../src/coupler.js';
// Core EXP-2026-708 A15/A16/A19: unset follows toINP's default (stub gate ON since A19); COMPOUND_GATESTUB=0 writes plain Gated YES, =1 writes every flap-gated outfall as A14's link-level gate via toINP's gateStub option (A15 ran it through a14/stub.mjs; results identical on the single pipe, A16)
import { LinkHub } from '../../src/links.js';
import { InflowLinks } from '../../src/inflow.js';
import { toINP, outfallCells, DESIGN_DEFAULTS } from '../../src/drainage.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const NX = 60, NY = 40, DX = 2, A = DX * DX, G = 9.81;
const CH = 6, BERM = [6, 8], SAG = [30, 24], OUT = [30, 2], SILL = [45, 46], SILL_Z = 0.30, WIDTH = CH * DX;
const RAIN_MM = 30, RAIN_S = 3600, QRIVER = 30, PIPE_HOLD = 14;
const k = (i, j) => j * NX + i;

/** The scene's terrain. sill: scene B's sill across the channel. → { z, manning, rainField, hood (neighborhood cells) } */
export function scene(sill) {
  const z = new Float32Array(NX * NY), manning = new Float32Array(NX * NY), rainField = new Float32Array(NX * NY), hood = [];
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const x = (i + 0.5) * DX, y = (j + 0.5) * DX, c = k(i, j);
    if (j < CH) { z[c] = -1.0 + 0.002 * (119 - x); manning[c] = 0.03; if (sill && i >= SILL[0] && i <= SILL[1]) z[c] = SILL_Z;
      // diagnostic D1 (not a case): the same crest with 1:5 faces, to see how much of the head is the abrupt step
      if (sill && process.env.COMPOUND_RAMP) { const d = i < SILL[0] ? SILL[0] - i : i > SILL[1] ? i - SILL[1] : 0; z[c] = Math.max(z[c], SILL_Z - d * DX / 5); } }
    else if (j <= BERM[1]) { z[c] = 3.0; manning[c] = 0.03; }
    else { z[c] = 0.80 + 0.02 * Math.max(Math.abs(x - 60), Math.abs(y - 48)); manning[c] = 0.02; rainField[c] = 1; hood.push(c); }
  }
  return { z, manning, rainField, hood };
}

/** One manhole at the sag, one pipe, one outfall in the channel. */
function network(z, gated, deep = 0, shore = false) { // shore: the outfall is an off-site outlet behind a tide gate (K14) // deep (m): the pipe buried that far below the usual inverts (K13)
  const node = (name, [i, j], o) => ({ name, p: [i + 0.5, j + 0.5], ground: z[k(i, j)], inletFine: [], grateOpen: [], grateCrest: [], ...o });
  const nodes = [node('J0', SAG, { invert: -0.30 - deep, depth: z[k(...SAG)] + 0.30 + deep, outfall: false }),
    node('O1', OUT, { invert: -0.60 - deep, depth: 0.6, outfall: true, ...(shore ? { offsite: true, tideGate: true } : deep ? { placed: true } : { toStream: true }), // K13: an outfall drawn on dry ground, not on mapped water
      outfallType: 'FREE', gated })];
  if (process.env.COMPOUND_TWIN) Object.assign(nodes[1], { name: 'J1', outfall: false, gated: false, toStream: false, offsite: false, tideGate: false, placed: false }), nodes.push(node('OX', [59, 39], { invert: -9, depth: 0, outfall: true, offsite: true, outfallType: 'FREE', gated: false })); // Core EXP-2026-708 A11: the no-gate twin (O1 as a dead-end junction; OX an unconnected outlet SWMM requires)
  const pipes = [{ name: 'C0', from: 0, to: 1, L: 44, D: 0.6, inOffset: 0, outOffset: 0 }];
  return { nodes, pipes, inlets: [{ node: 0, cell: k(...SAG), grates: 6 }], opts: { ...DESIGN_DEFAULTS, capture: null } };
}

// ---- references (CASES.md): no solver output
/** Level at which the neighborhood holds V m³. */
export function bowlLevel(z, hood, V) {
  let lo = 0.8, hi = 3.0;
  for (let n = 0; n < 60; n++) { const L = (lo + hi) / 2; let v = 0; for (const c of hood) v += Math.max(0, L - z[c]) * A; if (v < V) lo = L; else hi = L; }
  return (lo + hi) / 2;
}
/** River level at the outfall behind the sill: critical over the crest, energy carried upstream. */
export function riverLevelRef(Q, zBed) {
  const q = Q / WIDTH, hc = (q * q / G) ** (1 / 3), E = SILL_Z + 1.5 * hc - zBed;
  let h = E; for (let n = 0; n < 50; n++) h = E - q * q / (2 * G * h * h); // subcritical root
  return { level: zBed + h, hc };
}

export const CASES = {
  K1: { scene: 'A', rain: false, tide: () => 0.5, gated: false, hours: 3 },
  K2: { scene: 'A', rain: true, tide: () => -0.8, gated: false, hours: 3 },
  K3: { scene: 'A', rain: false, tide: () => 1.5, gated: false, hours: 3 },
  K4: { scene: 'A', rain: false, tide: () => 1.5, gated: true, hours: 3 },
  K5: { scene: 'A', rain: true, tide: () => 1.5, gated: true, hours: 3 },
  K6: { scene: 'A', rain: true, tide: () => 1.5, gated: false, hours: 3 },
  K7: { scene: 'A', rain: true, tide: (t) => (t <= 7200 ? 1.5 : t >= 10800 ? -0.8 : 1.5 - 2.3 * (t - 7200) / 3600), gated: true, hours: 5 },
  K8: { scene: 'B', rain: false, tide: () => 0.5, river: QRIVER, gated: false, hours: 3 },
  K9: { scene: 'B', rain: true, tide: () => 0.5, river: QRIVER, gated: true, hours: 3 },
  K10: { scene: 'B', rain: true, tide: () => 0.5, river: QRIVER, gated: false, hours: 3 },
  K11: { scene: 'B', rain: false, tide: null, river: QRIVER, gated: false, hours: 3 },
  K13: { scene: 'A', rain: true, tide: null, gated: false, hours: 3, deep: 1.0 }, // K2 with the pipe buried under the channel bed (answer in CASES.md before the run)
  K14: { scene: 'A', rain: true, tide: (t) => (t <= 7200 ? 1.5 : t >= 10800 ? -0.8 : 1.5 - 2.3 * (t - 7200) / 3600), gated: true, shore: true, hours: 5 }, // K7 through an off-site tide-gated outlet (shoreOutfalls)
  K12: { scene: 'A', rain: false, tide: () => 1.5, gated: false, hours: 3, ramp: 900 }, // K3 with the start-up head watched; stageRamp on (A3)
};

/** One case under one outfall rule → the measurements (no scoring). */
export async function runCase(id, tailwater, { every = 300, log = () => {} } = {}) {
  const K = CASES[id], S = scene(K.scene === 'B'), tEnd = K.hours * 3600, t0 = Date.now();
  const net = network(S.z, K.gated, K.deep ?? 0, !!K.shore), simRef = { F: 1, nx: NX, ny: NY, mask: new Uint8Array(NX * NY).fill(1), z: S.z };
  const returns = outfallCells(net.nodes, NX, simRef, new Set(net.inlets.map(g => g.cell)));
  const entry = K.river ? Array.from({ length: CH }, (_, j) => k(0, j)) : [];
  const stageCells = K.tide ? Array.from({ length: CH }, (_, j) => k(NX - 1, j)) : undefined;
  const wall = { west: 'wall', east: K.tide ? 'wall' : 'outflow', south: 'wall', north: 'wall' };
  const sim = new CpuSim({ nx: NX, ny: NY, dx: DX, z: S.z, manning: S.manning, mask: simRef.mask, bc: wall, hdry: 1e-5, hfront: 1e-3, dtDry: 2,
    inlets: [...net.inlets.map(g => g.cell), ...returns.map(r => r.cell), ...entry], rainField: S.rainField, stageCells });
  const tide0 = K.tide ? K.tide(0) : null;
  sim.setDepth((x, y, z) => (tide0 != null && y < CH * DX ? Math.max(0, tide0 - z) : 0));
  if (tide0 != null) sim.setStage(tide0);
  const swmm = await loadSWMM(); const HOT = !!process.env.COMPOUND_HOT, HOLD = !!process.env.COMPOUND_GATEHOLD; // diagnostics (amendment A4): pipes start full at the starting tide; shut-gate stage rule on every gated outfall
  const START = !!process.env.COMPOUND_STARTSTAGE; // Core EXP-2026-713: tide outfalls at the starting tide before SWMM starts; =dry: flap-gated ones at their invert (Core EXP-2026-708 A8)
  swmm.open(toINP(net, { x0: 0, y1: NY * DX, dx: DX }, { durationS: tEnd + 600, pressurise: true, hotStage: HOT ? tide0 : null, outfallStub: +(process.env.COMPOUND_STUB ?? 0), outfallStubNode: process.env.COMPOUND_STUB_NODE ?? 'junction', gateStub: process.env.COMPOUND_GATESTUB == null ? undefined : process.env.COMPOUND_GATESTUB !== '0', gateOrifice: !!process.env.COMPOUND_GATEORIFICE, routing: { ...(process.env.COMPOUND_NOLENGTHEN ? { lengthen: false } : {}), ...JSON.parse(process.env.COMPOUND_ROUTING ?? "{}") } }), START ? { outfallStages: startStages(net, tide0, { gatedDry: process.env.COMPOUND_STARTSTAGE === 'dry' }) } : {}); // COMPOUND_STUB (m): EXP-2026-503
  const cp = new Coupler(sim, net, swmm, S.z, { exchangeLog: process.env.COMPOUND_XLOG ? +(process.env.COMPOUND_XLOG_EVERY ?? 60) : 0, interval: 2, twoWay: true, returns, tailwater, stageRamp: process.env.COMPOUND_NORAMP || HOT ? 0 : tailwater === 'local' ? 900 : K.ramp ?? 0, gateHold: HOLD, gateFlow: !!process.env.COMPOUND_GATEFLOW, ...(tailwater === 'stage' && process.env.COMPOUND_STAGE_RETURNS ? { stageReturns: process.env.COMPOUND_STAGE_RETURNS } : {}) }); // the app sets 900 s with localTail (A3); COMPOUND_STAGE_RETURNS=net: Core EXP-2026-704
  if (tide0 != null) cp.stage = tide0;
  const members = [cp];
  let inflow = null;
  if (K.river) { inflow = new InflowLinks([{ cells: entry, flow: (t) => K.river * Math.min(1, t / 600) }]); members.push(inflow); }
  const hub = new LinkHub(sim, members, 2);
  const sag = k(...SAG), out = returns[0]?.cell ?? k(...OUT), rate = RAIN_MM / 1000 / RAIN_S;
  const series = [], sample = async () => {
    const s = await sim.readState();
    let hoodV = 0; for (const c of S.hood) hoodV += s.h[c] * A;
    series.push({ t: Math.round(sim.t), sag: s.h[sag], sagLevel: s.h[sag] > 0.01 ? S.z[sag] + s.h[sag] : null, outLevel: s.h[out] > 0.01 ? S.z[out] + s.h[out] : null, tide: K.tide ? K.tide(sim.t) : null, hoodV, outVol: cp.outVol[1], drawn: cp.totals.outfallDrawn ?? null });
    return s;
  };
  let s = await sample(), peakHead = -Infinity, peakHeadT = 0; // highest manhole head at any exchange (K12)
  for (let T = every; T <= tEnd + 1e-6; T += every) {
    while (sim.t < T - 1e-4) {
      sim.rainRate = K.rain && sim.t < RAIN_S - 1e-6 ? rate : 0;
      await sim.advance(Math.min(T, hub.tNext, K.rain && sim.t < RAIN_S - 1e-6 ? RAIN_S : Infinity));
      if (sim.t >= hub.tNext - 1e-6) {
        if (K.tide) { const z = K.tide(sim.t); sim.setStage(z); cp.stage = z; }
        await hub.exchange();
        const head = cp.state.head[0]; if (head > peakHead) { peakHead = head; peakHeadT = sim.t; }
      }
    }
    s = await sample(); if (series.length % 12 === 1) log(`  ${id} ${tailwater} t ${(T / 3600).toFixed(1)} h`);
  }
  let chMin = Infinity, chMax = -Infinity; // channel levels at the end (K1)
  for (let j = 0; j < CH; j++) for (let i = 0; i < NX; i++) { const c = k(i, j); if (s.h[c] > 0.01) { const L = S.z[c] + s.h[c]; chMin = Math.min(chMin, L); chMax = Math.max(chMax, L); } }
  const pipeDepth = cp.state.depth[0], rpt = swmm.finish(), cont = SWMM.continuity(rpt, process.env.COMPOUND_SHAFT ? swmm.shaft : null); // COMPOUND_SHAFT: Core EXP-2026-701 A1 swmm.dispose?.();
  if (process.env.COMPOUND_XLOG) { fs.mkdirSync(process.env.COMPOUND_XLOG, { recursive: true }); const b = path.join(process.env.COMPOUND_XLOG, `${id}-${tailwater}`); fs.writeFileSync(b + '.exchange.json', JSON.stringify(cp.exchangeRecord())); fs.writeFileSync(b + '.rpt', rpt); fs.writeFileSync(b + '.inp', swmm.lastInp ?? ''); } // Core EXP-2026-713 A2
  if (process.env.COMPOUND_RPT) fs.writeFileSync(path.join(process.env.COMPOUND_RPT, `${id}-${tailwater}.rpt`), rpt); // Core EXP-2026-701: keep the report
  return { case: id, tailwater, hours: K.hours, wallSeconds: (Date.now() - t0) / 1000, series, peakHead, peakHeadT, channel: { min: chMin, max: chMax }, surfaceRel: s.mass.rel,
    swmm: cont, headsEnd: [...cp.state.head], totals: { ...cp.totals }, outVol: cp.outVol[1], riverIn: inflow?.totals.volume ?? 0, pipeDepthEnd: pipeDepth, rainV: K.rain ? RAIN_MM / 1000 * S.hood.length * A : 0 };
}

/** Score a run against CASES.md. → [{ check, pass, got, want }] */
export function score(r, peers = {}) {
  const K = CASES[r.case], S = scene(K.scene === 'B'), end = r.series.at(-1), at = (t) => r.series.find(p => p.t === t), rows = [];
  const add = (check, pass, got, want) => rows.push({ check, pass: !!pass, got, want });
  const f = (v) => (v == null ? 'dry' : v.toFixed(3)), dry = (p) => p.sag < 0.01;
  const band = [bowlLevel(S.z, S.hood, r.rainV - PIPE_HOLD), bowlLevel(S.z, S.hood, r.rainV)], inBand = (L) => L != null && L >= band[0] - 0.02 && L <= band[1] + 0.02;
  const bandTxt = `${band[0].toFixed(3)}–${band[1].toFixed(3)} ± 0.02`, peak = Math.max(...r.series.map(p => p.sagLevel ?? -Infinity));
  const riverRule = () => add('sag level = river level at the outfall (± 0.05 m)', end.sagLevel != null && end.outLevel != null && Math.abs(end.sagLevel - end.outLevel) <= 0.05, `sag ${f(end.sagLevel)}, river ${f(end.outLevel)}`, 'equal');
  switch (r.case) {
    case 'K1': add('channel flat at the tide (± 5 mm)', Math.abs(r.channel.min - 0.5) <= 0.005 && Math.abs(r.channel.max - 0.5) <= 0.005, `${r.channel.min.toFixed(4)}…${r.channel.max.toFixed(4)}`, '0.500'); add('sag dry', dry(end), f(end.sagLevel), 'dry'); break;
    case 'K2': add('sag dry', dry(end), f(end.sagLevel), 'dry'); add('≥ 95 % of the rain left through the outfall', r.outVol >= 0.95 * r.rainV, `${(100 * r.outVol / r.rainV).toFixed(1)} %`, '≥ 95 %'); break;
    case 'K3': add('sag level = tide (1.50 ± 0.03 m)', end.sagLevel != null && Math.abs(end.sagLevel - 1.5) <= 0.03, f(end.sagLevel), '1.500'); break;
    case 'K12': add('sag level = tide (1.50 ± 0.03 m)', end.sagLevel != null && Math.abs(end.sagLevel - 1.5) <= 0.03, f(end.sagLevel), '1.500'); add('manhole head never above tide + 0.05 m', r.peakHead <= 1.55, `${r.peakHead.toFixed(3)} at ${Math.round(r.peakHeadT)} s`, '≤ 1.550'); add('sag never above 1.53 m', peak <= 1.53, peak.toFixed(3), '≤ 1.530'); break;
    case 'K13': add('sag dry', dry(end), f(end.sagLevel), 'dry'); add('≥ 90 % of the rain left through the outfall', r.outVol >= 0.90 * r.rainV, `${(100 * r.outVol / r.rainV).toFixed(1)} %`, '≥ 90 %'); add('no loop: gross outfall volume < 1.1 × rain', r.outVol < 1.1 * r.rainV, `${r.outVol.toFixed(0)} m³`, `< ${(1.1 * r.rainV).toFixed(0)} m³`); add('no loop: taken back up the pipe < 2 % of the rain', (r.totals.outfallDrawn ?? 0) < 0.02 * r.rainV, `${(r.totals.outfallDrawn ?? 0).toFixed(1)} m³`, `< ${(0.02 * r.rainV).toFixed(1)} m³`); break;
    case 'K4': add('sag dry (gate holds)', dry(end), f(end.sagLevel), 'dry'); break;
    case 'K5': add('sag level = bowl level for the rain', inBand(end.sagLevel), f(end.sagLevel), bandTxt); add('< 2 % of the rain through the outfall', r.outVol < 0.02 * r.rainV, `${(100 * r.outVol / r.rainV).toFixed(1)} %`, '< 2 %'); break;
    case 'K6': add('sag level = tide (1.50 ± 0.03 m)', end.sagLevel != null && Math.abs(end.sagLevel - 1.5) <= 0.03, f(end.sagLevel), '1.500'); add('peak ≥ 1.47 m', peak >= 1.47, peak.toFixed(3), '≥ 1.470'); break;
    case 'K7': case 'K14': add('at 2 h: locked at the bowl level', inBand(at(7200).sagLevel), f(at(7200).sagLevel), bandTxt); add('at 5 h: sag dry', dry(end), f(end.sagLevel), 'dry'); break;
    case 'K8': { const ref = riverLevelRef(QRIVER, S.z[k(...OUT)]); add('river level at the outfall = sill reference (± 0.08 m)', end.outLevel != null && Math.abs(end.outLevel - ref.level) <= 0.08, f(end.outLevel), ref.level.toFixed(3)); riverRule(); break; }
    case 'K9': add('sag level = bowl level for the rain', inBand(end.sagLevel), f(end.sagLevel), bandTxt); break;
    case 'K10': case 'K11': riverRule(); break;
  }
  add('surface books (rel ≤ 1e-6)', Math.abs(r.surfaceRel) <= 1e-6, r.surfaceRel.toExponential(1), '≤ 1e-6');
  // amendment A1: SWMM's percentage means nothing when almost no water went through the pipe (K1: −26 % of a few litres)
  const routed = 1000 * Math.max(r.swmm.externalInflow ?? 0, r.swmm.externalOutflow ?? 0);
  if (routed >= 10) add('SWMM continuity (≤ 1 %)', Math.abs(r.swmm.errorPct) <= 1, `${r.swmm.errorPct} %`, '≤ 1 %');
  if (routed >= 10 && r.swmm.fullyCorrectedPct != null) add('SWMM continuity with shaft water and outfall half (≤ 1 %, EXP-2026-702)', Math.abs(r.swmm.fullyCorrectedPct) <= 1, `${r.swmm.fullyCorrectedPct} % (outfall half ${r.swmm.edgeHalfM3} m³)`, '≤ 1 %');
  if (routed >= 10 && r.swmm.correctedPct != null) add('SWMM continuity with shaft water (≤ 1 %, EXP-2026-701)', Math.abs(r.swmm.correctedPct) <= 1, `${r.swmm.correctedPct} % (shaft ${r.swmm.shaftStartM3}→${r.swmm.shaftEndM3} m³)`, '≤ 1 %');
  if (['K3', 'K6', 'K8', 'K10', 'K11', 'K12'].includes(r.case)) {
    // amendment A2: net of the rain the neighborhood kept and of what the outfall gave back (the first form took SWMM's
    // outfall volume off the rain, and SWMM counts backflow in that volume)
    const pipeV = Math.min(1, r.pipeDepthEnd / 0.6) * 44 * Math.PI * 0.09 + 1.2 * 1.5, gained = end.hoodV + pipeV - r.rainV, drawn = r.totals.stageBackflow != null ? r.totals.stageBackflow - r.totals.outfallReturned : (r.totals.outfallDrawn ?? 0) - (r.totals.outfallDrawn != null ? r.totals.outfallReturned : 0); // stageReturns 'net': what the stage pushed in, net of what came back out (EXP-704)
    add('no water from nowhere (net taken from the outfall cell within 10 %)', gained > 1 && Math.abs(drawn - gained) <= 0.1 * gained, `${drawn.toFixed(0)} m³ taken`, `${gained.toFixed(0)} m³ gained`);
  }
  if (r.case === 'K6' && peers.K2 && peers.K3) { const p = (x) => Math.max(...x.series.map(q => q.sagLevel ?? -Infinity)), m = Math.max(p(peers.K2), p(peers.K3)); add('superposition: peak ≥ rain-only and tide-only peaks', peak >= m - 1e-3, peak.toFixed(3), `≥ ${m.toFixed(3)}`); }
  return rows;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2), opt = (n) => (args.includes('--' + n) ? args[args.indexOf('--' + n) + 1] : null);
  const ids = opt('cases') ? opt('cases').split(',') : Object.keys(CASES), rules = opt('rules') ? opt('rules').split(',') : ['stage', 'local'];
  const dir = path.join(here, 'results'); fs.mkdirSync(dir, { recursive: true });
  let out;
  if (opt('rescore')) out = JSON.parse(fs.readFileSync(path.join(dir, opt('rescore') + '.json'))); // score a results file again (measurements unchanged)
  else if (opt('merge')) { // parts written by parallel runs (--stamp S --part n) → one scored file
    const parts = fs.readdirSync(dir).filter(f => f.startsWith(opt('merge') + '.part')); out = { written: opt('merge'), runs: [] };
    for (const f of parts) { const p = JSON.parse(fs.readFileSync(path.join(dir, f))); out.engine = p.engine; out.runs.push(...p.runs); }
    for (const f of parts) fs.unlinkSync(path.join(dir, f));
  } else {
    out = { written: opt('stamp') ?? new Date().toISOString().replace(/[:.]/g, '-'), engine: `CPUSolver fp64 + SWMM, node ${process.version}`, runs: [] };
    for (const rule of rules) for (const id of ids) { const r = await runCase(id, rule); out.runs.push(r); console.log(`ran ${id} ${rule} in ${r.wallSeconds.toFixed(0)} s`); }
    if (opt('part')) { fs.writeFileSync(path.join(dir, `${out.written}.part${opt('part')}.json`), JSON.stringify(out)); process.exit(0); }
  }
  const by = {}; for (const r of out.runs) (by[r.tailwater] ??= {})[r.case] = r;
  const order = Object.keys(CASES); out.runs.sort((a, b) => a.tailwater.localeCompare(b.tailwater) * -1 || order.indexOf(a.case) - order.indexOf(b.case));
  let bad = 0;
  for (const r of out.runs) {
    r.score = score(r, by[r.tailwater]); r.pass = r.score.every(x => x.pass);
    for (const x of r.score) console.log(`${x.pass ? 'PASS' : 'FAIL'}  ${r.case} ${r.tailwater.padEnd(5)}  ${x.check}: ${x.got} (want ${x.want})`);
    if (r.tailwater === 'local' && !r.pass) bad++;
  }
  if (!args.includes('--check')) { const file = path.join(dir, `${out.written}.json`); fs.writeFileSync(file, JSON.stringify(out)); console.log('wrote', path.relative(process.cwd(), file)); }
  console.log(Object.keys(by).map(rule => `${rule}: ${Object.values(by[rule]).filter(r => r.pass).length} of ${Object.keys(by[rule]).length} cases pass`).join('; '));
  process.exit(args.includes('--check') && bad ? 1 : 0);
}
