// benchmarks/compound/verify.mjs: the cityDrains block, including city basins delivered through the drawer layer
// (Core EXP-2026-711, ponding EXP-210). Offline, synthetic summaries and layers.
import { verify, layerInletHash, recordLonLat } from '../benchmarks/compound/verify.mjs';
import { hashOf } from '../src/compare.js';
let fail = 0; const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); if (!ok) fail++; };
// city inlets as src/utilities.js returns them for NYC (system and type keys unset), and their hash as the app records it
const city = Array.from({ length: 6 }, (_, k) => ({ lon: -73.9 + k * 1e-4, lat: 40.7 + (k % 3) * 1e-4, system: undefined, type: undefined }));
const cityHash = hashOf(city);
const layerOf = (pts, extra = []) => ({ type: 'FeatureCollection', features: [...pts.map(p => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { type: 'inlet' } })), ...extra] });
const one = (sm, ctx) => verify(sm, ['cityDrains'], ctx)[0];
check('city utility data passes as before', one({ utilityData: { utilityInlets: { n: 6, hash: cityHash } } }).ok);
check('no utility data, no layer: fails as before', !one({ utilityData: null }).ok);
const lay = layerOf(city, [{ type: 'Feature', geometry: { type: 'Point', coordinates: [-73.9, 40.7] }, properties: { type: 'manhole' } }]);
check('layer hash in the city form equals the city hash (same points, same order)', layerInletHash(lay).hash === cityHash && layerInletHash(lay).n === 6);
check('layer with the city basins passes against the city hash', one({ utilityData: null }, { layer: lay, cityHash }).ok);
check('layer without a city reference fails and says why', (() => { const r = one({ utilityData: null }, { layer: lay }); return !r.ok && /no city reference/.test(r.why); })());
check('layer with one basin moved fails', !one({ utilityData: null }, { layer: layerOf(city.map((p, k) => (k === 2 ? { ...p, lat: p.lat + 1e-5 } : p))), cityHash }).ok);
check('layer in another order passes on the order-free hash', one({ utilityData: null }, { layer: layerOf([...city].reverse()), cityHash: 'x', citySortedHash: hashOf([...city].sort((a, b) => a.lon - b.lon || a.lat - b.lat)) }).ok);
check('grates count as points (2 grates = 2 inlets)', layerInletHash({ features: [{ geometry: { type: 'Point', coordinates: [0, 0] }, properties: { type: 'inlet', grates: 2 } }] }).n === 2);
// EXP-2026-711 A1 (ponding): --city-points with raw NYC Open Data basin records, matched by position
const raw = city.map((p, k) => (k % 2 ? { unitid: 'CB' + k, the_geom: { type: 'Point', coordinates: [p.lon, p.lat] } } : { unitid: 'CB' + k, longitude: String(p.lon), latitude: String(p.lat) }));
check('raw records read: the_geom and longitude/latitude', raw.every((r, k) => { const c = recordLonLat(r); return c && Math.abs(c[0] - city[k].lon) < 1e-12 && Math.abs(c[1] - city[k].lat) < 1e-12; }));
check('layer with the city basins passes against raw records', one({ utilityData: null }, { layer: lay, cityPoints: raw }).ok);
check('layer in another order passes against raw records', one({ utilityData: null }, { layer: layerOf([...city].reverse()), cityPoints: raw }).ok);
check('a basin 5 m off fails against raw records', !one({ utilityData: null }, { layer: layerOf(city.map((p, k) => (k === 2 ? { ...p, lat: p.lat + 4.5e-5 } : p))), cityPoints: raw }).ok);
check('a city basin missing from the layer fails', !one({ utilityData: null }, { layer: layerOf(city.slice(1)), cityPoints: raw }).ok);
check('records with no position give no points (and fail, not pass)', !one({ utilityData: null }, { layer: lay, cityPoints: [{ unitid: 'x' }] }).ok);
console.log(fail ? `\n${fail} verify test(s) failed` : '\nall verify tests passed'); process.exit(fail ? 1 : 0);
