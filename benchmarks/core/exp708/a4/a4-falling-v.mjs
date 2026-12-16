// Core EXP-2026-708 A4 (b): K7's falling tide on the 44 m single pipe (as a1-falling), on a given SWMM wasm build.
// 0.005 m3/s into J0 for 40 min; stage 1.5 m to 2 h, falling to -0.8 m by 3 h, held to 5 h. Gated outfall, no options.
//   node a4-falling.mjs <swmm.mjs path> <label>   (out = SWMM's own system outflow from its report)
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { toINP } from '../../../../src/drainage.js';
import { loadSWMM, SWMM } from '../../../../src/swmm.js';
const url = pathToFileURL(path.resolve(process.argv[2])).href, tag = process.argv[3] ?? 'build', fine = { x0: 0, y1: 0, dx: 1 };
const net = () => ({ opts: { n: 0.013 }, pipes: [{ name: 'C0', from: 0, to: 1, L: +(process.env.PL ?? 44), D: +(process.env.PD ?? 0.6), inOffset: 0, outOffset: 0 }],
  nodes: [{ name: 'J0', invert: +(process.env.J0INV ?? -0.3), depth: 1.5, p: [0, 0] }, { name: 'O1', invert: -0.6, outfall: true, toStream: true, gated: true, p: [44, 0] }] });
const tide = (t) => (t <= 7200 ? 1.5 : t >= 10800 ? -0.8 : 1.5 - 2.3 * (t - 7200) / 3600), Q = 0.005;
const outflow = (rpt) => +(rpt.match(/External Outflow \.+\s+[\d.]+\s+([\d.]+)/)?.[1] ?? NaN) * 1000;
const s = await loadSWMM(url); s.open(toINP(net(), fine, { durationS: 18000 }));
const j0 = s.index('NODE', 'J0'), o1 = s.index('NODE', 'O1'), c0 = s.index('LINK', 'C0');
let inV = 0, linkOut = 0, toggles = 0, last = null; const rows = [];
for (let t = 0; t < 18000; t++) { s.setOutfallStage(o1, Math.max(-0.6, tide(t))); const q = t < 2400 ? Q : 0; s.setLatFlow(j0, q); s.stride(1); inV += q;
  const f = s.link('FLOW', c0); if (f > 0) linkOut += f; const pos = f > 1e-6; if (last !== null && pos !== last) toggles++; last = pos;
  if ((t + 1) % 1800 === 0) rows.push([+((t + 1) / 3600).toFixed(1), +s.node('DEPTH', j0).toFixed(3), +s.node('DEPTH', o1).toFixed(3), +linkOut.toFixed(2)]); }
const rpt = s.finish(), c = SWMM.continuity(rpt, s.shaft);
console.log(JSON.stringify({ tag, inM3: +inV.toFixed(2), systemOutM3: +outflow(rpt).toFixed(2), linkFlowOutM3: +linkOut.toFixed(2), toggles, swmmErrorPct: c.errorPct, bookedPct: c.bookedPct ?? null, rows }));
