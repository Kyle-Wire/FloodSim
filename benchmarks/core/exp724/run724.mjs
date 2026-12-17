// Core EXP-2026-724 (copy of tidal benchmarks/tidal/c5/run316.mjs, paths moved; mode C added): src startStages({ heldStart }) on build B.
// Original header: EXP-2026-316/317/318 (T2, CPU, no browser): build B SWMM books with startStage on tides the A3 check has not seen.
// run312 generalised. Reads the committed A3 .inp (app's own build B network, toINP as the app writes it) and a stage
// series, rewrites the junction InitDepths for the window's starting level the way toINP's hotStage does (junctions
// reachable from an open, ungated outfall start filled to the level, capped at the rim), then runs SWMM alone 12 h:
//   R  outfall stage every 60 s on all 36 tide outfalls (4 FREE + 32 gated NORMAL) = max(stage, invert)
//   S  R + SWMM.open(inp, { outfallStages }) at max(z0, invert) (coupler startStages, Core EXP-713)
//   H  S + the coupler's held rule (a gated outlet gets its invert while the node upstream holds < 0.01 m)
//   G  H, but a gated outfall whose upstream junction starts with < 0.01 m depth starts at its invert (EXP-317)
// Usage: node run316.mjs <case> ; case = a3 (Inwood 01311850, 19 Apr 2026, the A3 window) or a Battery date YYYYMMDD
//        (NOAA 8518750 NAVD88 6-min, tides/battery-<date>.json, 12 h centred on the day's highest reading).
import fs from 'node:fs';
import crypto from 'node:crypto';
import { loadSWMM, SWMM, inpInitDepths } from '../../../src/swmm.js';
import { startStages } from '../../../src/coupler.js';
const A3 = new URL('../../tidal/c3/exp305/a3/', import.meta.url), OUT = new URL('./results/', import.meta.url), TIDES = new URL('../../tidal/c5/', import.meta.url);
fs.mkdirSync(OUT, { recursive: true });
const CASE = process.argv[2] ?? 'a3';
let ser, HW;
if (CASE === 'a3') {
  const iv = JSON.parse(fs.readFileSync(new URL('inwood-01311850-iv-2026-04-17_19.json', A3), 'utf8'));
  const ts = iv.value.timeSeries.find(t => t.variable.variableCode[0].value === '62620');
  ser = ts.values[0].value.map(r => [Date.parse(r.dateTime), +r.value * 0.3048]).filter(([, v]) => Number.isFinite(v));
  HW = Date.parse('2026-04-19T01:54:00Z');
} else {
  const j = JSON.parse(fs.readFileSync(new URL(`tides/battery-${CASE}.json`, TIDES), 'utf8'));
  ser = j.data.map(r => [Date.parse(r.t.replace(' ', 'T') + ':00Z'), Number.parseFloat(r.v)]).filter(([, v]) => Number.isFinite(v));
  const day = ser.filter(([t]) => new Date(t).toISOString().slice(0, 10).replace(/-/g, '') === CASE);
  HW = day.reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}
