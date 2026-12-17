// Core EXP-2026-718 post hoc (not scored): the 8 m3 gate-free fill at other routing steps, and with a filled start.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { loadSWMM, SWMM } from '../../../src/swmm.js';
const here = path.dirname(fileURLToPath(import.meta.url));
const base = fs.readFileSync(path.join(here, 'v1-K5-local.inp'), 'utf8'), X = JSON.parse(fs.readFileSync(path.join(here, 'v1-K5-local.exchange.json'), 'utf8'));
const deadEnd = (inp) => inp.replace(/^O1 .*$/m, 'OX               -5.000     FREE                        NO').replace(/^(J0 .*)$/m, '$1\nJ1               -0.600     30.000     0          0          0').replace(/^(C0\s+J0\s+)O1/m, '$1J1').replace(/^O1(\s+61\.00 75\.00)$/m, 'J1$1\nOX               90.00 75.00');
const opt = (inp, k, v) => inp.replace(new RegExp(`^${k} .*$`, 'm'), `${k} ${v}`), j = X.nodes.indexOf('J0');
for (const [name, edit, cap] of [['8m3 step1', (i) => i, 8], ['8m3 step0.25 fixed', (i) => opt(opt(i, 'ROUTING_STEP', 0.25), 'VARIABLE_STEP', 0), 8], ['4m3 step1', (i) => i, 4], ['12m3 step1', (i) => i, 12], ['8m3 minsurf0.1', (i) => opt(i, 'MIN_SURFAREA', 0.1), 8]]) {
  const s = await loadSWMM(); s.open(edit(deadEnd(base))); const j0 = s.index('NODE', 'J0'); let prev = 0, tPrev = 0, asked = 0;
  for (const row of X.rows) { const t = row[0], dt = t - tPrev; if (!(dt > 0)) continue; let v = row[1 + j] - prev; prev = row[1 + j]; if (asked + v > cap) v = Math.max(0, cap - asked); asked += v; s.setLatFlow(j0, v / dt); s.stepTo(t); tPrev = t; }
  const c = SWMM.continuity(s.finish(), s.shaft); console.log(JSON.stringify({ case: name, asked: +asked.toFixed(2), raw: c.errorPct, shaft: c.correctedPct, j0head: +s.node('HEAD', j0).toFixed(3) }));
}
