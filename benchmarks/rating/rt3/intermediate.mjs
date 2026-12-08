// RT-3 Revision 4: score every filed P3 result once, as an intermediate look, with rt2/verdict.mjs siteError() and pool() unchanged.
//   node benchmarks/rating/rt3/intermediate.mjs   -> rt3/intermediate.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { siteError, pool, RULE } from '../rt2/verdict.mjs';
const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, 'results');
const sites = JSON.parse(fs.readFileSync(path.join(here, 'sites.json'), 'utf8')).sites;
const ids = fs.readdirSync(dir).filter(f => /^\d+\.json$/.test(f)).map(f => f.slice(0, -5)).sort();
const per = ids.map(id => {
  const sc = JSON.parse(fs.readFileSync(path.join(dir, `${id}.json`), 'utf8'));
  const plan = fs.existsSync(path.join(dir, `${id}.rt1.json`)) ? JSON.parse(fs.readFileSync(path.join(dir, `${id}.rt1.json`), 'utf8')) : {};
  const s = sites.find(x => x.id === id) ?? {};
  return { id, state: s.state ?? null, name: plan.name ?? null, areaKm2: plan.areaKm2 ?? null, slope: plan.slope ?? null, datumAcyM: plan.datumAcyM ?? null, ...siteError(sc) };
});
const out = { made: new Date().toISOString(), revision: 4, look: 'intermediate', rule: RULE, ...pool(per.filter(p => p.scored).map(p => p.error)), insufficient: per.filter(p => !p.scored).length, sites: per };
fs.writeFileSync(path.join(here, 'intermediate.json'), JSON.stringify(out, null, 1));
for (const p of per) console.log(`${p.id} ${p.state ?? ''} ${p.name ?? ''}: ${p.scored ? `${p.error >= 0 ? '+' : ''}${p.error} m (n ${p.n})` : 'not scored: ' + p.why}`);
console.log(`\nRT-3 intermediate (Revision 4): ${out.verdict} by rule (${out.n} scored, ${out.insufficient} not). median |e| ${out.medianAbs} m (<= 0.30: ${out.rows.median}), mean ${out.meanError} m (+-0.20: ${out.rows.bias}), over 0.60 m ${(100 * out.shareOver060).toFixed(0)} % (<= 20 %: ${out.rows.over}), faults ${out.faults}`);
