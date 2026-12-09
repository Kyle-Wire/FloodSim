// Cycle 2: where each DEV gauge and its reading cells sit relative to the OSM road bridges on the NHD stem, and the
// modelled head drop across each deck (G3 runs). CPU only; reads the built "C2 <site> G3" projects, their scored G3 run,
// and the cached Overpass answers in .cache (no network). Writes geom.json and README.md beside this file.
//   node benchmarks/cycles/c2/bridge-geom/geom.mjs
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { toUTM } from '../../../../src/geo.js';
import { stemCrossings } from '../../../../src/bathymetry.js';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..', '..', '..', '..');
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const SITES = [['05063398', 'MN', true], ['03202750', 'WV', true], ['010965852', 'NH', true], ['03431060', 'TN', true], ['04276842', 'NY', false],
  ['09143000', 'CO', false], ['06402430', 'SD', false], ['0242354750', 'AL', false], ['01452000', 'PA', false], ['10265150', 'CA', false]];
const fast = JSON.parse(fs.readFileSync(path.join(here, '..', 'fast', 'results', '20261209_035239', 'fast.json'), 'utf8'));
const VARIANT = process.env.C2_VARIANT || 'G3', ONLY_SITES = (process.env.C2_PROBE || '').split(/\s+/).filter(Boolean); // e.g. C2_VARIANT=G34 C2_PROBE=04276842: writes geom-G34.json only
const NOT_ROAD = /footway|cycleway|path|pedestrian|steps|bridleway/; // as app/map.js G2

// every cached Overpass answer: bridges by the src/ingest.js rule (highway or railway way, bridge tag not no/low-water)
const cacheDir = path.join(root, '.cache'), ways = new Map();
for (const f of fs.readdirSync(cacheDir).filter(f => f.endsWith('.json'))) {
  let meta; try { meta = JSON.parse(fs.readFileSync(path.join(cacheDir, f), 'utf8')); } catch { continue; }
  if (!/overpass|interpreter/.test(meta.url || '')) continue;
  let j; try { j = JSON.parse(fs.readFileSync(path.join(cacheDir, f.slice(0, -5)), 'utf8')); } catch { continue; }
  for (const el of j.elements || []) {
    const t = el.tags || {};
    if ((t.highway || t.railway) && el.geometry?.length > 1 && t.bridge && !/^(no|low_water_crossing)$/.test(t.bridge))
      ways.set(el.id, { id: el.id, kind: t.highway ?? t.railway, name: t.name ?? null, width: Number.parseFloat(t.width) || null, ll: el.geometry.map(p => [p.lon, p.lat]) });
  }
}

