// Sandbox check for corridor.mjs (RT-2 Revision 4), answers fixed before it ran:
//   1. a straight reach: the old ring and the new one both cross themselves 0 times, and the new ring's area is within
//      1 % of the strip area (the fix changes nothing where nothing was wrong). Revised after the first run (seen: check 2
//      left 29 of 8,688 section points outside, at thin strip tips): the mask now grows one 6 m cell, which adds the
//      perimeter × 6 m, 2.2 % here; the bound is now 3 %;
//   2. a winding reach (sine, amplitude 600 m, wavelength 1,500 m, half-widths 1,500 m, as at the cap): the old ring
//      crosses itself (> 0), the new ring 0 times; every channel point and every point on every section line is inside
//      the new ring (no sink can sit on the river);
//   3. the same winding reach with half-widths 60 m (a narrow corridor): new ring 0 crossings, channel points inside.
//   node benchmarks/rating/rt2/corridor-check.mjs   (exit 1 on any failure)
import { corridorRing, selfCrossings } from './corridor.mjs';

const inPoly = (P, [x, y]) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
const area = (P) => Math.abs(P.reduce((a, p, i) => { const q = P[(i + 1) % P.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
function reach(f, len, half, step = 100) {
  const out = [];
  for (let s = 0; s <= len; s += step) { const x = s, y = f(s), d = (f(s + 1) - f(s - 1)) / 2, n = Math.hypot(1, d), ux = 1 / n, uy = d / n;
    out.push({ c: { x, y }, L: [x - uy * half, y + ux * half], R: [x + uy * half, y - ux * half] }); }
  return out;
}
const oldRing = (S) => [...S.map(s => s.L), ...[...S].reverse().map(s => s.R)];
let fail = 0; const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${msg}`); if (!ok) fail++; };

{ const S = reach(() => 0, 5000, 300), r = corridorRing(S), a = area(r), want = 5000 * 600;
  check(selfCrossings(oldRing(S)) === 0 && selfCrossings(r) === 0, `1 straight: crossings old ${selfCrossings(oldRing(S))}, new ${selfCrossings(r)}`);
  check(Math.abs(a / want - 1) <= 0.03, `1 straight: area ${(a / 1e6).toFixed(3)} km² vs strips ${(want / 1e6).toFixed(3)} km² (${r.length} corners)`); }
{ const S = reach(s => 600 * Math.sin(2 * Math.PI * s / 1500), 9000, 1500, 50), r = corridorRing(S), old = selfCrossings(oldRing(S)), now = selfCrossings(r);
  check(old > 0 && now === 0, `2 winding, 1,500 m: crossings old ${old}, new ${now} (${r.length} corners)`);
  let miss = 0, tot = 0; for (const s of S) for (let t = 0.02; t <= 0.98; t += 0.04) for (const side of [s.L, s.R]) { tot++; if (!inPoly(r, [s.c.x + t * (side[0] - s.c.x), s.c.y + t * (side[1] - s.c.y)])) miss++; }
  const chMiss = S.filter(s => !inPoly(r, [s.c.x, s.c.y])).length;
  check(miss === 0 && chMiss === 0, `2 winding: section points outside ${miss} of ${tot}; channel points outside ${chMiss}`); }
{ const S = reach(s => 600 * Math.sin(2 * Math.PI * s / 1500), 9000, 60, 25), r = corridorRing(S), now = selfCrossings(r), chMiss = S.filter(s => !inPoly(r, [s.c.x, s.c.y])).length;
  check(now === 0 && chMiss === 0, `3 winding, 60 m: crossings new ${now}, channel points outside ${chMiss} (old ${selfCrossings(oldRing(S))})`); }
process.exit(fail ? 1 : 0);
