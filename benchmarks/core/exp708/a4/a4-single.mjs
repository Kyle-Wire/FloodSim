// Core EXP-2026-708 A4 (a): single pipe, control (dead end) vs gated outfall, run on a given SWMM wasm build.
//   node a4-single.mjs <swmm.mjs url or path> <label>   -> prints JSON lines; out = SWMM's own system outflow (report)
// 200 m, 1.5 m pipe, J0 -> outfall O1 (Gated YES); 0.05 m3/s into J0 for 40 min, then dry to 2 h (as a1-single).
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { toINP } from '../../../../src/drainage.js';
import { loadSWMM, SWMM } from '../../../../src/swmm.js';
const url = pathToFileURL(path.resolve(process.argv[2])).href, tag = process.argv[3] ?? 'build', fine = { x0: 0, y1: 0, dx: 1 };
const net = (end, gated) => ({ opts: { n: 0.013 }, pipes: [{ name: 'C0', from: 0, to: 1, L: 200, D: 1.5, inOffset: 0, outOffset: 0 }],
  nodes: [{ name: 'J0', invert: 0, depth: 3, p: [0, 0] }, end === 'dead' ? { name: 'O1', invert: -0.2, depth: 3, p: [200, 0] } : { name: 'O1', invert: -0.2, outfall: true, toStream: true, gated, p: [200, 0] },
    ...(end === 'dead' ? [{ name: 'OX', invert: -5, outfall: true, p: [300, 0] }] : [])] });
const Q = 0.05, rows = [];
const outflow = (rpt) => +(rpt.match(/External Outflow \.+\s+[\d.]+\s+([\d.]+)/)?.[1] ?? NaN) * 1000;   // 10^6 L -> m3
for (const stage of [1.5, 0.4, 0, -0.2]) for (const [label, n] of [['control (dead end)', net('dead')], ['gated', net('out', true)], ['ungated', net('out', false)]]) {
  if (label.startsWith('control') && stage !== 1.5) continue;
  const inp = toINP(n, fine, { durationS: 7200 }), s = await loadSWMM(url); s.open(inp);
  const j0 = s.index('NODE', 'J0'), o1 = s.index('NODE', label.startsWith('control') ? 'OX' : 'O1'), lk = s.index('LINK', 'C0');
  let linkOut = 0, back = 0, toggles = 0, lastPos = null; const at = {}, trace = [];
  for (let m = 0; m < 120; m++) { for (let k = 0; k < 60; k++) { if (!label.startsWith('control')) s.setOutfallStage(o1, Math.max(-0.2, stage)); s.setLatFlow(j0, m < 40 ? Q : 0); s.stride(1);
      const f = s.link('FLOW', lk); if (f > 0) linkOut += f; else back -= f; const pos = f > 1e-6; if (lastPos !== null && pos !== lastPos) toggles++; lastPos = pos; }
    if ([10, 40, 120].includes(m + 1)) at[m + 1] = +s.node('DEPTH', j0).toFixed(4);
    if ((m + 1) % 10 === 0) trace.push([m + 1, +s.node('DEPTH', j0).toFixed(4), +s.node('DEPTH', s.index('NODE', 'O1')).toFixed(4)]); }
  const rpt = s.finish(), c = SWMM.continuity(rpt, s.shaft);
  const r = { tag, stage, label, J0: at, linkFlowOutM3: +linkOut.toFixed(2), systemOutM3: +outflow(rpt).toFixed(2), backM3: +back.toFixed(3), inM3: Q * 2400, toggles, swmmErrorPct: c.errorPct, bookedPct: c.bookedPct ?? null, trace };
  rows.push(r); console.log(JSON.stringify(r));
}
