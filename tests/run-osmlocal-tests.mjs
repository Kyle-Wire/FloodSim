// OpenStreetMap from a local extract (tools/osm_local.py, server FLOODSIM_OSM_DIR): the fixture extract answers the
// app's own Overpass query through the server's proxy, in the shape src/ingest.js fetchOSM reads, with no outside call.
// Needs Python with pyosmium (pip install osmium); without it the suite says so and passes (the route is optional).
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchOSM } from '../src/ingest.js';

const here = dirname(fileURLToPath(import.meta.url)), root = join(here, '..'), py = process.env.FLOODSIM_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
if (spawnSync(py, ['-c', 'import osmium']).status !== 0) { console.log('skip: no Python with pyosmium here (pip install osmium)'); process.exit(0); }
const dir = mkdtempSync(join(tmpdir(), 'osm-local-')); copyFileSync(join(here, 'fixtures', 'osm-local.osm'), join(dir, 'fixture.osm'));

// the tool alone
const t = spawnSync(py, [join(root, 'tools', 'osm_local.py'), '--dir', dir, '--bbox=-74.06,40.005,-74.04,40.06'], { encoding: 'utf8' });
const j = JSON.parse(t.stdout || '{}'), ids = (j.elements ?? []).map(e => `${e.type}${e.id}`).sort().join(' ');
ok(ids === 'relation200 way100 way101', `the box's building, the road that only crosses it and the multipolygon, not the far stream (${ids})`);
ok(j.elements?.find(e => e.id === 101)?.geometry.length === 2 && j.elements.find(e => e.id === 200).members.every(m => m.geometry?.length >= 4), 'ways whole with geometry; relation members carry theirs');
ok(spawnSync(py, [join(root, 'tools', 'osm_local.py'), '--dir', dir, '--bbox=-75,41,-74.9,41.1']).status === 3, 'a box no extract covers exits 3 (the server then tries the public servers)');

// near a state line (river EXP-107, 12 Dec 2026): a smaller neighbour extract whose box also covers the area
const two = mkdtempSync(join(tmpdir(), 'osm-local-')); copyFileSync(join(here, 'fixtures', 'osm-local.osm'), join(two, 'home.osm'));
copyFileSync(join(here, 'fixtures', 'osm-local-neighbour.osm'), join(two, 'neighbour.osm'));
const run2 = (...x) => JSON.parse(spawnSync(py, [join(root, 'tools', 'osm_local.py'), '--dir', two, '--bbox=-74.06,40.005,-74.04,40.06', ...x], { encoding: 'utf8' }).stdout || '{}');
const ids2 = (j) => (j.elements ?? []).map(e => `${e.type}${e.id}`).sort().join(' ');
const plain = run2(), merged = run2('--merge');
ok(ids2(plain) === 'way300', `default unchanged: the smallest covering extract with an answer wins, even the neighbour (${ids2(plain)})`);
ok(ids2(merged) === 'relation200 way100 way101 way300' && merged.osm3s.extract === 'neighbour.osm,home.osm', `--merge joins every covering extract (${ids2(merged)}; ${merged.osm3s?.extract})`);
const one = JSON.parse(spawnSync(py, [join(root, 'tools', 'osm_local.py'), '--dir', dir, '--bbox=-74.06,40.005,-74.04,40.06', '--merge'], { encoding: 'utf8' }).stdout || '{}');
ok(ids2(one) === ids && one.osm3s.extract === 'fixture.osm', '--merge with one extract gives the same answer as without')

// through the server's proxy, with the app's own reader
const port = 18766 + Math.floor(Math.random() * 500);
const srv = spawn(process.execPath, [join(root, 'server', 'server.mjs'), String(port)], { env: { ...process.env, FLOODSIM_OSM_DIR: dir, FLOODSIM_PYTHON: py }, stdio: ['ignore', 'pipe', 'pipe'] });
await new Promise((res, rej) => { srv.stdout.on('data', (b) => { if (String(b).includes('FloodSim at')) res(); }); srv.on('exit', () => rej(new Error('server exited'))); setTimeout(() => rej(new Error('server did not start')), 15e3); });
try {
  let source = null;
  const fetcher = async (url, o = {}) => { const r = await fetch(`http://localhost:${port}/api/fetch`, { method: 'POST', headers: { 'x-floodsim': '1' }, body: JSON.stringify({ url, ...o }) }); source ??= r.headers.get('x-source'); return r; };
  const o = await fetchOSM([-74.0601 - Math.random() * 1e-4, 40.005, -74.04, 40.06], fetcher);
  ok(source === 'osm-local', 'the proxy answered from the local extract');
  ok(o.buildings.length === 2 && o.roads.length === 1 && o.waterways.length === 0, `fetchOSM reads it: ${o.buildings.length} buildings (one with a courtyard), ${o.roads.length} road`);
  ok(o.buildings.some(b => b.rings.length === 2) && o.buildings.some(b => b.height === 9), 'multipolygon rings stitched; height tag kept');
} catch (e) { ok(false, 'proxy round trip: ' + e.message); }
finally { srv.kill(); }
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
