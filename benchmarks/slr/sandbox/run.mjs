// EXP-2026-600 (experiments/proposed/EXP-2026-600-overland-tide-outlets.md): does a tide-gated off-site outlet hold an
// overland tide at still water, where a free one drains it? CPU reference solver + production Coupler, .inp writer and SWMM.
// Written for the sea-level rise thread, 11 Dec 2026, before any run; the pass rule is fixed in the proposal.
//
// Scene (one build for all three cases): a 120 x 80 m plain at 2 m cells rising inland (west) from 0.60 m at the east
// edge to 2.39 m, with a sag (the "site") dug to 1.10 m. The tide stands at 1.50 m in ONE east-edge cell (2 m wide), the
// narrow spill a lake comes in through on low land (LaPlace: the Belle Terre / I-10 ramps, FASTLOOP A7). Elsewhere the
// edge is a wall. One manhole at the sag (6 grates), one 0.6 m pipe west to an off-site outlet, invert -1.00 m, below the
// tide (LaPlace's 16 outlets sit 0.85-2.87 m below datum). No rain. 3 h.
//   free   off-site outlet, free outfall (the A7 setup: FLD-E1)
//   gated  off-site outlet behind a flap gate with the tide as tailwater (what `shoreOutfalls` builds: drainage.js addOutlets)
//   off    no drains (control)
// Reference from the terrain only: still water = the tide, 1.50 m, at the sag (it is connected below 1.50 m).
//   node benchmarks/slr/sandbox/run.mjs [--cases free,gated,off] [--hours 3]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CpuSim } from '../../physics/street/exec-cpu.mjs';
import { loadSWMM, SWMM } from '../../../src/swmm.js';
import { Coupler } from '../../../src/coupler.js';
import { LinkHub } from '../../../src/links.js';
import { toINP, DESIGN_DEFAULTS } from '../../../src/drainage.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const NX = 60, NY = 40, DX = 2, A = DX * DX, TIDE = 1.5, SAG = [35, 20], OUT = [2, 20], GAP = [NX - 1, 20];
const k = (i, j) => j * NX + i;

export function scene() {
  const z = new Float32Array(NX * NY), manning = new Float32Array(NX * NY).fill(0.03);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const x = (i + 0.5) * DX, r = Math.hypot(i - SAG[0], j - SAG[1]) * DX;
    z[k(i, j)] = Math.min(0.60 + 0.015 * (120 - x), 1.10 + 0.04 * r); // plain, sag dug to 1.10 m
  }
  return { z, manning };
}

function network(z, kind) {
  const node = (name, [i, j], o) => ({ name, p: [i + 0.5, j + 0.5], ground: z[k(i, j)], inletFine: [], grateOpen: [], grateCrest: [], ...o });
  const gated = kind === 'gated';
  const nodes = [node('J0', SAG, { invert: -0.30, depth: z[k(...SAG)] + 0.30, outfall: false }),
    node('O1', OUT, { invert: -1.00, depth: +(process.env.SLR_OUTDEPTH ?? 0.6), // diagnostic SLR_OUTDEPTH: outfall node depth (SWMM may cap the stage at it)
    outfall: true, offsite: true, outfallType: 'FREE', gated, ...(gated ? { tideGate: true } : {}) })];
  const L = (SAG[0] - OUT[0]) * DX, stub = +(process.env.SLR_STUB ?? 0); // diagnostic (not a case): SLR_STUB=<m> splits the last pipe into a long part + a stub at the outfall (compound thread's SWMM books lead, FloodSim PR 73)
  if (!stub) return { nodes, pipes: [{ name: 'C0', from: 0, to: 1, L, D: 0.6, inOffset: 0, outOffset: 0 }], inlets: [{ node: 0, cell: k(...SAG), grates: 6 }], opts: { ...DESIGN_DEFAULTS, capture: null } };
  const invAt = (x) => -0.30 + (-1.00 + 0.30) * x / L; // same slope as the single pipe
  nodes.push(node('J1', [OUT[0] + 1, OUT[1]], { invert: invAt(L - stub), depth: z[k(OUT[0] + 1, OUT[1])] - invAt(L - stub), outfall: false }));
  const pipes = [{ name: 'C0', from: 0, to: 2, L: L - stub, D: 0.6, inOffset: 0, outOffset: 0 }, { name: 'C1', from: 2, to: 1, L: stub, D: 0.6, inOffset: 0, outOffset: 0 }];
  return { nodes, pipes, inlets: [{ node: 0, cell: k(...SAG), grates: 6 }], opts: { ...DESIGN_DEFAULTS, capture: null } };
}

/** Still-water level the sag connects to (flood fill from the gap at the tide): the reference, no solver output. */
export function stillWater(z, level) {
  const seen = new Uint8Array(NX * NY), q = [k(...GAP)]; seen[q[0]] = 1;
  while (q.length) { const c = q.pop(), i = c % NX, j = (c / NX) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, b = j + dj, n = k(a, b);
      if (a < 0 || b < 0 || a >= NX || b >= NY || seen[n] || z[n] >= level) continue; seen[n] = 1; q.push(n); } }
  let V = 0; for (let c = 0; c < NX * NY; c++) if (seen[c]) V += (level - z[c]) * A;
  return { sagWet: !!seen[k(...SAG)], level, volume: V, cells: seen.reduce((s, v) => s + v, 0) };
}

