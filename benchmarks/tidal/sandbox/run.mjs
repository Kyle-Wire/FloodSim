// Tidal sandbox (CASES.md): the tide up a street drain behind a bulkhead. CPU reference solver, production network
// builder, .inp writer, SWMM and Coupler. Expected answers and pass rules are fixed in CASES.md.
//   node benchmarks/tidal/sandbox/run.mjs [--cases T2,T3] [--check]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CpuSim } from '../../physics/street/exec-cpu.mjs';
import { GridRef, fromUTM } from '../../../src/geo.js';
import { loadSWMM, SWMM } from '../../../src/swmm.js';
import { Coupler } from '../../../src/coupler.js';
import { LinkHub } from '../../../src/links.js';
import { synthNetwork, toINP, outfallCells } from '../../../src/drainage.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const NX = 60, NY = 40, DX = 2, BAY = 6, CREST = [6, 8], END = [30, 11], TIDE = 1.46;
// rows count from the north in the builder's grid (row 0 = north), so the bay is the LAST rows there; keep one helper
const g = new GridRef({ zone: 18, x0: 586000, y0: 4500000, x1: 586000 + NX * DX, y1: 4500000 + NY * DX, dx: DX });
const k = (i, j) => j * NX + i; // j = 0 is the north row (fine grid order)
const ll = (i, j) => fromUTM(g.x0 + (i + 0.5) * DX, g.y1 - (j + 0.5) * DX, 18);
const south = (j) => NY - 1 - j; // j counted from the south edge → fine row

function scene(trough) {
  const z = new Float32Array(NX * NY), manning = new Float32Array(NX * NY).fill(0.02), water = new Uint8Array(NX * NY), bowl = [];
  for (let js = 0; js < NY; js++) for (let i = 0; i < NX; i++) {
    const c = k(i, south(js));
    if (js < BAY) { z[c] = -1.0; water[c] = 1; }
    else if (js <= CREST[1]) { z[c] = 1.80; if (js <= CREST[0] + 1) water[c] = 1; } // the mask overlaps two crest rows
    else { z[c] = 0.90 + (trough ? 0.01 * DX * Math.abs(js - END[1]) : 0.02 * DX * Math.max(Math.abs(i - END[0]), Math.abs(js - END[1]))); bowl.push(c); }
  }
  return { z, manning, water, bowl };
}
const CASES = {
  T1: { edge: true, on: false, tide: () => TIDE, hours: 3 },
  T2: { edge: false, on: true, tide: () => TIDE, hours: 3 },
  T4: { edge: false, on: true, tide: () => 0.70, hours: 3 },
  T5: { edge: false, on: true, tide: (t) => (t <= 10800 ? TIDE : t >= 14400 ? 0 : TIDE * (1 - (t - 10800) / 3600)), hours: 7 },
  D1: { edge: true, on: true, gate: false, tide: () => TIDE, hours: Number(process.env.D1H ?? 8) },
  T7: { edge: true, on: true, tide: () => TIDE, hours: 8 },
  T8: { edge: true, on: true, tide: () => 0.70, hours: 3, wet: 0.05 },
  M0: { edge: false, on: false, mapped: true, shoreDist: 4, tide: () => TIDE, hours: 3 },
  M1: { edge: false, on: true, mapped: true, shoreDist: 4, tide: () => TIDE, hours: 3 },
  M2: { edge: false, on: true, shoreDist: 4, tide: () => TIDE, hours: 3 },
};

