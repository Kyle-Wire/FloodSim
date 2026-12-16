// Data for davenport.py: raw USGS 3DEP 1 m ground of the whole Hamilton box (same request as the model's build) and NYC DEP
// catch basins and outfalls (NYC Open Data 2w2g-fk3i, 8rjn-kpsh) within 1 km of Davenport Ct 1.
//   PORT=8793 node server/server.mjs &   then   node benchmarks/tidal/pathcheck/davenport_fetch.mjs <out folder> [8793]
import { mkdirSync, writeFileSync } from 'node:fs';
import { fetchDEM } from '../../../src/ingest.js';
const out = process.argv[2], port = process.argv[3] ?? 8793; mkdirSync(out, { recursive: true });
const fetcher = (url, o = {}) => fetch(`http://localhost:${port}/api/fetch`, { method: 'POST', headers: { 'x-floodsim': '1' }, body: JSON.stringify({ url, method: o.method, body: o.body, contentType: o.headers?.['content-type'] }) });
const g = { crs: 'EPSG:32618', epsg: 32618, zone: 18, x0: 598056, y0: 4499880, x1: 599440, y1: 4501792, dx: 1, nx: 1384, ny: 1912 };
const r = await fetchDEM(g, fetcher); writeFileSync(out + '/raw.f32', new Uint8Array(Float32Array.from(r.z).buffer)); console.log('raw', r.source ?? r.sources, r.sourceRes ?? '');
for (const [n, id] of [['basins', '2w2g-fk3i'], ['outfalls', '8rjn-kpsh']]) {
  const u = `https://data.cityofnewyork.us/resource/${id}.json?` + new URLSearchParams({ $where: 'within_circle(the_geom,40.653387,-73.830559,1000)', $limit: '2000' });
  const q = await fetcher(u); const j = await q.json(); writeFileSync(`${out}/${n}.json`, JSON.stringify(j)); console.log(n, q.status, j.length ?? j, JSON.stringify(j[0] ?? j).slice(0, 600));
}
