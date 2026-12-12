// RT-4 P1 (EXP-2026-108): rt3/p1.mjs copied (same test, 20 m); it runs the reserves of rt4/sites.json -> rt4/p1.json.
// RT-3 P1, the paper check (rt3/REGISTRATION.md item 4; CPU only, no solver, no level). For each site (role "site",
// or --site <id> for one, which may be a reserve): planSite as build.mjs --plan, valid when build.mjs finds no fault
// (box <= 20 M cells, no cross-back, ring with no self-crossings, both sections check), and the NLDI main stem crossing
// the box edge at the inflow point: on the app's own grid (gridFromLonLatBox of the project area at 1 m, as the app
// builds it), the stem crosses the entry side within 20 m of the inflow point, coming from outside. Also reported, not
// judged: the inflow point's distance in from that side (entryEdge reaches 8 m plus one model cell).
// Merges into rt3/p1.json (one entry per site, latest kept).   node benchmarks/rating/rt3/p1.mjs [--site <id>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITES, planSite, sectionFault } from './build.mjs';
import { mainStem } from '../rt2/crossings.mjs';
import { gridFromLonLatBox, toUTM, insideRing } from '../../../src/geo.js';

const here = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(here, 'p1.json');
const argv = process.argv.slice(2), only = argv.includes('--site') ? argv[argv.indexOf('--site') + 1] : null;
const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { sites: [] };
const keep = new Map(prev.sites.map(s => [s.id, s]));

function edgeCheck(pl, stem) {
  const g = gridFromLonLatBox(...pl.box, 1), side = pl.entrySide;
  const [ix, iy] = toUTM(pl.inflowAt[0], pl.inflowAt[1], g.zone);
  const coord = (x, y) => (side === 'west' ? x - g.x0 : side === 'east' ? g.x1 - x : side === 'south' ? y - g.y0 : g.y1 - y); // m in from the side
  const pts = stem.map(q => ({ x: q.x, y: q.y, s: q.s, d: coord(q.x, q.y) })).sort((a, b) => a.s - b.s);
  let best = null;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (!(a.d < 0 && b.d >= 0)) continue;                    // from outside (upstream) to inside, across the side
    const t = a.d / (a.d - b.d), x = a.x + t * (b.x - a.x), y = a.y + t * (b.y - a.y), off = Math.hypot(x - ix, y - iy);
    if (!best || off < best.off) best = { off, s: a.s + t * (b.s - a.s) };
  }
  return { side, inflowInFromSideM: +coord(ix, iy).toFixed(1), crossing: best && { offFromInflowM: +best.off.toFixed(1), chainageM: Math.round(best.s) }, inflowInRing: insideRing(pl.inflowAt[0], pl.inflowAt[1], pl.ring), ok: !!best && best.off <= 20 && Math.abs(coord(ix, iy)) <= 20 };
}

for (const site of SITES.filter(s => (only ? s.id === only : s.role === 'reserve'))) {
  let e;
  try {
    const pl = await planSite(site);
    const fault = pl.noEntry ? 'Revision 1: the stem does not cross the app side into the box' : pl.boxCells > 20e6 ? 'over 20 M cells' : pl.crossBack ? 'the stem crosses back over the inflow cut' : pl.ringCross ? 'ring crosses itself' : sectionFault(pl);
    const stem = await mainStem(pl.gauge, gridFromLonLatBox(...pl.box, 1).zone, Math.max(4, Math.ceil(pl.upM / 1000) + 2), 30)  // the builder asks NLDI for 4 km; a 3 km request can stop at the gauge's own flowline;
    const ec = edgeCheck(pl, stem);
    const pass = !fault && ec.ok;
    e = { id: site.id, role: site.role, name: pl.name, pass, why: fault ?? (ec.ok ? null : Math.abs(ec.inflowInFromSideM) > 20 ? `the inflow point is ${ec.inflowInFromSideM} m from the ${ec.side} side (20 m allowed)` : ec.crossing ? `the stem crosses the ${ec.side} side ${ec.crossing.offFromInflowM} m from the inflow point (20 m allowed)` : `the stem does not cross the ${ec.side} side from outside`),
      boxMCells: +(pl.boxCells / 1e6).toFixed(1), upM: pl.upM, downM: Math.round(pl.downM), entrySide: pl.entrySide, crossBack: pl.crossBack, ringCross: pl.ringCross, sectionCheck: pl.sectionCheck, edge: ec, rev1: pl.rev1, holdMin: pl.holdMin, totalH: +pl.totalH.toFixed(1) };
  } catch (err) { e = { id: site.id, role: site.role, pass: false, why: 'build: ' + err.message }; }
  keep.set(e.id, { ...e, checked: new Date().toISOString() });
  console.log(`${e.id} ${e.role}: ${e.pass ? 'PASS' : 'FAIL — ' + e.why}${e.edge ? ` (inflow ${e.edge.inflowInFromSideM} m in from the ${e.edge.side} side; stem crossing ${e.edge.crossing ? e.edge.crossing.offFromInflowM + ' m off' : 'none'})` : ''}`);
}
fs.writeFileSync(OUT, JSON.stringify({ made: new Date().toISOString(), rule: 'rt3/REGISTRATION.md item 4', sites: [...keep.values()] }, null, 1));
