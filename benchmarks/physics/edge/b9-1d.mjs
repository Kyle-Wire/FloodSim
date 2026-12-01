// B9, the 1D side: FloodSim's own section cutter and standard step (src/outlet.js) on B9's ground, as CHI's E4 tool
// uses them (sections widened until neither end is under water), with every panel counted (as E4 ran) and with only
// water connected to the channel counted (the fix). Edge held at normal depth. → raw/B9-1d.json
import fs from 'node:fs';
import { cutSections, stepUp } from '../../../src/outlet.js';
import { V, bedAt } from './ref.mjs';
const bed9 = (y) => { const a = Math.abs(y); return a <= 330 ? bedAt(y) : a <= 400 ? 8 : a <= 900 ? 2 : 10; };
const ground = (x, y) => V.z0 + V.S * x + bed9(y);
const line = [[0, 0], [V.Lx, 0]], yn = 4.335, ws0 = V.z0 + yn;
const out = {};
for (const connected of [false, true]) {
  let r, half;
  for (half of [300, 600, 1200]) {
    const secs = cutSections(line, ground, { spacing: 200, half: Math.min(half, 919), step: 4, dc: 0, n: { chan: V.nCh, bank: 0.06 } }).map(s => ({ ...s, connected }));
    r = stepUp(secs, V.Q, ws0);
    const glass = secs.filter((s, i) => r.profile[i] > s.z[0] || r.profile[i] > s.z.at(-1)).length;
    if (!glass) { r.secs = secs; break; }
  }
  const at = (x) => +(r.profile[Math.round(x / 200)] - (V.z0 + V.S * x)).toFixed(3);
  out[connected ? 'connected' : 'all_panels'] = { half_m: half, ws: [500, 1000, 2000, 3000].map(x => [x, at(x)]) };
}
fs.mkdirSync('raw', { recursive: true }); fs.writeFileSync('raw/B9-1d.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
