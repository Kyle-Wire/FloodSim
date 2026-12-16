// A6 step 1, part 1 (CPU, no solver step): the drain network the app would build in each Rockaway / Broad Channel box with
// shoreOutfalls on, twice: "est" = estimated inlets (the product today), "city" = NYC DEP catch basins and outfalls
// (?utilities=all, research). Same inputs and order as app/map.js Build, then src/drainage.js synthNetwork. Data goes through the
// app's own proxy. Part 2 is drainpath.py.
//   FLOODSIM_OSM_DIR=<extracts> PORT=8793 node server/server.mjs &
//   node benchmarks/tidal/pathcheck/drainpath_net.mjs http://localhost:8793 <out folder> beach84 edgemere arverne broadchannel
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { spawnSync } from 'node:child_process';
import { gridFromLonLatBox, fromUTM } from '../../../src/geo.js'; import { fetchDEM, fetchOSM, fetchNLCD, toCells } from '../../../src/ingest.js';
import { buildFine, coarsen } from '../../../src/terrain.js'; import { breachChannels, bridgeMask } from '../../../src/channels.js'; import { joinLines } from '../../../src/crossings.js';
import { fetchAtlas14 } from '../../../src/storm.js'; import { synthNetwork } from '../../../src/drainage.js'; import { waterCells } from '../../../src/waterlevels.js'; import { fetchUtility } from '../../../src/utilities.js';
import { projectsDir } from '../../../tools/suite.mjs';
const [base, out, ...keys] = process.argv.slice(2), here = path.dirname(fileURLToPath(import.meta.url)); fs.mkdirSync(out, { recursive: true });
const boxes = JSON.parse(fs.readFileSync(path.join(here, '../boxes.json'), 'utf8')).boxes;
const fetcher = (url, o = {}) => fetch(`${base}/api/fetch`, { method: 'POST', headers: { 'x-floodsim': '1' }, body: JSON.stringify({ url, method: o.method || 'GET', body: o.body ? String(o.body) : undefined, headers: o.headers }) });
const decodeImage = async (buf) => { // PNG → RGBA through Pillow: [width, height] as two uint32, then the pixels
  const r = spawnSync('python', ['-c', "import sys,io,struct;from PIL import Image;i=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert('RGBA');sys.stdout.buffer.write(struct.pack('<II',*i.size)+i.tobytes())"], { input: Buffer.from(buf), maxBuffer: 1 << 28 });
  if (r.status) throw new Error(String(r.stderr)); return { width: r.stdout.readUInt32LE(0), height: r.stdout.readUInt32LE(4), data: r.stdout.subarray(8) };
};
for (const key of keys) {
  const b = boxes.find(q => q.key === key), fine = gridFromLonLatBox(...b.bbox, 1), bounds = fine.lonlatBounds(0.0004), [clon, clat] = fromUTM((fine.x0 + fine.x1) / 2, (fine.y0 + fine.y1) / 2, fine.zone);
  const [dem, osm, nlcd, util, pf] = await Promise.all([fetchDEM(fine, fetcher), fetchOSM(bounds, fetcher), fetchNLCD(fine, fetcher, decodeImage), fetchUtility(fine.lonlatBounds(), fetcher, { all: true }), fetchAtlas14(clon, clat, fetcher)]);
  const f = buildFine(fine, dem, osm, nlcd, [], { curb: dem.sourceRes > 1.5 ? 0.15 : 0 }), streams = joinLines(osm.waterways.filter(w => /river|stream|brook|canal|ditch|drain/.test(w.kind)));
  f.bridge = bridgeMask(fine, f, osm.bridges); const ch = breachChannels(fine, f, streams);
  const water = waterCells({ nx: fine.nx, ny: fine.ny, mask: new Uint8Array(fine.nx * fine.ny).fill(1) }, 1, fine, nlcd, (osm.waterways || []).filter(w => /river|stream|canal|tidal/.test(w.kind)).map(w => toCells(fine, w.line)));
  const c = coarsen(f, 2), sim = { ...c, F: 2 }, o = { designARI: 10, spacing: 60, shoreWater: water };
  const nets = { est: synthNetwork(fine, f, osm, pf, sim, o), city: synthNetwork(fine, f, osm, pf, sim, { ...o, realInlets: util.inlets, realOutfalls: util.outfalls }) };
  const w = (n, a) => fs.writeFileSync(path.join(out, `${key}.${n}`), Buffer.from(a.buffer, a.byteOffset, a.byteLength)); w('z.f32', f.z); w('bld.u8', f.bld); w('road.u8', f.road); w('water.u8', water);
  for (const [k, n] of Object.entries(nets)) fs.writeFileSync(path.join(out, `${key}.${k}.json`), JSON.stringify({ stats: n.stats, nodes: n.nodes.map(({ grateHyd, ...q }) => q), pipes: n.pipes, inlets: n.inlets }));
  // does the rebuild equal the saved project's ground?
  const pz = path.join(projectsDir, `TIDE-${key}-2024-11-15`, 'pathcheck', 'z.f32'); let same = null;
  if (fs.existsSync(pz)) { const q = fs.readFileSync(pz), s = new Float32Array(q.buffer.slice(q.byteOffset, q.byteOffset + q.length)); let n = 0; for (let k = 0; k < s.length; k++) if (Math.abs(s[k] - f.z[k]) < 1e-3) n++; same = s.length === f.z.length ? n / s.length : 'size differs'; }
  const meta = { key, nx: fine.nx, ny: fine.ny, x0: fine.x0, y0: fine.y0, x1: fine.x1, y1: fine.y1, dem: dem.sources, sourceRes: dem.sourceRes, breaches: ch.breaches?.length ?? ch.breaches, combined: util.combined, cityInlets: util.inlets.length, cityOutfalls: util.outfalls.length, groundSameAsProject: same, est: nets.est.stats, city: nets.city.stats };
  fs.writeFileSync(path.join(out, `${key}.meta.json`), JSON.stringify(meta, null, 1)); console.log(JSON.stringify(meta));
}