export async function runCase(kind, hours = 3, every = 300) {
  const S = scene(), tEnd = hours * 3600, t0 = Date.now(), sag = k(...SAG);
  const sim = new CpuSim({ nx: NX, ny: NY, dx: DX, z: S.z, manning: S.manning, mask: new Uint8Array(NX * NY).fill(1),
    bc: { west: 'wall', east: 'wall', south: 'wall', north: 'wall' }, hdry: 1e-5, hfront: 1e-3, dtDry: 2,
    inlets: kind === 'off' ? [] : [sag], rainField: new Float32Array(NX * NY), stageCells: [k(...GAP)] });
  sim.setDepth(() => 0); sim.setStage(TIDE); sim.rainRate = 0;
  let cp = null, swmm = null, hub = null;
  if (kind !== 'off') {
    const net = network(S.z, kind); swmm = await loadSWMM();
    let inp = toINP(net, { x0: 0, y1: NY * DX, dx: DX }, { durationS: tEnd + 600, pressurise: true });
    if (process.env.SLR_FIXED) inp = inp.replace(/^(O1\s+\S+\s+)FREE(\s+)(\s{0,6})/m, (m, a, b) => `${a}FIXED      ${TIDE.toFixed(2)}`.padEnd(m.length)); // diagnostic SLR_FIXED: the outfall written as FIXED at the tide in the .inp
    if (process.env.SLR_FIXED) console.log(inp.split('\n').filter(l => /^O1 /.test(l)).join('\n'));
    swmm.open(inp);
    cp = new Coupler(sim, net, swmm, S.z, { interval: 2, twoWay: true, returns: [], tailwater: 'stage' }); cp.stage = TIDE;
    hub = new LinkHub(sim, [cp], 2);
  }
  const series = [];
  const sample = async () => { const s = await sim.readState(); let V = 0; for (let c = 0; c < NX * NY; c++) V += s.h[c] * A;
    series.push({ t: Math.round(sim.t), sagLevel: s.h[sag] > 0.005 ? S.z[sag] + s.h[sag] : null, surfaceV: V, outVol: cp ? cp.outVol[1] : 0 }); return s; };
  let s = await sample();
  for (let T = every; T <= tEnd + 1e-6; T += every) {
    while (sim.t < T - 1e-4) {
      await sim.advance(Math.min(T, hub ? hub.tNext : T));
      if (hub && sim.t >= hub.tNext - 1e-6) { sim.setStage(TIDE); cp.stage = TIDE; await hub.exchange(); }
    }
    s = await sample();
  }
  const rpt = swmm ? swmm.finish() : null, cont = rpt ? SWMM.continuity(rpt) : null; swmm?.dispose?.();
  return { kind, hours, wallSeconds: (Date.now() - t0) / 1000, series, surfaceRel: s.mass.rel, swmm: cont, outVol: cp ? cp.outVol[1] : 0, totals: cp ? { ...cp.totals } : null };
}

/** Pass rule of EXP-2026-600 (fixed in the proposal before running). */
export function score(r, ref) {
  const end = r.series.at(-1), lvl = end.sagLevel, rows = [], add = (check, pass, got, want) => rows.push({ check, pass: !!pass, got, want });
  const inV = end.surfaceV + r.outVol; // water that came in over the edge = what stands on the surface + what left by the outlet
  if (r.kind === 'free') add('(a) sink visible: sag settles > 0.05 m below the tide', lvl == null || lvl < TIDE - 0.05, lvl == null ? 'dry' : lvl.toFixed(3), `< ${(TIDE - 0.05).toFixed(2)}`);
  else add(`(${r.kind === 'gated' ? 'b' : 'c'}) sag settles within 0.03 m of the tide`, lvl != null && Math.abs(lvl - TIDE) <= 0.03, lvl == null ? 'dry' : lvl.toFixed(3), `${TIDE.toFixed(2)} ± 0.03`);
  if (r.kind === 'gated') add('(b) outlet passes < 1 % of the water that came in', r.outVol < 0.01 * inV, `${(100 * r.outVol / inV).toFixed(2)} %`, '< 1 %');
  add('surface books (rel ≤ 1e-6)', Math.abs(r.surfaceRel) <= 1e-6, r.surfaceRel.toExponential(1), '≤ 1e-6');
  if (r.swmm) add('SWMM continuity (≤ 1 %, watched, not in the pass line)', Math.abs(r.swmm.errorPct) <= 1, `${r.swmm.errorPct} %`, '≤ 1 %');
  rows.ref = ref; return rows;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2), opt = (n) => (args.includes('--' + n) ? args[args.indexOf('--' + n) + 1] : null);
  const kinds = (opt('cases') ?? 'free,gated,off').split(','), hours = +(opt('hours') ?? 3);
  const ref = stillWater(scene().z, TIDE); console.log(`reference: sag connected ${ref.sagWet}, still water ${ref.level} m, ${ref.cells} cells, ${ref.volume.toFixed(0)} m³`);
  const out = { written: new Date().toISOString().replace(/[:.]/g, '-'), exp: 'FloodSim/EXP-2026-600', engine: `CPUSolver fp64 + SWMM, node ${process.version}`, ref, runs: [] };
  for (const kind of kinds) { const r = await runCase(kind, hours); r.score = score(r, ref); r.pass = r.score.filter(x => !x.check.includes('watched')).every(x => x.pass); out.runs.push(r);
    for (const x of r.score) console.log(`${x.pass ? 'PASS' : 'FAIL'}  ${kind.padEnd(5)}  ${x.check}: ${x.got} (want ${x.want})`); console.log(`  ${kind} ran in ${r.wallSeconds.toFixed(0)} s`); }
  const dir = path.join(here, 'results'); fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${out.written}.json`); fs.writeFileSync(file, JSON.stringify(out)); console.log('wrote', path.relative(process.cwd(), file));
}
