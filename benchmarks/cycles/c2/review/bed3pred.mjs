// Review check B, step 2: BED-3 (src/bed3.js, ungauged inputs) at each measurement's own flow and at Q2. The 10 gauges were
// held out of BED-3's training (bed3/PROTOCOL.md). Writes %TEMP%/reviewB-pred.json.
import fs from 'node:fs'; import path from 'node:path'; import { loadBed3, bed3Predict } from '../../../../src/bed3.js';
await loadBed3(); const T = process.env.TEMP, J = JSON.parse(fs.readFileSync(path.join(T, 'reviewB-meas.json'), 'utf8'));
for (const s of J.sites) { const a = { areaKm2: s.areaKm2, q2: s.q2, lat: s.lat, lon: s.lon, alt: s.alt }; s.bf = bed3Predict(a); for (const r of s.rows) if (r.q > 0) { const p = bed3Predict({ ...a, q: r.q }); r.pW = p.W; r.pD = p.D; r.pMax = p.Dmax; r.pBand = p.band.D; } }
fs.writeFileSync(path.join(T, 'reviewB-pred.json'), JSON.stringify(J));
