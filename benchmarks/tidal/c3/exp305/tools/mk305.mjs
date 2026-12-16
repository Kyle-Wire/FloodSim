// EXP-2026-305: the run project = compound's CR project (EXP-518 edg-ctl2, the settings that rebuild the CR network) with the
// replay date, the Inwood edge, rain off, stageNet and Core A1's outfall options; FloodSim's FloodNet sensors as observation
// points (positions only, no readings), and watch_points.json at the sensor and the J225 / J216 / J303 grate cells (EXP-310 build ii).
import fs from 'node:fs'; import proj4 from 'file:///C:/Users/kylew/FloodSim-b305/node_modules/proj4/dist/proj4-src.js';
const FS = 'C:/Users/kylew/FloodSim-b305/', O = 'C:/Users/kylew/sparc-scratch/tidal-c3/exp305/projects/TIDE-edgemere-2026-04-18-B35/';
const cr = JSON.parse(fs.readFileSync('C:/Users/kylew/sparc-scratch/compound-probe/exp518/projects/edg-ctl2/project.json', 'utf8'));
const B = JSON.parse(fs.readFileSync(FS + 'benchmarks/tidal/boxes.json', 'utf8')).boxes.find(b => b.key === 'edgemere');
const csvLine = (l) => { const o = []; let c = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
const [h, ...rows] = fs.readFileSync(FS + 'benchmarks/tidal/data/floodnet-sensors.csv', 'utf8').replace(/\r/g, '').split('\n').filter(Boolean).map(csvLine);
const SEN = rows.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]]))); const [w, s, e, n] = B.bbox, names = new Set([...B.scored_names, ...B.info_names]);
const obs = SEN.filter(r => names.has(r['Sensor Name']) && +r.Longitude > w && +r.Longitude < e && +r.Latitude > s && +r.Latitude < n)
  .map(r => ({ name: r['Sensor ID'], lon: +r.Longitude, lat: +r.Latitude, where: r['Sensor Name'], source: 'FloodNet NYC (NYC Open Data kb2e-tjy3); reading joined after the run' }));
const date = '2026-04-18';
const p = { ...cr, stormSrc: 'hist', inputs: { ...cr.inputs, histEvent: 'date', histDate: date, tideSite: '01311850', histDry: true, stageNet: true, outfallCity: true, outfallReach: '75' },
  hist: { event: 'date', label: 'Another date…', date }, obs, name: 'TIDE-edgemere-2026-04-18-B35' };
// watch points: grate cells from EXP-310 build (ii)
const x = JSON.parse(fs.readFileSync('C:/Users/kylew/sparc-scratch/tidal-c3/exp310/raw/edgemere-310.json', 'utf8')), f = x.fine, W = f.nx;
const utm = `+proj=utm +zone=${f.zone} +datum=WGS84 +units=m +no_defs`, ll = (i, j) => proj4(utm, 'EPSG:4326', [f.x0 + (i + 0.5) * f.dx, f.y1 - (j + 0.5) * f.dx]);
const pts = [{ name: 'Beach 35 St sensor (A5 5 m)', lon: -73.7678, lat: 40.5966, radiusM: 5 }];
for (const g of x.nets.ii.inlets.filter(g => ['J225', 'J216', 'J303'].includes(g.nodeName))) { const [lon, lat] = ll(g.fineCell % W, Math.floor(g.fineCell / W)); pts.push({ name: `${g.nodeName} grate cell ${g.fineCell}`, lon: +lon.toFixed(7), lat: +lat.toFixed(7), radiusM: 1 }); }
fs.writeFileSync(O + 'project.json', JSON.stringify(p, null, 1)); fs.writeFileSync(O + 'watch_points.json', JSON.stringify({ points: pts }, null, 1));
fs.writeFileSync(O + 'tidal.json', JSON.stringify({ made: new Date().toISOString(), box: 'edgemere', date, drain: 'network', exp: 'FloodSim/EXP-2026-305', build: 'B (CR + stageNet + outfallReach 75 + outfallCity), gutterDrop off', scored: B.scored_names }, null, 1));
console.log(obs.map(o => o.where), pts);
