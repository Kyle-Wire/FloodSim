// SAT-W1: BED-3 (ungauged, src/bed3.js) width at each measurement's flow.  node bed3w.mjs in.json out.json
// in: [{ areaKm2, q2, q, lat, lon, alt }] -> out: [{ W, Wp10, Wp90 }]
import fs from 'node:fs';
import { loadBed3, bed3Predict } from '../../../src/bed3.js';
await loadBed3();
const rows = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
fs.writeFileSync(process.argv[3], JSON.stringify(rows.map(r => { const p = bed3Predict(r); return { W: p.W, Wp10: p.band.W[0], Wp90: p.band.W[1] }; })));
