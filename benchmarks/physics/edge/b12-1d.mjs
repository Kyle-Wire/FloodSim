// Edge sandbox B12 (CASES.md): connected 1D step as the river spills over a ridge. node benchmarks/physics/edge/b12-1d.mjs
import { stepUp, sectionHydraulics } from '../../../src/outlet.js';
const bedB = (y) => { const a = Math.abs(y); return a <= 20 ? 0 : a <= 330 ? 3 + 0.001 * (a - 20) : a <= 400 ? 8 : a <= 900 ? 2 : 10; };
const mk = (x) => { const s = [], z = [], n = []; for (let y = -919; y <= 919; y += 4) { s.push(y); z.push(100 + x / 2000 + bedB(y)); n.push(Math.abs(y) <= 20 ? 0.035 : 0.06); } return { x, s, z, n, connected: true }; };
const secs = Array.from({ length: 16 }, (_, i) => mk(i * 200));
// normal depth at the edge for each Q (connected), by bisection on Manning
const normal = (Q) => { let lo = 100.01, hi = 130; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2, h = sectionHydraulics(secs[0], m); (h.K * Math.sqrt(1 / 2000) < Q) ? lo = m : hi = m; } return (lo + hi) / 2; };
let prev = null, bad = [], maxJump = 0;
for (let Q = 100; Q <= 6000; Q *= 1.05) {
  const ws = stepUp(secs, Q, normal(Q)).ws - (100 + 3000 / 2000);
  if (prev !== null) { maxJump = Math.max(maxJump, Math.abs(ws - prev)); if (ws < prev - 1e-6) bad.push(`drop at Q ${Q.toFixed(0)}`); if (ws - prev > 0.5) bad.push(`jump ${(ws - prev).toFixed(2)} m at Q ${Q.toFixed(0)}`); }
  if (ws > 13 && ws < 20) bad.push(`level ${ws.toFixed(2)} at Q ${Q.toFixed(0)}`);
  prev = ws;
}
console.log(bad.length ? 'FAIL ' + bad.slice(0, 8).join('; ') : 'PASS', `max step ${maxJump.toFixed(3)} m, last level ${prev.toFixed(2)} m`);