function readGrid(dir, name) {
  const h = Object.fromEntries(fs.readFileSync(path.join(dir, name + '.hdr'), 'utf8').trim().split(/\r?\n/).map(l => l.trim().split(/\s+/)));
  const b = fs.readFileSync(path.join(dir, name + '.f32'));
  return { nx: +h.ncols, ny: +h.nrows, x0: +h.xllcorner, y0: +h.yllcorner, dx: +h.cellsize, nd: +h.nodata_value, z: new Float32Array(b.buffer, b.byteOffset, b.length / 4) };
}
const sample = (g, x, y, r = 3) => { // median of wet cells within r m of (x, y)
  const vs = [], ci = (x - g.x0) / g.dx, cj = g.ny - (y - g.y0) / g.dx, R = Math.ceil(r / g.dx);
  for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
    if (Math.hypot(di, dj) * g.dx > r) continue;
    const i = Math.floor(ci + di), j = Math.floor(cj + dj); if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) continue;
    const v = g.z[j * g.nx + i]; if (Number.isFinite(v) && v !== g.nd && v > -1000) vs.push(v);
  }
  vs.sort((a, b) => a - b); return vs.length ? vs[vs.length >> 1] : null;
};
function along(stem) { const cum = [0]; for (let i = 1; i < stem.length; i++) cum.push(cum[i - 1] + Math.hypot(stem[i][0] - stem[i - 1][0], stem[i][1] - stem[i - 1][1])); return cum; }
function project(stem, cum, [x, y]) { // → { ch: chainage m, off: distance m }
  let best = { ch: 0, off: Infinity };
  for (let i = 0; i + 1 < stem.length; i++) {
    const [ax, ay] = stem[i], [bx, by] = stem[i + 1], vx = bx - ax, vy = by - ay, L2 = vx * vx + vy * vy;
    const u = L2 ? Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / L2)) : 0, px = ax + u * vx, py = ay + u * vy, d = Math.hypot(x - px, y - py);
    if (d < best.off) best = { ch: cum[i] + u * (cum[i + 1] - cum[i]), off: d };
  }
  return best;
}
function at(stem, cum, ch) { // point on the stem at chainage ch
  ch = Math.max(0, Math.min(cum.at(-1), ch)); let i = 0; while (i + 2 < cum.length && cum[i + 1] < ch) i++;
  const u = (ch - cum[i]) / ((cum[i + 1] - cum[i]) || 1); return [stem[i][0] + u * (stem[i + 1][0] - stem[i][0]), stem[i][1] + u * (stem[i + 1][1] - stem[i][1])];
}
const r2 = v => v == null ? null : Math.round(v * 100) / 100, r0 = v => v == null ? null : Math.round(v);

