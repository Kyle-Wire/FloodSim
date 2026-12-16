// Core EXP-2026-708 A3 (a), (b): `gateMirror` with a 1 cm margin on the single pipe, before it is built into the coupler. A gated outfall's
// stage before each step = max(invert, min(external level, head of the node upstream of its conduit)).
// Same pipes as a1-single.mjs (200 m, 1.5 m, 120 m3 in 40 min; dead-end control) and a1-falling.mjs (44 m, 0.6 m, K7 tide).
//   node benchmarks/core/exp708/a2-single.mjs  -> a3-single.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toINP } from '../../../src/drainage.js';
import { loadSWMM, SWMM } from '../../../src/swmm.js';
const here = path.dirname(fileURLToPath(import.meta.url)), fine = { x0: 0, y1: 0, dx: 1 };
const net = (end) => ({ opts: { n: 0.013 }, pipes: [{ name: 'C0', from: 0, to: 1, L: 200, D: 1.5, inOffset: 0, outOffset: 0 }],
  nodes: [{ name: 'J0', invert: 0, depth: 3, p: [0, 0] }, end === 'dead' ? { name: 'O1', invert: -0.2, depth: 3, p: [200, 0] } : { name: 'O1', invert: -0.2, outfall: true, toStream: true, gated: true, p: [200, 0] },
    ...(end === 'dead' ? [{ name: 'OX', invert: -5, outfall: true, p: [300, 0] }] : [])] });
const runs = [], Q = 0.05, M = +(process.env.A3_MARGIN ?? 0.01);
async function single(stage, mode) { // mode: control | off | step | min60
  const n = net(mode === 'control' ? 'dead' : 'out'), s = await loadSWMM(); s.open(toINP(n, fine, { durationS: 7200 }));
  const j0 = s.index('NODE', 'J0'), o1 = s.index('NODE', mode === 'control' ? 'OX' : 'O1'), c0 = s.index('LINK', 'C0'), inv = -0.2;
  let out = 0, back = 0; const at = {};
  for (let k = 0; k < 7200; k++) {
    if (mode !== 'control') { let L = stage; if ((mode === 'step') || (mode === 'min60' && k % 60 === 0)) L = Math.min(stage, s.node('HEAD', j0) + M); if (mode === 'min60' && k % 60) L = s._last ?? L; s._last = L; s.setOutfallStage(o1, Math.max(inv, L)); }
    s.setLatFlow(j0, k < 2400 ? Q : 0); s.stride(1);
    if (mode !== 'control') { const f = s.link('FLOW', c0); if (f > 0) out += f; else back -= f; }
    if ([600, 2400, 7200].includes(k + 1)) at[(k + 1) / 60] = +s.node('DEPTH', j0).toFixed(4);
  }
  const c = SWMM.continuity(s.finish(), s.shaft); s.dispose?.();
  return { case: 'single', stage, mode, J0: at, outM3: +out.toFixed(3), backM3: +back.toFixed(3), inM3: Q * 2400, swmmErrorPct: c.errorPct, bookedPct: c.bookedPct };
}
async function falling(mode) {
  const n = { opts: { n: 0.013 }, pipes: [{ name: 'C0', from: 0, to: 1, L: 44, D: 0.6, inOffset: 0, outOffset: 0 }],
    nodes: [{ name: 'J0', invert: -0.3, depth: 1.5, p: [0, 0] }, { name: 'O1', invert: -0.6, outfall: true, toStream: true, gated: true, p: [44, 0] }] };
  const tide = (t) => (t <= 7200 ? 1.5 : t >= 10800 ? -0.8 : 1.5 - 2.3 * (t - 7200) / 3600), q0 = 0.005;
  const s = await loadSWMM(); s.open(toINP(n, fine, { durationS: 18000 })); const j0 = s.index('NODE', 'J0'), o1 = s.index('NODE', 'O1'), c0 = s.index('LINK', 'C0');
  let out = 0, back = 0, inV = 0; const at = {};
  for (let t = 0; t < 18000; t++) { const L = mode === 'step' ? Math.min(tide(t), s.node('HEAD', j0) + M) : tide(t); s.setOutfallStage(o1, Math.max(-0.6, L));
    const q = t < 2400 ? q0 : 0; s.setLatFlow(j0, q); s.stride(1); inV += q; const f = s.link('FLOW', c0); if (f > 0) out += f; else back -= f;
    if ((t + 1) % 3600 === 0) at[(t + 1) / 3600] = +s.node('DEPTH', j0).toFixed(4); }
  const c = SWMM.continuity(s.finish(), s.shaft); s.dispose?.();
  return { case: 'falling', mode, J0: at, inM3: +inV.toFixed(2), outM3: +out.toFixed(3), backM3: +back.toFixed(3), swmmErrorPct: c.errorPct, bookedPct: c.bookedPct };
}
for (const st of [1.5, 0.4, 0, -0.2]) for (const m of ['control', 'off', 'step', 'min60']) { if (m === 'control' && st !== 1.5) continue; const r = await single(st, m); runs.push(r); console.log(JSON.stringify(r)); }
for (const m of ['off', 'step']) { const r = await falling(m); runs.push(r); console.log(JSON.stringify(r)); }
const ctl = runs.find(r => r.mode === 'control'), g = (st, m) => runs.find(r => r.case === 'single' && r.stage === st && r.mode === m);
const fs1 = runs.find(r => r.case === 'falling' && r.mode === 'step');
const a = { j0Diff15: +(g(1.5, 'step').J0[40] - ctl.J0[40]).toFixed(4), leak15: +(g(1.5, 'step').outM3 / 120).toFixed(4), raw15: g(1.5, 'step').swmmErrorPct,
  leak60: +(g(1.5, 'min60').outM3 / 120).toFixed(4), freeSame: JSON.stringify({ ...g(-0.2, 'step'), mode: 0 }) === JSON.stringify({ ...g(-0.2, 'off'), mode: 0 }) };
a.passA = Math.abs(a.j0Diff15) <= 0.01 && a.leak15 <= 0.01 && Math.abs(a.raw15) <= 1 && a.freeSame;
const b = { out: fs1.outM3, in: fs1.inM3, raw: fs1.swmmErrorPct }; b.passB = fs1.outM3 <= fs1.inM3 + 0.5 && Math.abs(fs1.swmmErrorPct) <= 1;
console.log('A3 (a)', JSON.stringify(a)); console.log('A3 (b)', JSON.stringify(b));
fs.writeFileSync(path.join(here, 'a3-single.json'), JSON.stringify({ written: new Date().toISOString(), runs, a, b }, null, 1));