async function runCase(id, log = () => {}) {
  const K = CASES[id], S = scene(K.edge), tEnd = K.hours * 3600, t0 = Date.now();
  const f = { z: S.z, bld: new Uint8Array(NX * NY), road: new Uint8Array(NX * NY), cls: null };
  const simRef = { nx: NX, ny: NY, F: 1, mask: new Uint8Array(NX * NY).fill(1) };
  // edge cases: a trough (no cross slope) with a cross street 2 m behind the street end that leaves the area on both sides,
  // so two low inlets drain to off-site outlets. (A segment that runs straight from outside the area to a junction gives no
  // network at all in synthNetwork, hence the interior vertices; noted in FINDINGS.)
  const X = ll(END[0], south(24));
  const roads = K.edge ? [{ line: [ll(END[0], south(END[1])), X], kind: 'residential', width: 8 },
    { line: [ll(-3, south(24)), ll(12, south(24)), X, ll(48, south(24)), ll(63, south(24))], kind: 'residential', width: 8 }]
    : [{ line: [ll(END[0], south(END[1])), ll(END[0], south(24)), ll(END[0], 8)], kind: 'residential', width: 8 }];
  const net = synthNetwork(g, f, { roads, waterways: [] }, null, simRef, { shoreWater: K.on ? S.water : null, shoreGate: K.gate !== false, spacing: 30,
    ...(K.shoreDist ? { shoreDist: K.shoreDist } : {}), ...(K.mapped ? { realOutfalls: [(([lon, lat]) => ({ lon, lat }))(ll(END[0], south(5)))] } : {}) });
  const sensor = k(END[0], south(END[1]));
  const stageCells = Array.from({ length: NX }, (_, i) => k(i, south(0)));
  const tide0 = K.tide(0);
  const returns = net ? outfallCells(net.nodes, NX, simRef, new Set(net.inlets.map(q => q.cell))) : [];
  const sim = new CpuSim({ nx: NX, ny: NY, dx: DX, z: S.z, manning: S.manning, mask: simRef.mask, bc: { west: 'wall', east: 'wall', south: 'wall', north: 'wall' }, hdry: 1e-5, hfront: 1e-3, dtDry: 2,
    inlets: net ? [...net.inlets.map(q => q.cell), ...returns.map(r => r.cell)] : [], stageCells });
  sim.setDepth((x, y, zz) => (zz < 0 ? Math.max(0, tide0 - zz) : K.wet && zz < 0.99 ? K.wet : 0)); sim.setStage(tide0);
  let cp = null, hub = null, swmm = null;
  if (net) {
    swmm = await loadSWMM(); swmm.open(toINP(net, g, { durationS: tEnd + 600, pressurise: true, hotStage: K.on && !process.env.RAMP ? tide0 : null })); // RAMP=1: the run as it was before the hot start (empty pipes, 900 s ramp)
    cp = new Coupler(sim, net, swmm, S.z, { interval: 2, twoWay: true, returns, stageRamp: K.on && process.env.RAMP ? 900 : 0 }); cp.stage = tide0;
    hub = new LinkHub(sim, [cp], 2);
  }
  let offIn = 0, offOut = 0; const offIdx = net ? net.nodes.map((n, i) => (n.offsite ? i : -1)).filter(i => i >= 0) : [], prev = new Map(offIdx.map(i => [i, 0]));
  const series = []; let early = -Infinity, earlyNode = null, maxDepth = 0;
  for (let T = 300; T <= tEnd + 1e-6; T += 300) {
    while (sim.t < T - 1e-4) {
      await sim.advance(Math.min(T, hub ? hub.tNext : T));
      if (hub && sim.t >= hub.tNext - 1e-6) {
        const zt = K.tide(sim.t); sim.setStage(zt); cp.stage = zt; await hub.exchange();
        for (const i of offIdx) { const d = cp.outVol[i] - prev.get(i); prev.set(i, cp.outVol[i]); if (d < 0) offIn -= d; else offOut += d; }
        if (sim.t <= 900) net.nodes.forEach((n, i) => { if (!n.outfall && cp.state.head[i] > early) { early = cp.state.head[i]; earlyNode = n.name; } });
      } else if (!hub) sim.setStage(K.tide(sim.t));
    }
    const s = await sim.readState(), h = s.h[sensor]; maxDepth = Math.max(maxDepth, h);
    series.push({ t: T, depth: h, level: h > 0.01 ? S.z[sensor] + h : null, tide: K.tide(T) });
    if (T % 3600 === 0) log(`  ${id} t ${(T / 3600).toFixed(0)} h  sensor ${h.toFixed(3)} m`);
  }
  const cont = swmm ? SWMM.continuity(swmm.finish()) : null; swmm?.dispose?.();
  const tidal = net ? net.nodes.filter(n => n.outfall && n.toStream) : [];
  const cellZ = (n) => S.z[k(Math.floor(n.p[0]), Math.floor(n.p[1]))];
  if (process.env.DBG && cp) console.log('nodes', net.nodes.map((n, i) => `${n.name}${n.tideGate ? 'g' : n.toStream ? 't' : ''} inv ${n.invert.toFixed(2)} H ${cp.state.head[i].toFixed(2)}`).join(' | '), '\npipes', net.pipes.map((q, j) => `${q.name} ${net.nodes[q.from].name}>${net.nodes[q.to].name} D ${q.D} L ${q.L.toFixed(0)} depth ${cp.state.depth[j].toFixed(2)} full ${(Math.PI * q.D * q.D / 4 * q.L).toFixed(1)}`).join(' | '));
  if (process.env.DBG && cp) console.log(JSON.stringify({ totals: cp.totals, out: net.nodes.map((n, i) => [n.name, n.outfallType ?? '', +cp.outVol[i].toFixed(1), +cp.state.head[i].toFixed(2)]), inl: cp.report?.().inlets?.map((q, m) => [net.nodes[net.inlets[m].node].name, +(q.vol ?? q.volume ?? 0).toFixed?.(1), q.backVol]) }));
  return { case: id, offsiteIn: offIn, offsiteOut: offOut, wallSeconds: (Date.now() - t0) / 1000, series, maxDepth, end: series.at(-1), earlyHead: Number.isFinite(early) ? early : null, earlyNode, swmm: cont, totals: cp ? { ...cp.totals } : null,
    network: net ? { nodes: net.nodes.length, pipes: net.pipes.length, inlets: net.inlets.length, tideOutfalls: tidal.map(n => ({ name: n.name, ground: cellZ(n) })), offsite: net.nodes.filter(n => n.offsite).length,
      endInlet: net.inlets.some(q => q.cell === sensor || Math.hypot((q.cell % NX) - END[0], ((q.cell / NX) | 0) - south(END[1])) <= 2) } : null };
}