const out = [];
for (const [site, st, bridgeSite] of SITES.filter(([id]) => !ONLY_SITES.length || ONLY_SITES.includes(id))) {
  const name = `C2 ${site} ${VARIANT}`, dir = path.join(projectsDir, name);
  const proj = JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8')), rt1 = JSON.parse(fs.readFileSync(path.join(dir, 'rt1.json'), 'utf8'));
  const sd = JSON.parse(proj.inputs.steadyTest), zone = rt1.zone, W = rt1.bankfull.W;
  const runs = fs.readdirSync(path.join(dir, 'runs')).filter(r => /^2/.test(r) && fs.existsSync(path.join(dir, 'runs', r, 'rt2-score.json'))).sort(), run = runs.at(-1);
  const rd = path.join(dir, 'runs', run), score = JSON.parse(fs.readFileSync(path.join(rd, 'rt2-score.json'), 'utf8'));
  const gc = JSON.parse(fs.readFileSync(path.join(rd, 'gauge_cells.json'), 'utf8')).gauges[0], wse = readGrid(path.join(rd, 'grids'), 'max_wse');
  const utm = ([lon, lat]) => { const p = toUTM(lon, lat, zone); return Array.isArray(p) ? p : [p.x, p.y]; };
  const stem = sd.bedStem.map(utm), cum = along(stem), len = cum.at(-1);
  const g = project(stem, cum, utm([sd.gauge.lon, sd.gauge.lat]));
  const cells = gc.cells.filter(c => c.used !== false), cch = cells.map(c => project(stem, cum, [c.x, c.y]).ch);
  const cellMean = cch.reduce((a, b) => a + b, 0) / cch.length;
  // decks near the stem (any vertex within 300 m), road/rail only as G2
  const decks = [...ways.values()].filter(w => !NOT_ROAD.test(w.kind || '')).map(w => ({ ...w, xy: w.ll.map(utm) }))
    .filter(w => w.xy.some(p => project(stem, cum, p).off < 300));
  const deckRows = decks.map(d => {
    const x0 = stemCrossings(stem, [d.xy], 1, 0), x20 = stemCrossings(stem, [d.xy], 1, 20);
    const mid = project(stem, cum, d.xy[d.xy.length >> 1]);
    return { id: d.id, kind: d.kind, name: d.name, widthM: d.width, cross0: x0.map(r0), cross20: x20.map(r0), nearCh: r0(mid.ch), nearOffM: r0(mid.off) };
  }).filter(d => d.cross20.length || d.nearOffM < 60).sort((a, b) => (a.cross20[0] ?? a.nearCh) - (b.cross20[0] ?? b.nearCh));
  const crossings = [...new Set(deckRows.flatMap(d => d.cross20))].sort((a, b) => a - b);
  let nearest = null;
  for (const d of deckRows) for (const c of d.cross20) if (!nearest || Math.abs(g.ch - c) < Math.abs(g.ch - nearest.ch)) nearest = { ch: c, deck: d };
  const half = nearest ? (nearest.deck.widthM ?? 8) / 2 : 0;
  const split = nearest ? { up: cch.filter(c => c < nearest.ch - half).length, under: cch.filter(c => Math.abs(c - nearest.ch) <= half).length, down: cch.filter(c => c > nearest.ch + half).length } : null;
  const where = !nearest ? 'no deck on the stem' : !(Math.abs(g.ch - nearest.ch) <= Math.max(5 * W, 100)) ? 'no deck within 5W' : cellMean < nearest.ch - half ? 'upstream face' : cellMean > nearest.ch + half ? 'downstream' : 'under the deck';
  const R = Math.max(5, W / 2), wAt = ch => sample(wse, ...at(stem, cum, ch), R); // within half a bankfull width of the stem line (the NHD line can sit off the wet channel)
  const near5W = nearest && Math.abs(g.ch - nearest.ch) <= Math.max(5 * W, 100);
  const cellW = cells.map(c => sample(wse, c.x, c.y, 1)).filter(v => v != null), cellWse = cellW.length ? cellW.reduce((a, b) => a + b, 0) / cellW.length : null;
  const grp = (f) => { const v = cells.map((c, k) => f(cch[k]) ? sample(wse, c.x, c.y, 1) : null).filter(x => x != null); return v.length ? r2(v.reduce((a, b) => a + b, 0) / v.length) : null; };
  const cellWseSplit = nearest ? { up: grp(c => c < nearest.ch - half), under: grp(c => Math.abs(c - nearest.ch) <= half), down: grp(c => c > nearest.ch + half) } : null;
  const fs_ = fast.sites.find(s => s.id === site);
  out.push({
    site, state: st, bridgeSite, project: name, run, stemLenM: r0(len), bankfullW: r2(W), gaugeOffStemM: r0(g.off),
    chainage: { gauge: r0(g.ch), cells: { mean: r0(cellMean), min: r0(Math.min(...cch)), max: r0(Math.max(...cch)), n: cch.length }, crossings },
    decks: deckRows,
    nearestDeck: nearest ? { ch: nearest.ch, id: nearest.deck.id, kind: nearest.deck.kind, name: nearest.deck.name, gaugeMinusDeckM: r0(g.ch - nearest.ch), cellsMinusDeckM: r0(cellMean - nearest.ch), cellsWhere: where, cellsSplit: split, within5W: Math.abs(g.ch - nearest.ch) <= Math.max(5 * W, 100) } : null,
    wseTop: { // max water surface = the top step (the steps go down from the fill)
      stepQ: sd.steps[0][0], scoredLevel: score.levels?.[0]?.z ?? null, cells: r2(cellWse),
      gaugeUpW: r2(wAt(g.ch - W)), gauge: r2(wAt(g.ch)), gaugeDownW: r2(wAt(g.ch + W)),
      deckUpW: nearest ? r2(wAt(nearest.ch - W)) : null, deckDownW: nearest ? r2(wAt(nearest.ch + W)) : null,
      cellsBySide: cellWseSplit, headDropAcrossDeckM: (() => { if (!nearest) return null; const a = wAt(nearest.ch - W), b = wAt(nearest.ch + W); return a == null || b == null ? null : r2(a - b); })(), sampleRadiusM: r2(R),
      slopeDropOver2W: r2((sd.slope ?? rt1.slope) * 2 * W),
    },
    errorG3: fs_?.G3 ?? null, errorA: fs_?.A ?? null,
  });
}
if (VARIANT !== 'G3') { fs.writeFileSync(path.join(here, `geom-${VARIANT}.json`), JSON.stringify({ made: new Date().toISOString(), variant: VARIANT, sites: out }, null, 1)); console.log(JSON.stringify(out.map(s => ({ site: s.site, run: s.run, nearestDeck: s.nearestDeck, wseTop: s.wseTop })), null, 1)); process.exit(0); }
fs.writeFileSync(path.join(here, 'geom.json'), JSON.stringify({ made: new Date().toISOString(), note: 'chainage m along steadyTest.bedStem from its upstream end, downstream positive; decks = cached Overpass road/rail bridge ways (src/ingest.js rule, G2 kind filter) with any vertex within 300 m of the stem; crossings with a 20 m deck-end tolerance; WSE from the scored G3 run max_wse grid (= top step)', sites: out }, null, 1));
const row = s => `| ${s.state} ${s.site} | ${s.bridgeSite ? 'yes' : ''} | ${s.chainage.crossings.length ? s.chainage.crossings.join(', ') : '—'} | ${s.chainage.gauge} (${s.gaugeOffStemM} m off) | ${s.chainage.cells.mean} [${s.chainage.cells.min}…${s.chainage.cells.max}] | ${s.nearestDeck ? s.nearestDeck.gaugeMinusDeckM : '—'} | ${s.nearestDeck?.cellsWhere ?? 'no deck on the stem'}${s.nearestDeck?.cellsSplit ? ` (${s.nearestDeck.cellsSplit.up} up / ${s.nearestDeck.cellsSplit.under} under / ${s.nearestDeck.cellsSplit.down} down)` : ''} | ${s.nearestDeck && !s.nearestDeck.within5W ? '(' + (s.wseTop.headDropAcrossDeckM ?? '—') + ', far)' : s.wseTop.headDropAcrossDeckM ?? '—'} | ${s.wseTop.slopeDropOver2W} | ${s.wseTop.gaugeUpW ?? '—'} / ${s.wseTop.gauge ?? '—'} / ${s.wseTop.gaugeDownW ?? '—'} | ${s.wseTop.cells ?? '—'} / ${s.wseTop.scoredLevel ?? '—'} | ${s.errorG3 == null ? '—' : (s.errorG3 > 0 ? '+' : '') + s.errorG3.toFixed(2)} |`;
fs.writeFileSync(path.join(here, 'README.md'), `# Cycle 2: gauges and bridge decks on the DEV stems (G3 runs)

Made ${new Date().toISOString().slice(0, 16)}Z by \`geom.mjs\` (CPU, no network). Chainage in m along the NHD stem from its upstream end, downstream positive.
Crossings are cached OSM road/rail bridge decks crossing the stem with a 20 m deck-end tolerance. Gauge − deck > 0 means the gauge is downstream of the deck.
Head drop = modelled top-step water surface one bankfull width W above the deck minus one W below it; compare with the bed-slope drop over 2W.
WSE at the gauge: 1 W up / on the stem at the gauge / 1 W down (m), the median wet cell within max(5 m, W/2) of the stem point. Reading cells split up / under / down by the nearest deck (half its OSM width, 8 m if untagged, counts as under). A deck more than max(5W, 100 m) from the gauge is marked far. Error = G3 high-flow site error (fast/results/20261209_035239).

| Site | bridge site | deck crossings (m) | gauge (off stem) | reading cells mean [min…max] | gauge − deck (m) | reading cells | head drop across deck (m) | slope drop over 2W (m) | WSE up / at / down gauge | WSE reading cells / scored level | G3 error (m) |
|---|---|---|---|---|---|---|---|---|---|---|---|
${out.map(row).join('\n')}
`);
console.log(fs.readFileSync(path.join(here, 'README.md'), 'utf8'));
