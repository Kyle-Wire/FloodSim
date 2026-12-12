// Surge fast loop: the residual table in the RESIDUAL-GATE form (src/residuals.js), one row per scored wet Sandy mark and
// run, group = site (the storm at a place). Reads the two current score files.   node benchmarks/surge/residuals.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { residualTable } from '../../src/residuals.js';
const here = path.dirname(fileURLToPath(import.meta.url)), R = f => JSON.parse(fs.readFileSync(path.join(here, 'results', f), 'utf8'));
const MARKS = new Map(JSON.parse(fs.readFileSync(path.join(here, 'data', 'sandy-hwms.json'), 'utf8')).marks.map(h => [h.id, h]));
const seen = new Set(), entries = [];
for (const e of [...R('2026-12-11-16-17.json'), ...R('2026-12-11-00-50.json')]) { // the newer file wins on a repeated project
  if (seen.has(e.project)) continue; seen.add(e.project);
  entries.push({ case: e.site, run: e.variant, commit: e.commit, points: e.marks.filter(m => m.wet && Number.isFinite(m.error)).map(m => { const h = MARKS.get(m.id);
    return { name: `HWM ${m.id}`, lon: h.longitude_dd, lat: h.latitude_dd, kind: 'level', observed: m.observed, model: m.model, error: m.error, ground: m.ground, modelDepth: m.model - m.ground }; }) });
}
const { csv, meta, n } = residualTable(entries, { bucket: 'DEV' });
const out = path.join(here, 'residuals'); fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'marks.csv'), csv); fs.writeFileSync(path.join(out, 'marks.meta.json'), JSON.stringify(meta, null, 1) + '\n');
console.log(`${n} rows from ${entries.length} runs at ${new Set(entries.map(e => e.case)).size} sites → benchmarks/surge/residuals/`);
