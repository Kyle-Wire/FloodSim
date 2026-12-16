// EXP-2026-210 (i): every saved PLUVCB-* run, read through benchmarks/compound/verify.mjs --want cityDrains,drains.
//   node benchmarks/pluvial/diag/exp210/saved-runs.mjs  → exp210-saved-runs.json
import fs from 'node:fs'; import path from 'node:path'; import { homedir } from 'node:os'; import { fileURLToPath } from 'node:url';
import { verify } from '../../../compound/verify.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const P = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects'), rows = [];
for (const proj of fs.readdirSync(P).filter(d => d.startsWith('PLUVCB-')).sort()) {
  const rd = path.join(P, proj, 'runs'), layer = path.join(P, proj, 'infrastructure.geojson');
  let lay = null; if (fs.existsSync(layer)) { const g = JSON.parse(fs.readFileSync(layer, 'utf8')), c = {}; for (const f of g.features) { const k = f.properties?.type ?? f.properties?.kind ?? f.geometry.type; c[k] = (c[k] || 0) + 1; } lay = c; }
  const runs = fs.existsSync(rd) ? fs.readdirSync(rd).filter(r => fs.existsSync(path.join(rd, r, 'summary.json'))) : [];
  if (!runs.length) rows.push({ project: proj, run: null, verdict: 'no saved run', layer: lay });
  for (const r of runs) {
    const sm = JSON.parse(fs.readFileSync(path.join(rd, r, 'summary.json'), 'utf8')), v = verify(sm, ['cityDrains', 'drains']), u = sm.utilityData;
    rows.push({ project: proj, run: r, verdict: v.every(x => x.ok) ? 'PASS' : 'FAIL', blocks: v, cityInlets: u?.utilityInlets?.n ?? 0, cityOutfalls: u?.utilityOutfalls?.n ?? 0,
      inletHash: u?.utilityInlets?.hash ?? null, drainage: typeof sm.drainage === 'string' ? sm.drainage : JSON.stringify(sm.drainage), commit: sm.commit ?? null, layer: lay });
  }
}
fs.writeFileSync(path.join(here, 'exp210-saved-runs.json'), JSON.stringify({ made: new Date().toISOString(), projectsDir: P, rows }, null, 1));
for (const r of rows) console.log([r.project, r.run ?? '-', r.verdict, r.cityInlets ?? '-', r.cityOutfalls ?? '-', r.layer ? JSON.stringify(r.layer) : ''].join(' | '));