function score(r) {
  const rows = [], add = (check, pass, got, want) => rows.push({ check, pass: !!pass, got, want }), f = (v) => (v == null ? 'dry' : v.toFixed(3));
  const contPct = r.swmm ? Math.max(...Object.values(r.swmm).filter(Number.isFinite).map(Math.abs)) : 0;
  switch (r.case) {
    case 'T1': add('T1 sensor dry with the switch off (network with off-site outlets built)', r.maxDepth < 0.01 && r.network?.offsite > 0, `${r.maxDepth.toFixed(4)} m`, '< 0.01'); break;
    case 'T2':
      add('T2 bowl at the tide (1.46 ± 0.03 m) at 3 h', r.end.level != null && Math.abs(r.end.level - TIDE) <= 0.03, f(r.end.level), '1.460');
      add('T3 no start-up jolt (heads ≤ tide + 0.05 in the first 15 min)', r.earlyHead != null && r.earlyHead <= TIDE + 0.05, `${f(r.earlyHead)} at ${r.earlyNode}`, '≤ 1.510');
      add('T3 SWMM continuity within 1 %', Math.abs(r.swmm.errorPct) <= 1, `${r.swmm.errorPct} %`, '≤ 1 %');
      add('T6 one tide outfall, in the bay (ground < 0), street end keeps an inlet', r.network.tideOutfalls.length === 1 && r.network.tideOutfalls[0].ground < 0 && r.network.endInlet, JSON.stringify(r.network.tideOutfalls) + ` endInlet ${r.network.endInlet}`, 'ground < 0');
      break;
    case 'M0': add('M0 mapped outfall, switch off: free outfall, bowl dry', r.maxDepth < 0.01 && r.network && r.network.tideOutfalls.length === 0, `${r.maxDepth.toFixed(4)} m, ${r.network?.tideOutfalls.length} tide outfalls`, '< 0.01, 0'); break;
    case 'M1':
      add('M1 bowl at the tide (1.46 ± 0.03 m) at 3 h through the mapped outfall', r.end.level != null && Math.abs(r.end.level - TIDE) <= 0.03, f(r.end.level), '1.460');
      add('M1 one tide outfall, in the bay (ground < 0)', r.network.tideOutfalls.length === 1 && r.network.tideOutfalls[0].ground < 0, JSON.stringify(r.network.tideOutfalls), 'ground < 0');
      add('M1 SWMM continuity within 1 %', contPct <= 1, `${contPct.toFixed(2)} %`, '≤ 1 %'); break;
    case 'M2': add('M2 no mapped outfall, 4 m shore distance: no network, dry', !r.network && r.maxDepth < 0.01, `${r.maxDepth.toFixed(4)} m, network ${!!r.network}`, 'none, dry'); break;
    case 'T4': add('T4 dry when the tide is below the street', r.maxDepth < 0.01, `${r.maxDepth.toFixed(4)} m`, '< 0.01'); break;
    case 'T5': add('T5 bowl drains back after the tide falls (< 0.03 m at 7 h)', r.end.depth < 0.03, `${r.end.depth.toFixed(3)} m (peak ${r.maxDepth.toFixed(3)})`, '< 0.03'); break;
    case 'D1': add('D1 (no rule) off-site outlets left free: level at 8 h', true, `${f(r.end.level)} vs tide 1.460; ${r.offsiteOut.toFixed(0)} m³ left through the off-site outlets`, 'reported'); break;
    case 'T7':
      add('T7 bowl at the tide with an edge outlet (1.46 ± 0.05 m) at 8 h', r.end.level != null && Math.abs(r.end.level - TIDE) <= 0.05, f(r.end.level), '1.460');
      add('T7 nothing enters through the off-site outlet', r.offsiteIn <= 1e-3, `${r.offsiteIn.toFixed(3)} m³ in, ${r.offsiteOut.toFixed(1)} m³ out`, '0');
      add('T9 SWMM continuity within 1 % with gated outlets (T7 scene)', Math.abs(r.swmm.errorPct) <= 1, `${r.swmm.errorPct} %`, '≤ 1 %'); break;
    case 'T8': add('T8 low tide: the bowl drains through the pipes (< 0.02 m at 3 h)', r.end.depth < 0.02, `${r.end.depth.toFixed(3)} m`, '< 0.02');
      add('T9 SWMM continuity within 1 % with gated outlets (T8 scene; -7.06 % before the fix)', Math.abs(r.swmm.errorPct) <= 1, `${r.swmm.errorPct} % (in ${r.swmm.externalInflow} out ${r.swmm.externalOutflow} stored ${r.swmm.finalStored})`, '≤ 1 %'); break;
  }
  return rows;
}

const argv = process.argv.slice(2), pick = argv.includes('--cases') ? argv[argv.indexOf('--cases') + 1].split(',') : Object.keys(CASES);
const out = { run: new Date().toISOString(), cases: [] }; let fails = 0;
for (const id of pick) {
  const r = await runCase(id, console.log), rows = score(r);
  for (const x of rows) { console.log(`${x.pass ? 'PASS' : 'FAIL'}  ${x.check}  got ${x.got}  want ${x.want}`); if (!x.pass) fails++; }
  out.cases.push({ ...r, rows });
}
fs.mkdirSync(path.join(here, 'results'), { recursive: true });
const file = path.join(here, 'results', out.run.replace(/[-:]/g, '').slice(0, 13) + 'Z.json');
fs.writeFileSync(file, JSON.stringify(out, null, 1)); console.log(`${fails ? fails + ' check(s) failed' : 'all checks passed'}  → ${path.relative(process.cwd(), file)}`);
if (argv.includes('--check') && fails) process.exit(1);
