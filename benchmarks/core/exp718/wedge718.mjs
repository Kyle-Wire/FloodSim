// Core EXP-2026-718 post hoc (T1 hand formula, not scored): SWMM books a conduit as L (a1 + a2) / 2 from its end depths
// (dwflow.c), but a level pool in a sloped pipe holds the integral of a(y(x)) along it. Is the gate-free remainder that gap?
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { loadSWMM, SWMM } from '../../../src/swmm.js';
const here = path.dirname(fileURLToPath(import.meta.url));
const base = fs.readFileSync(path.join(here, 'v1-K5-local.inp'), 'utf8'), X = JSON.parse(fs.readFileSync(path.join(here, 'v1-K5-local.exchange.json'), 'utf8'));
const deadEnd = (inp) => inp.replace(/^O1 .*$/m, 'OX               -5.000     FREE                        NO').replace(/^(J0 .*)$/m, '$1\nJ1               -0.600     30.000     0          0          0').replace(/^(C0\s+J0\s+)O1/m, '$1J1').replace(/^O1(\s+61\.00 75\.00)$/m, 'J1$1\nOX               90.00 75.00');
const D = 0.6, R = D / 2, L = 44, z0 = -0.3, z1 = -0.6;
const area = (y) => { y = Math.max(0, Math.min(D, y)); const th = 2 * Math.acos((R - y) / R); return R * R * (th - Math.sin(th)) / 2; };
const j = X.nodes.indexOf('J0');
for (const cap of [2, 4, 6, 8, 10, 12]) {
  const s = await loadSWMM(); s.open(deadEnd(base)); const j0 = s.index('NODE', 'J0'), j1 = s.index('NODE', 'J1'); let prev = 0, tPrev = 0, asked = 0, h0 = 0, h1 = 0;
  for (const row of X.rows) { const t = row[0], dt = t - tPrev; if (!(dt > 0)) continue; let v = row[1 + j] - prev; prev = row[1 + j]; if (asked + v > cap) v = Math.max(0, cap - asked); asked += v; s.setLatFlow(j0, v / dt); s.stepTo(t); tPrev = t; h0 = s.node('HEAD', j0); h1 = s.node('HEAD', j1); }
  const c = SWMM.continuity(s.finish(), s.shaft), lossM3 = c.errorPct / 100 * asked;
  const trap = L * (area(h0 - z0) + area(h1 - z1)) / 2; let integ = 0; const n = 2000; for (let i = 0; i < n; i++) { const x = (i + 0.5) / n, h = h0 + (h1 - h0) * x; integ += area(h - (z0 + (z1 - z0) * x)) * L / n; }
  console.log(JSON.stringify({ askedM3: cap, rawPct: c.errorPct, lossM3: +lossM3.toFixed(3), h0: +h0.toFixed(3), h1: +h1.toFixed(3), trapM3: +trap.toFixed(3), integralM3: +integ.toFixed(3), wedgeM3: +(integ - trap).toFixed(3) }));
}
