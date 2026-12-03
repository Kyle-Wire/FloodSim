// RT-2 crossing check with FloodSim's own test (src/crossings.js closedCrossings, as the app computes it when it conditions
// a project's terrain; no run output read): tools/crossings.mjs --json over the 38 roster projects, then each closed
// crossing and each culvert with no mapped size placed against the main stem (NLDI, as build.mjs takes it): distance
// along the stem from the gauge (+ below), distance off it, and whether it lies in the domain (inflow edge to outlet).
// Supersedes crossings.mjs (its ±40 m window looks round road fills). Diagnostic only. Writes rt2/crossings-floodsim.json.
//   node tools/crossings.mjs "RT-2 <id> A" … --json > raw.json
//   node benchmarks/rating/rt2/crossings-floodsim.mjs raw.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { toUTM } from '../../../src/geo.js';
import { mainStem } from './crossings.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const ON_STEM_M = 50;
const raw = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const ids = JSON.parse(fs.readFileSync(path.join(here, 'roster.json'), 'utf8')).ids;

/** nearest point of the stem: chainage s and distance off */
function place(P, x, y) {
  let best = { off: Infinity, s: NaN };
  for (let i = 1; i < P.length; i++) {
    const a = P[i - 1], b = P[i], dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / L2)), px = a.x + t * dx, py = a.y + t * dy, d = Math.hypot(x - px, y - py);
    if (d < best.off) best = { off: d, s: a.s + t * (b.s - a.s) };
  }
  return best;
}

const sites = [], missing = [];
for (const id of ids) {
  const p = `RT-2 ${id} A`, r = raw[p];
  if (!r) { missing.push(id); continue; }
  const rt1 = JSON.parse(fs.readFileSync(path.join(projectsDir, p, 'rt1.json'), 'utf8'));
  const P = await mainStem(rt1.gauge, rt1.zone, 4, 30);
  const row = (c, what) => {
    const [x, y] = toUTM(c.lon, c.lat, rt1.zone), q = place(P, x, y), onStem = q.off <= ON_STEM_M, inDomain = q.s >= -rt1.upM && q.s <= rt1.downM;
    return { what, onStem, inDomain, fromGaugeM: Math.round(q.s), side: q.s >= 0 ? 'below' : 'above', offStemM: Math.round(q.off), pondM: +c.pond.toFixed(2), road: !!c.road,
      fillLengthM: Math.round(c.length), foot: c.foot, crest: c.crest, name: c.name ?? null, kind: c.kind ?? null, lon: c.lon, lat: c.lat,
      ...(c.culvert ? { culvertD: c.culvert.D, culvertSized: !!c.culvert.sized } : {}) };
  };
  const closed = r.closed.map(c => row(c, 'closed')), unsized = r.culverts.filter(c => !c.culvert?.sized).map(c => row(c, 'culvert, no mapped size'));
  const onStem = closed.filter(c => c.onStem && c.inDomain);
  sites.push({ site: id, note: r.note, streams: r.streams, closedOnStem: onStem.length, closedOnStemAbove: onStem.filter(c => c.side === 'above').length,
    closedOnStemBelow: onStem.filter(c => c.side === 'below').length, closedElsewhere: closed.length - onStem.length,
    unsizedCulvertsOnStem: unsized.filter(c => c.onStem && c.inDomain).length, unsizedCulverts: unsized.length, closed, unsized });
}
const withClosed = sites.filter(s => s.closedOnStem > 0);
const out = { made: new Date().toISOString(), rule: `FloodSim src/crossings.js closedCrossings (defaults: minPond 0.5 m, corridor 30 m, natural 1.5 m) on each project's conditioned terrain, via tools/crossings.mjs; "on the stem" = within ${ON_STEM_M} m of the NLDI main stem, inside the domain (inflow edge to outlet); diagnostic only`,
  sites: ids.length, checked: sites.length, missing, sitesWithClosedOnStem: withClosed.length, sitesWithClosedOnStemIds: withClosed.map(s => s.site),
  sitesWithClosedOnStemAbove: sites.filter(s => s.closedOnStemAbove).length, sitesWithClosedOnStemBelow: sites.filter(s => s.closedOnStemBelow).length,
  sitesWithUnsizedCulvertOnStem: sites.filter(s => s.unsizedCulvertsOnStem).length, perSite: sites };
fs.writeFileSync(path.join(here, 'crossings-floodsim.json'), JSON.stringify(out, null, 1));
console.log(`${sites.length} of ${ids.length} checked; sites with a closed crossing on the main stem in the domain: ${withClosed.length} (above the gauge ${out.sitesWithClosedOnStemAbove}, below ${out.sitesWithClosedOnStemBelow}); with an unsized culvert on the stem: ${out.sitesWithUnsizedCulvertOnStem}`);
for (const s of sites) console.log(`${s.site}: closed on stem ${s.closedOnStem} (${s.closed.filter(c => c.onStem && c.inDomain).map(c => `${c.fromGaugeM} m, pond ${c.pondM} m${c.road ? ', road' : ''}`).join('; ') || '-'}), elsewhere ${s.closedElsewhere}; unsized culverts ${s.unsizedCulverts} (${s.unsizedCulvertsOnStem} on stem)`);