ser.sort((a, b) => a[0] - b[0]);
const T0 = HW - 6 * 3600e3, T1 = HW + 6 * 3600e3, D = 12 * 3600;
const W = ser.filter(([t]) => t >= T0 - 6 * 60e3 && t <= T1 + 6 * 60e3).map(([t, v]) => [(t - T0) / 1000, v]);
const at = t => { let k = 0; while (k < W.length - 2 && W[k + 1][0] <= t) k++; const [a, va] = W[k], [b, vb] = W[k + 1]; return va + (vb - va) * Math.min(1, Math.max(0, (t - a) / (b - a))); };
let inp = fs.readFileSync(new URL('a3-swmm-alone.inp', A3), 'utf8');
const sec = s => (inp.split('[' + s + ']')[1] ?? '').split(/\n\[/)[0].split('\n').filter(l => l.trim() && !l.startsWith(';')).map(l => l.trim().split(/\s+/));
const outfalls = sec('OUTFALLS').map(a => ({ name: a[0], invert: +a[1], gated: a.at(-1) === 'YES' }));
const junc = sec('JUNCTIONS').map(a => ({ name: a[0], inv: +a[1], depth: +a[2], init: +a[3] }));
const conduits = sec('CONDUITS').map(a => [a[1], a[2]]);
const upOf = Object.fromEntries(conduits.map(([f, t]) => [t, f])); // outfall -> upstream node (one conduit per outfall)
// hotStage as toINP writes it, for this window's start level
const adj = {}; for (const [f, t] of conduits) { (adj[f] ??= []).push(t); (adj[t] ??= []).push(f); }
const hot = new Set(outfalls.filter(o => !o.gated).map(o => o.name)); const todo = [...hot];
while (todo.length) for (const j of adj[todo.pop()] ?? []) if (!hot.has(j)) { hot.add(j); todo.push(j); }
const z0 = at(0), f3 = x => x.toFixed(3);
const initOf = Object.fromEntries(junc.map(n => [n.name, hot.has(n.name) ? Math.max(0, Math.min(z0 - n.inv, n.depth)) : 0]));
// check: at the A3 start level the rewrite must give the committed InitDepths back (to the 1 mm toINP rounds inverts to);
// the a3 case keeps the committed .inp byte for byte
const reproduced = CASE === 'a3' ? junc.every(n => Math.abs(initOf[n.name] - n.init) <= 0.0011) : null;
if (CASE === "a3" && !reproduced) throw new Error('hotStage rewrite does not reproduce the A3 InitDepths');
if (CASE !== 'a3') inp = inp.replace(/(\[JUNCTIONS\][\s\S]*?)(\n\[)/, (m, body, tail) => body.split('\n').map(l => {
  const a = l.trim().split(/\s+/); if (!a[0] || l.startsWith(';') || !(a[0] in initOf)) return l;
  a[3] = f3(initOf[a[0]]); return a.map((v, k) => (k < 5 ? v.padEnd(k ? 10 : 16) : v)).join(' ');
}).join('\n') + tail);
const sha = crypto.createHash('sha256').update(inp).digest('hex');
const cells = ['J225', 'J216', 'J303'];
let vecSame = null;
async function run(mode) {
  const sw = await loadSWMM();
  const startDry = o => o.gated && upOf[o.name] && (initOf[upOf[o.name]] ?? 0) < 0.01;
  const start = mode === 'R' ? null : outfalls.map(o => [o.name, mode === 'G' && startDry(o) ? o.invert : Math.max(z0, o.invert)]);
  // C: the start vector from src (Core EXP-2026-724), on a net read from this .inp: gated outfalls are the held ones
  // (tideGate, as run316's H rule treats every gated outfall), each with its one upstream conduit
  if (mode === 'C') {
    const names = [...junc.map(n => n.name), ...outfalls.map(o => o.name)], ix = new Map(names.map((n, i) => [n, i]));
    const net = { nodes: [...junc.map(n => ({ name: n.name, invert: n.inv })), ...outfalls.map(o => ({ name: o.name, invert: o.invert, outfall: true, toStream: true, gated: o.gated, tideGate: o.gated }))],
      pipes: conduits.map(([f, t]) => ({ from: ix.get(f), to: ix.get(t) })) };
    const c = startStages(net, z0, { heldStart: true, startDepth: inpInitDepths(inp) }), g = outfalls.map(o => [o.name, startDry(o) ? o.invert : Math.max(z0, o.invert)]);
    const same = JSON.stringify(c) === JSON.stringify(g); vecSame = same; if (!same) console.log('C vector differs from G', JSON.stringify(c), JSON.stringify(g));
    start.splice(0, start.length, ...c);
  }
  sw.open(inp, start ? { outfallStages: start } : {});
  const idx = outfalls.map(o => sw.index('NODE', o.name));
  const up = outfalls.map(o => o.gated && upOf[o.name] ? [sw.index('NODE', upOf[o.name]), junc.find(n => n.name === upOf[o.name])?.inv] : null);
  const J = cells.map(s => [s, sw.index('NODE', s)]);
  let heldSteps = 0, gatedSteps = 0; const trace = []; const peak = {};
  const cross = {}; // first time J225 head reaches the sensor wet level and its own ground (EXP-318), and the stage does
  const levels = { wet: 1.263, ground225: 1.136 };
  for (let t = 0; t < D - 1;) {
    const z = at(t);
    outfalls.forEach((o, k) => {
      let L = z;
      if ((mode === 'H' || mode === 'G' || mode === 'C') && up[k]) { gatedSteps++; const [u, inv] = up[k]; if (t > 0 && sw.node('HEAD', u) - inv < 0.01) { L = o.invert; heldSteps++; } }
      sw.setOutfallStage(idx[k], Math.max(L, o.invert));
    });
    const t2 = Math.min(D, t + 60); sw.stepTo(t2); t = t2;
    const h = Object.fromEntries(J.map(([s, j]) => [s, sw.node('HEAD', j)])); const zt = at(t);
    for (const s of cells) if (!(peak[s]?.h >= h[s])) peak[s] = { h: +h[s].toFixed(4), t };
    if (!(peak.stage?.h >= zt)) peak.stage = { h: +zt.toFixed(4), t };
    for (const [k, v] of Object.entries(levels)) { if (cross['J225_' + k] == null && h.J225 >= v) cross['J225_' + k] = t; if (cross['stage_' + k] == null && zt >= v) cross['stage_' + k] = t; }
    if (t % 1800 < 60) trace.push([t, +zt.toFixed(4), ...cells.map(s => +h[s].toFixed(4))]);
  }
  const rpt = sw.finish(), books = SWMM.continuity(rpt, sw.shaft);
  return { mode, startStages: start ? start.length : 0, startAtInvert: start ? start.filter(([n, z]) => z === outfalls.find(o => o.name === n).invert && z > z0).length : 0,
    edge: { startM3: +(sw.shaft?.edgeStart ?? NaN).toFixed(3), endM3: +(sw.shaft?.edgeEnd ?? NaN).toFixed(3) },
    vecSame: mode === 'C' ? vecSame : undefined, heldShare: gatedSteps ? +(heldSteps / gatedSteps).toFixed(4) : null, peak, cross, books, trace };
}
const res = { case: CASE, hw: new Date(HW).toISOString(), z0: +z0.toFixed(3), stagePeak: +Math.max(...W.map(w => w[1])).toFixed(3), inpSha: sha, reproducedA3Init: reproduced,
  hotJunctions: [...hot].filter(n => n in initOf).length, gatedStartDry: outfalls.filter(o => o.gated && upOf[o.name] && (initOf[upOf[o.name]] ?? 0) < 0.01).length, runs: [] };
for (const m of (process.env.EXP724_MODES ?? 'S,G,C').split(',')) {
  const r = await run(m); res.runs.push(r); const b = r.books;
  console.log(CASE, m, 'raw', b.errorPct, 'full', b.fullyCorrectedPct, 'booked', b.bookedPct, 'jump', b.startJumpM3, 'edge', b.edgeHalfM3, 'in', b.externalInflow, 'out', b.externalOutflow, 'held', r.heldShare);
}
fs.writeFileSync(new URL(`exp724-${CASE}.json`, OUT), JSON.stringify(res, null, 1));
