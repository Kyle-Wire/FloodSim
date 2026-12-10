// Coverage check: what drain objects has Mapillary detected around each pluvial DEV site?
// node benchmarks/pluvial/mapillary_inlets.mjs [half-box m, default 300]   (needs MAPILLARY_TOKEN in the environment)
//
// Reads benchmarks/pluvial/sites.json, asks Mapillary's map_features endpoint for every point feature in a box around
// each sensor (graph.mapillary.com/map_features, bbox under 0.01 square degrees: API documentation opened 9 Dec 2026),
// and prints the count of each object_value, with the drain-like ones (names holding manhole, catch, drain, grate)
// first. Writes benchmarks/pluvial/mapillary/<sensor>.geojson with those drain-like points only.
// Which class names exist for catch basins is NOT confirmed: this prints every class so the names can be read off.
// Derived data is CC BY-SA (Kyle, 9 Dec 2026: fine to share drain data under it). The token is never printed.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const TOKEN = process.env.MAPILLARY_TOKEN; if (!TOKEN) { console.error('set MAPILLARY_TOKEN'); process.exit(1); }
const HALF = Number(process.argv[2] ?? 300), dir = new URL('.', import.meta.url);
const { sites } = JSON.parse(readFileSync(new URL('sites.json', dir), 'utf8'));
const DRAIN = /manhole|catch|drain|grate/i;
mkdirSync(new URL('mapillary/', dir), { recursive: true });
for (const s of sites) {
  const dy = HALF / 111200, dx = dy / Math.cos(s.lat * Math.PI / 180);
  const bbox = [s.lon - dx, s.lat - dy, s.lon + dx, s.lat + dy].map(v => v.toFixed(6)).join(',');
  const r = await fetch(`https://graph.mapillary.com/map_features?fields=id,object_value,geometry,first_seen_at,last_seen_at&limit=5000&bbox=${bbox}`, { headers: { Authorization: `OAuth ${TOKEN}` } });
  if (!r.ok) { console.log(`${s.name}: HTTP ${r.status}`); continue; }
  const feats = (await r.json()).data ?? [], n = {};
  for (const f of feats) n[f.object_value] = (n[f.object_value] ?? 0) + 1;
  const keys = Object.keys(n).sort((a, b) => DRAIN.test(b) - DRAIN.test(a) || n[b] - n[a]);
  console.log(`${s.name}: ${feats.length} features${feats.length === 5000 ? ' (limit hit)' : ''}\n  ` + keys.slice(0, 12).map(k => `${k} ${n[k]}`).join(', '));
  const drains = feats.filter(f => DRAIN.test(f.object_value));
  writeFileSync(new URL(`mapillary/${s.sensor}.geojson`, dir), JSON.stringify({ type: 'FeatureCollection', licence: 'CC BY-SA 4.0, Mapillary',
    features: drains.map(f => ({ type: 'Feature', geometry: f.geometry, properties: { id: f.id, object_value: f.object_value, first_seen_at: f.first_seen_at, last_seen_at: f.last_seen_at } })) }));
}
