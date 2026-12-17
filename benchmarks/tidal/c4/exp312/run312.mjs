// EXP-2026-312 (T2, CPU, no browser): EXP-305 A3 re-read with Core's startStage (EXP-713) and the coupler's held rule.
// Reads the committed A3 .inp (app's own build B network, toINP as the app writes it, hotStage = starting tide) and the
// cached Inwood 01311850 reply, then runs SWMM alone 12 h around high water 2026-04-19 01:54Z three ways:
//   R  as A3: every 60 s each tide outfall (OUTFALLS rows: 4 FREE + 32 gated NORMAL) gets max(tide, invert)
//   S  R + SWMM.open(inp, { outfallStages: max(z0, invert) }) on the same 36 outfalls (src/coupler.js startStages)
//   G  S with the 32 flap-gated outfalls started at their invert (Core EXP-2026-708 A8; meant for the A6 SWMM patch)
//   H  S + the coupler's held rule for the 32 tide-gated off-site outlets: invert while the node upstream holds < 0.01 m
// Prints raw, shaft-corrected and fully corrected books (SWMM.continuity with swmm.shaft), heads at high water.
import fs from 'node:fs';
import { loadSWMM, SWMM } from '../../../../src/swmm.js';
const A3 = new URL('../../c3/exp305/a3/', import.meta.url), OUT = new URL('./', import.meta.url);
// post hoc (EXP-312 A1): EXP312_SET='ROUTING_STEP 0.5;VARIABLE_STEP 0' swaps [OPTIONS] lines; EXP312_MODES='S,H'; EXP312_TAG names the json
let inp = fs.readFileSync(new URL('a3-swmm-alone.inp', A3), 'utf8');
for (const kv of (process.env.EXP312_SET ?? '').split(';').filter(Boolean)) { const [k] = kv.trim().split(/\s+/); inp = inp.replace(new RegExp('^' + k + ' .*$', 'm'), kv.trim()); }
const iv = JSON.parse(fs.readFileSync(new URL('inwood-01311850-iv-2026-04-17_19.json', A3), 'utf8'));
const ts = iv.value.timeSeries.find(t => t.variable.variableCode[0].value === '62620');
const HW = Date.parse(process.env.EXP312_HW ?? '2026-04-19T01:54:00Z'), T0 = HW - 6 * 3600e3, T1 = HW + 6 * 3600e3, D = 12 * 3600; // Core EXP-2026-708 A8: EXP312_HW picks another high water in the same record
const ser = ts.values[0].value.map(r => [Date.parse(r.dateTime), +r.value * 0.3048]).filter(([, v]) => Number.isFinite(v)).sort((a, b) => a[0] - b[0]);
const W = ser.filter(([t]) => t >= T0 - 6 * 60e3 && t <= T1 + 6 * 60e3).map(([t, v]) => [(t - T0) / 1000, v]);
const at = t => { let k = 0; while (k < W.length - 2 && W[k + 1][0] <= t) k++; const [a, va] = W[k], [b, vb] = W[k + 1]; return va + (vb - va) * Math.min(1, Math.max(0, (t - a) / (b - a))); };
const sec = s => (inp.split('[' + s + ']')[1] ?? '').split(/\n\[/)[0].split('\n').filter(l => l.trim() && !l.startsWith(';')).map(l => l.trim().split(/\s+/));
const outfalls = sec('OUTFALLS').map(a => ({ name: a[0], invert: +a[1], gated: a.at(-1) === 'YES' }));
const juncInv = Object.fromEntries(sec('JUNCTIONS').map(a => [a[0], +a[1]]));
const upOf = Object.fromEntries(sec('CONDUITS').map(a => [a[2], a[1]])); // outfall -> upstream node (one conduit per outfall)
const sha = s => import('node:crypto').then(c => c.createHash('sha256').update(s).digest('hex'));
async function run(mode) {
  const sw = await loadSWMM();
  const z0 = at(0), start = mode === 'R' ? null : outfalls.map(o => [o.name, mode === 'G' && o.gated ? o.invert : Math.max(z0, o.invert)]); // G (Core EXP-2026-708 A8): S with flap-gated outfalls at their invert
  sw.open(inp, start ? { outfallStages: start } : {});
  const idx = outfalls.map(o => sw.index('NODE', o.name));
  const up = outfalls.map(o => o.gated && upOf[o.name] ? [sw.index('NODE', upOf[o.name]), juncInv[upOf[o.name]]] : null);
  const J = ['J225', 'J216', 'J303'].map(s => [s, sw.index('NODE', s)]);
  let hw = null, heldSteps = 0, gatedSteps = 0; const maxH = {}; const trace = [];
  for (let t = 0; t < D - 1;) {
    const z = at(t);
    outfalls.forEach((o, k) => {
      let L = z;
      if (mode === 'H' && up[k]) { gatedSteps++; const [u, inv] = up[k]; if (t > 0 && sw.node('HEAD', u) - inv < 0.01) { L = o.invert; heldSteps++; } }
      sw.setOutfallStage(idx[k], Math.max(L, o.invert));
    });
    const t2 = Math.min(D, t + 60); sw.stepTo(t2); t = t2;
    const h = Object.fromEntries(J.map(([s, j]) => [s, +sw.node('HEAD', j).toFixed(3)])); for (const s in h) maxH[s] = Math.max(maxH[s] ?? -99, h[s]);
    if (t % 1800 < 60) trace.push([t, +z.toFixed(3), h.J225, h.J216, h.J303]);
    if (hw == null && t >= 6 * 3600) hw = { t, tide: +z.toFixed(3), ...h };
  }
  const rpt = sw.finish(), books = SWMM.continuity(rpt, sw.shaft);
  return { mode, startStages: start ? start.length : 0, heldShare: gatedSteps ? +(heldSteps / gatedSteps).toFixed(3) : null, hw, maxHead: maxH, books, trace };
}
const res = { set: process.env.EXP312_SET ?? '', inpSha: await sha(inp), hotStage: +at(0).toFixed(3), outfalls: outfalls.length, gated: outfalls.filter(o => o.gated).length, runs: [] };
for (const m of (process.env.EXP312_MODES ?? 'R,S,H').split(',')) { const r = await run(m); res.runs.push(r); const b = r.books; console.log(m, 'raw', b.errorPct, 'shaft', b.correctedPct, 'full', b.fullyCorrectedPct, 'init', b.initialStored, 'final', b.finalStored, 'in', b.externalInflow, 'out', b.externalOutflow, 'edge', b.edgeHalfM3, 'held', r.heldShare, JSON.stringify(r.hw)); }
fs.writeFileSync(new URL('exp312' + (process.env.EXP312_TAG ? '-' + process.env.EXP312_TAG : '') + '.json', OUT), JSON.stringify(res, null, 1));
