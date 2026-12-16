// Core EXP-2026-708 A1 (a) and (d): the single pipe built through toINP with gateOrifice, against the dead-end control
// built the same way. 200 m, 1.5 m pipe, J0 -> outfall O1; 0.05 m3/s into J0 for 40 min, then dry to 2 h.
//   node benchmarks/core/exp708/a1-single.mjs [old drainage.js copy for the byte check]  -> a1-single.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { toINP } from '../../../src/drainage.js';
import { loadSWMM, SWMM } from '../../../src/swmm.js';
const here = path.dirname(fileURLToPath(import.meta.url)), fine = { x0: 0, y1: 0, dx: 1 };
const net = (end, gated) => ({ opts: { n: 0.013 }, pipes: [{ name: 'C0', from: 0, to: 1, L: 200, D: 1.5, inOffset: 0, outOffset: 0 }],
  nodes: [{ name: 'J0', invert: 0, depth: 3, p: [0, 0] }, end === 'dead' ? { name: 'O1', invert: -0.2, depth: 3, p: [200, 0] } : { name: 'O1', invert: -0.2, outfall: true, toStream: true, gated, p: [200, 0] },
    ...(end === 'dead' ? [{ name: 'OX', invert: -5, outfall: true, p: [300, 0] }] : [])] });
const runs = [], Q = 0.05;
for (const stage of [1.5, 0.4, 0, -0.2]) for (const [label, n, o] of [['control (dead end)', net('dead'), {}], ['gated, option off', net('out', true), {}], ['gated, gateOrifice', net('out', true), { gateOrifice: true }]]) {
  if (label.startsWith('control') && stage !== 1.5) continue;
  const inp = toINP(n, fine, { durationS: 7200, ...o }), s = await loadSWMM(); s.open(inp);
  const j0 = s.index('NODE', 'J0'), o1 = s.index('NODE', n.nodes.find(x => x.outfall && x.name === 'O1') ? 'O1' : 'OX'), lk = s.index('LINK', o.gateOrifice ? 'O1_G' : 'C0');
  let out = 0, back = 0; const at = {};
  for (let m = 0; m < 120; m++) { for (let k = 0; k < 60; k++) { if (!label.startsWith('control')) s.setOutfallStage(o1, Math.max(-0.2, stage)); s.setLatFlow(j0, m < 40 ? Q : 0); s.stride(1);
    if (!label.startsWith('control')) { const f = s.link('FLOW', lk); if (f > 0) out += f; else back -= f; } }
    if ([10, 40, 120].includes(m + 1)) at[m + 1] = +s.node('DEPTH', j0).toFixed(4); }
  const c = SWMM.continuity(s.finish(), s.shaft);
  runs.push({ stage, label, J0: at, outM3: +out.toFixed(2), backM3: +back.toFixed(3), inM3: Q * 2400, swmmErrorPct: c.errorPct, fullyCorrectedPct: c.fullyCorrectedPct ?? null });
  console.log(`stage ${String(stage).padStart(4)}  ${label.padEnd(20)} J0 ${JSON.stringify(at)}  out ${out.toFixed(1)} back ${back.toFixed(2)} of ${Q * 2400} m3  SWMM ${c.errorPct} %`);
}
// (d) byte checks: an ungated network writes the same text with the option on; option off writes what the old toINP wrote
const ungated = net('out', false), checks = { ungatedOnEqualsOff: toINP(ungated, fine, { gateOrifice: true }) === toINP(ungated, fine) };
if (process.argv[2]) { const old = await import(pathToFileURL(path.resolve(process.argv[2])).href);
  checks.offEqualsOldGated = old.toINP(net('out', true), fine) === toINP(net('out', true), fine);
  checks.offEqualsOldUngated = old.toINP(ungated, fine) === toINP(ungated, fine); }
console.log('byte checks', JSON.stringify(checks));
const ctl = runs.find(r => r.label.startsWith('control')), on15 = runs.find(r => r.stage === 1.5 && r.label === 'gated, gateOrifice'), free = runs.find(r => r.stage === -0.2 && r.label === 'gated, gateOrifice');
const a = { j0Diff: +(on15.J0[40] - ctl.J0[40]).toFixed(4), passJ0: Math.abs(on15.J0[40] - ctl.J0[40]) <= 0.01, freeShare: +(free.outM3 / free.inM3).toFixed(4), passFree: free.outM3 >= 0.95 * free.inM3 && free.backM3 < 1e-6 };
console.log('A1 (a)', JSON.stringify(a));
fs.writeFileSync(path.join(here, 'a1-single.json'), JSON.stringify({ written: new Date().toISOString(), runs, checks, a }, null, 1));
