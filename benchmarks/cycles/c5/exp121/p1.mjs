// FloodSim/EXP-2026-121 (CPU, plan only, no solver, no level compared or printed): Great Egg Harbor near Sicklerville 01410784
// planned with RT_BACKWATER_DS=3 (rt3/build.mjs opt-in) and checked exactly as EXP-117 (../screen/screen.mjs structuresAndP1:
// structures, plan faults, edgeCheck, edgeLow). The 2 steps (14.6, 3.5 m3/s) change only the time, not the box: simulated hours
// are recomputed for 2 steps with the plan's own hold. Writes p1.json (measured levels kept only there) and prints the sizing.
//   node benchmarks/cycles/c5/exp121/p1.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
process.env.RT_BACKWATER_DS = '3'; delete process.env.RT_PEAKREF;
const { LIST, get, API, tmp, structuresAndP1 } = await import(pathToFileURL(path.join(here, '..', 'screen', 'screen.mjs')).href);
const say = (s) => console.log(s), id = '01410784', r = LIST.find(x => x.usgsId === id);
const q2 = JSON.parse(fs.readFileSync(path.join(here, '..', 'screen', 'screen.json'), 'utf8')).sites.find(x => x.id === id).screen.q2Cfs;
const e = { id, name: r.name, region: r.region, stage: null, reached: 'b', reason: null };
const stop = (stage, reason) => { e.stage = stage; e.reason = reason; say(`failed (${stage}): ${reason}`); };
const loc = await get(`${API}/monitoring-locations/items/USGS-${id}?f=json`);
const s = { ...loc.properties, lon: loc.geometry?.coordinates?.[0], lat: loc.geometry?.coordinates?.[1] };
await structuresAndP1(e, r, s, q2, '[1/1] ' + id, stop, say, 'EXP-2026-121 (in memory)');
const RATE = 26.1, STEPS = [14.611, 3.511];
if (e.p1) { const h = e.p1.holdMin * (STEPS.length + 2) / 60; e.exp121 = { rtBackwaterDs: 3, steps: STEPS, simulatedH: +h.toFixed(2), rateSPerMCellH: RATE, gpuH: +((RATE * e.p1.boxCells / 1e6 * h + 600) / 3600).toFixed(2) }; }
fs.writeFileSync(path.join(here, 'p1.json'), JSON.stringify({ experiment: 'FloodSim/EXP-2026-121', made: new Date().toISOString(), site: e }, null, 1));
const p = e.p1; if (p) say(`${id}: P1 ${p.pass ? 'PASS' : 'FAIL ' + p.why}; ${(p.boxCells / 1e6).toFixed(2)} M cells; down ${p.downM} m, up ${p.upM} m; widest half ${p.maxHalfWidthM} m; edgeLow ${p.edgeLow}; widened ${p.widened}; crossBack ${p.crossBack}; ringCross ${p.ringCross}; hold ${p.holdMin} min; 2 steps -> ${e.exp121.simulatedH} h; est ${e.exp121.gpuH} GPU h at ${RATE} s per M cell-h + 600 s`);
fs.rmSync(tmp, { recursive: true, force: true });
