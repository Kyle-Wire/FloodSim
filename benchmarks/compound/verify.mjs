// Did a finished run carry every block it was asked for? (INTERFACE.md) Reads a saved run's summary.json.
//   node benchmarks/compound/verify.mjs <run folder or summary.json> --want rain,coast,drains,cityDrains,river,noRiver,outletsAboveTide,localTail,slr,surge
// Exit 1 and one line per missing block. Runs saved before 10 Dec 2026 have no `inflow` or `coupling` and say so.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashOf } from '../../src/compare.js';

/** → [{ block, ok, why }] for the wanted blocks. */
/** Core EXP-2026-711: the drawer layer's inlets (one point per grate, as src/infra.js layerInputs) in the form the app
 * hashes the city's inlets (utilityData.utilityInlets: {lon, lat, system, type}, unset keys dropped), in layer order,
 * and order-free (sorted by lon, lat). → { n, hash, sortedHash } or null without inlet features */
export function layerInletHash(fc) {
  const pts = (fc?.features ?? []).filter(f => f.properties?.type === 'inlet' && f.geometry?.type === 'Point')
    .flatMap(f => Array.from({ length: Math.max(1, f.properties.grates | 0) }, () => ({ lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], system: f.properties.system ?? undefined, type: f.properties.inletType ?? undefined })));
  if (!pts.length) return null;
  const sorted = [...pts].sort((a, b) => a.lon - b.lon || a.lat - b.lat);
  return { n: pts.length, hash: hashOf(pts), sortedHash: hashOf(sorted) };
}

/** Core EXP-2026-711 A1 (ponding, 16 Dec): a city basin record → [lon, lat] or null. Takes {lon, lat}, NYC Open Data
 * records ({longitude, latitude} strings, or the_geom / geometry {type: Point, coordinates}) and GeoJSON features. */
export function recordLonLat(r) {
  const g = r?.the_geom ?? r?.geometry, c = g?.type === 'Point' ? g.coordinates : null;
  const lon = Number(r?.lon ?? r?.longitude ?? c?.[0]), lat = Number(r?.lat ?? r?.latitude ?? c?.[1]);
  return Number.isFinite(lon) && Number.isFinite(lat) && (lon !== 0 || lat !== 0) ? [lon, lat] : null;
}

/** The drawer layer's inlet places against the city's basin records, by position (not by hash: the app's hash also
 * carries system and type in its own order, which raw records do not). One layer place per distinct point (a place with
 * several grates is one basin). ok when every layer place is within tol m of a city basin and every city basin within
 * tol m of a layer place. → { ok, nLayer, nCity, layerMatched, cityMatched, worst, tol } */
export function matchPoints(fc, records, tol = 1.5) {
  const key = (p) => `${p[0].toFixed(7)},${p[1].toFixed(7)}`, uniq = (a) => [...new Map(a.map(p => [key(p), p])).values()];
  const L = uniq((fc?.features ?? []).filter(f => f.properties?.type === 'inlet' && f.geometry?.type === 'Point').map(f => f.geometry.coordinates.slice(0, 2)));
  const C = uniq(records.map(recordLonLat).filter(Boolean));
  const lat0 = (L[0] ?? C[0] ?? [0, 0])[1] * Math.PI / 180, mx = 111320 * Math.cos(lat0), my = 110540;
  const near = (p, set) => { let d = Infinity; for (const q of set) d = Math.min(d, Math.hypot((p[0] - q[0]) * mx, (p[1] - q[1]) * my)); return d; };
  const dl = L.map(p => near(p, C)), dc = C.map(p => near(p, L)), worst = Math.max(0, ...dl, ...dc);
  const layerMatched = dl.filter(d => d <= tol).length, cityMatched = dc.filter(d => d <= tol).length;
  return { ok: L.length > 0 && C.length > 0 && layerMatched === L.length && cityMatched === C.length, nLayer: L.length, nCity: C.length, layerMatched, cityMatched, worst, tol };
}

