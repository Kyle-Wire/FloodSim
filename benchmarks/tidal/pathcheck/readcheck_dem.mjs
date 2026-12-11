// Raw USGS 3DEP 1 m ground around each scored sensor of the Jamaica Bay boxes, for readcheck.py (the model's own ground has been
// conditioned). Through FloodSim's cached proxy: PORT=8793 node server/server.mjs &, then node benchmarks/tidal/pathcheck/readcheck_dem.mjs 8793
import { readFileSync, writeFileSync } from 'node:fs';
import { fetchDEM } from '../../../src/ingest.js';
import { gridFromLonLatBox } from '../../../src/geo.js';
const here = new URL('.', import.meta.url), port = process.argv[2] ?? 8793;
const fetcher = (url, o = {}) => fetch(`http://localhost:${port}/api/fetch`, { method: 'POST', headers: { 'x-floodsim': '1' }, body: JSON.stringify({ url, method: o.method, body: o.body, contentType: o.contentType, range: o.range }) });
const NAMES = ['Q - 102nd St/160th Ave', 'Q - 161st Ave/99th St', 'Q - Russell St 1', 'Q - 1st St/104th St', 'Q - Davenport Ct 1', 'Q - Beach 84 St'];
const csv = readFileSync(new URL('../data/floodnet-sensors.csv', here), 'utf8').split(/\r?\n/), out = {};
for (const name of NAMES) {
  const f = [...csv.find(l => l.startsWith(`"${name}",`)).matchAll(/"([^"]*)"|(?<=,)(?=,)/g)].map(m => m[1] ?? ''), lat = Number(f[12]), lon = Number(f[13]), d = 35 / 111320, dx = d / Math.cos(lat * Math.PI / 180);
  const grid = gridFromLonLatBox(lon - dx, lat - d, lon + dx, lat + d, 1), r = await fetchDEM(grid, fetcher);
  out[name] = { lon, lat, grid: grid.toJSON(), source: r.source ?? r.sources ?? null, z: Array.from(r.z, v => Math.round(v * 1000) / 1000) }; console.log(name, grid.nx, grid.ny, Math.min(...out[name].z), Math.max(...out[name].z), JSON.stringify(out[name].source)?.slice(0, 120));
}
writeFileSync(new URL('readcheck_dem.json', here), JSON.stringify(out));