export function verify(sm, want, ctx = {}) {
  const out = [], add = (block, ok, why) => out.push({ block, ok: !!ok, why });
  const tide = sm.tide, v = tide?.pts ?? tide?.v ?? [];
  for (const w of want) switch (w) {
    case 'rain': add(w, (sm.storm?.totalMM ?? 0) > 0, `storm: ${sm.storm?.label ?? 'none'}, ${sm.storm?.totalMM ?? 0} mm`); break;
    case 'coast': add(w, sm.boundary?.kind === 'tide' && (sm.boundary.cells ?? 0) > 0 && (sm.boundary.open ?? 1) > 0 && v.length > 0, `boundary ${sm.boundary?.kind ?? 'none'} on ${sm.boundary?.cells ?? 0} edge cells${sm.boundary?.open === 0 ? ', ALL behind the polygon sink band (the tide never reaches the model)' : sm.boundary?.open != null ? `, ${sm.boundary.open} open to the model` : ''}, ${v.length} tide values`); break;
    case 'surge': add(w, (tide?.design?.surgeM ?? 0) > 0 || tide?.kind === 'observed', `surge: ${tide?.design ? `${tide.design.surge ?? ''} ${tide.design.surgeM ?? 0} m` : tide?.kind === 'observed' ? 'in the observed level' : 'none'}`); break;
    case 'slr': add(w, (tide?.design?.slr?.m ?? tide?.slr?.m ?? 0) > 0, `sea-level rise: ${tide?.design?.slr?.m ?? tide?.slr?.m ?? 0} m`); break;
    case 'river': add(w, sm.inflow === undefined ? false : sm.inflow.some(e => e.peakM3s > 0 && e.cells > 0), sm.inflow === undefined ? 'summary has no inflow record (saved before 10 Dec 2026)' : `${sm.inflow.length} river entries, peaks ${sm.inflow.map(e => e.peakM3s).join(', ') || 'none'} m³/s`); break;
    case 'noRiver': add(w, sm.inflow !== undefined && !sm.inflow.some(e => e.peakM3s > 0), sm.inflow === undefined ? 'summary has no inflow record' : sm.inflow.length ? `river entries with peaks ${sm.inflow.map(e => e.peakM3s).join(', ')} m³/s (the app adds a design-flood inflow on its own where a stream enters: surge thread, Saugatuck, 10 Dec)` : 'no river inflow'); break;
    case 'outletsAboveTide': { const lv = (Array.isArray(tide?.v) && tide.v.length ? tide.v : (tide?.pts ?? []).map(q => Array.isArray(q) ? q[1] : q?.v ?? q)).filter(Number.isFinite), peak = lv.length ? Math.max(...lv) : null, o = sm.coupling?.offsite, low = o && peak != null ? o.inverts.filter(z => z < peak).length : null;
      add(w, low === 0, !o ? 'summary has no off-site outlet record (saved before 11 Dec 2026)' : peak == null ? 'no edge level in the summary' : `${low} of ${o.n} free off-site outlets lie below the edge peak ${peak.toFixed(2)} m (lowest ${o.inverts[0] ?? 'none'} m); they took ${o.outM3} m³ out of the model and let none in`); break; }
    case 'drains': add(w, sm.coupling === undefined ? !/none|no drain/i.test(JSON.stringify(sm.drainage ?? 'none')) : !!sm.coupling, `drainage: ${JSON.stringify(sm.drainage ?? null).slice(0, 80)}`); break;
    // cityDrains (compound EXP-518 control, 16 Dec 2026): a utility fetch that fails is caught in the app and the build
    // falls back to synthetic inlets with only a warning line ("Utility inlets unavailable"), so a cold-cache rebuild
    // can pass as a real-drains run. Fails unless the run's utility data holds city inlets (and outfalls, where mapped).
    case 'cityDrains': { const u = sm.utilityData, ni = u?.utilityInlets?.n ?? u?.inlets?.n ?? 0, no = u?.utilityOutfalls?.n ?? u?.outfalls?.n ?? 0;
    // Core EXP-2026-711 (ponding EXP-210): city basins can also arrive through the drawer layer (the run folder's
    // infrastructure.geojson), which utilityData does not record. Then the layer's inlets pass only if their hash, in
    // the city form, equals a city build's inlet hash for the same box (ctx.cityHash / ctx.citySortedHash, CLI --city).
    case 'cityDrains': { const u = sm.utilityData, ni = u?.utilityInlets?.n ?? u?.inlets?.n ?? 0, no = u?.utilityOutfalls?.n ?? u?.outfalls?.n ?? 0;
      const lay = ni > 0 ? null : layerInletHash(ctx.layer);
      if (lay && ctx.cityPoints) { const m = matchPoints(ctx.layer, ctx.cityPoints);
        add(w, m.ok, `${lay.n} inlets from the drawer layer at ${m.nLayer} places; city records ${m.nCity} (--city-points): ${m.layerMatched} of ${m.nLayer} layer places within ${m.tol} m of a city basin, ${m.cityMatched} of ${m.nCity} city basins within ${m.tol} m of a layer inlet${m.ok ? '' : `; worst ${m.worst.toFixed(1)} m`}`); break; }
      if (lay) { const ref = ctx.cityHash, same = ref != null && (lay.hash === ref || (ctx.citySortedHash != null && lay.sortedHash === ctx.citySortedHash));
        add(w, same, `${lay.n} inlets from the drawer layer, hash ${lay.hash} (order-free ${lay.sortedHash})` + (ref == null ? '; no city reference given (--city <city run folder | summary.json> or --city-hash <hash>), so they cannot be shown to be the city basins' : same ? `, = the city build's ${ref}` : `, not the city build's ${ref}${ctx.cityN != null ? ` (${ctx.cityN} city inlets)` : ''}`)); break; }
      add(w, ni > 0, u === undefined ? 'summary has no utilityData record' : `${ni} city inlets, ${no} city outfalls${ni ? `, inlet hash ${u?.utilityInlets?.hash ?? u?.inlets?.hash}` : ' (synthetic placement: the utility fetch failed or the area has no utility)'}`); break; }
    case 'localTail': add(w, sm.coupling?.tailwater === 'local' && sm.coupling.outfallCells > 0, `tailwater ${sm.coupling?.tailwater ?? 'not recorded'}, ${sm.coupling?.outfallCells ?? 0} outfall cells inside the area`); break;
    default: add(w, false, 'unknown block');
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [target, ...rest] = process.argv.slice(2), want = (rest[rest.indexOf('--want') + 1] ?? '').split(',').filter(Boolean);
  if (!target || !want.length) { console.error('usage: verify.mjs <run folder | summary.json> --want rain,coast,drains[,cityDrains,river,localTail,slr,surge] [--city <city run folder | summary.json> | --city-hash <hash> | --city-points <basins.json>]'); process.exit(2); }
  const file = fs.statSync(target).isDirectory() ? path.join(target, 'summary.json') : target, opt = (k) => (rest.includes('--' + k) ? rest[rest.indexOf('--' + k) + 1] : null);
  const layerFile = path.join(path.dirname(file), 'infrastructure.geojson'), ctx = {};
  if (fs.existsSync(layerFile)) ctx.layer = JSON.parse(fs.readFileSync(layerFile, 'utf8'));
  if (opt('city-hash')) ctx.cityHash = opt('city-hash');
  // --city-points: the city's basins for the box (raw NYC Open Data records with the_geom or longitude/latitude, GeoJSON
  // points, or {lon, lat}), e.g. a saved box-basins file; matched to the layer by position (EXP-2026-711 A1)
  if (opt('city-points')) { const j = JSON.parse(fs.readFileSync(opt('city-points'), 'utf8')); ctx.cityPoints = Array.isArray(j) ? j : (j.features ?? j.basins ?? j.records ?? []); }
  if (opt('city')) { const c = opt('city'), cf = fs.statSync(c).isDirectory() ? path.join(c, 'summary.json') : c, cu = JSON.parse(fs.readFileSync(cf, 'utf8')).utilityData?.utilityInlets;
    if (cu) { ctx.cityHash = cu.hash; ctx.cityN = cu.n; } }
  const rows = verify(JSON.parse(fs.readFileSync(file, 'utf8')), want, ctx);
  for (const r of rows) console.log(`${r.ok ? 'OK     ' : 'MISSING'}  ${r.block.padEnd(9)}  ${r.why}`);
  process.exit(rows.every(r => r.ok) ? 0 : 1);
}
