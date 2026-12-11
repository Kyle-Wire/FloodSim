// Why Beach 84 St stays shallow (CPU only, no solver step, no network access): rebuilds the synthetic network of the two
// TSH3 boxes from saved layers and the server's cached OSM and Atlas 14 answers, and reads the finished SH3 runs.
//   node benchmarks/tidal/pathcheck/shoredist.mjs
// R.bucket is an orifice-law fill of the pocket, a hand check with no momentum, not a model run.
// Inputs: <TIDE-box-2024-11-15>/pathcheck (dump.mjs: z, bld, road, nlcd), .cache, <TIDE-box-2024-11-15-SH3>/runs/<last>.
// The 30 m rebuild must match the network the run used (names, positions, diameters); the check is in the output.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GridRef, toUTM } from '../../../src/geo.js';
import { fetchOSM, toCells } from '../../../src/ingest.js';
import { parsePFDS } from '../../../src/storm.js';
import { coarsen } from '../../../src/terrain.js';
import { synthNetwork } from '../../../src/drainage.js';
import { waterCells } from '../../../src/waterlevels.js';
import { projectsDir } from '../../../tools/suite.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '../../..'), DATE = '2024-11-15';
const boxes = JSON.parse(fs.readFileSync(path.join(here, '../boxes.json'), 'utf8')).boxes;
const csv = fs.readFileSync(path.join(here, '../data/floodnet-sensors.csv'), 'utf8').split(/\r?\n/), head = csv[0].split(',').map(s => s.replace(/"/g, ''));
const cells = (l) => [...l.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].map(m => m[2] ?? m[1]);
const sensors = Object.fromEntries(csv.slice(1).filter(Boolean).map(l => { const c = cells(l), g = (k) => c[head.indexOf(k)]; return [g('Sensor Name'), [Number(g('Longitude')), Number(g('Latitude'))]]; }));
const A14 = { hamilton: 'lat=40.6525&lon=-73.8320', beach84: 'lat=40.5935&lon=-73.8100' };
const cache = fs.readdirSync(path.join(root, '.cache')).filter(f => f.endsWith('.json')).map(f => ({ f: path.join(root, '.cache', f.slice(0, -5)), m: JSON.parse(fs.readFileSync(path.join(root, '.cache', f), 'utf8')) }));
const r2 = (v, n = 2) => (v == null ? null : Number(v.toFixed(n)));
const out = {};
for (const key of ['beach84', 'hamilton']) {
  const box = boxes.find(b => b.key === key), bbox = box.bbox ?? box.area, dir = path.join(projectsDir, `TIDE-${key}-${DATE}`, 'pathcheck');
  const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8')).grid, fine = new GridRef(meta), W = fine.nx, H = fine.ny;
  const rd = (n) => { const b = fs.readFileSync(path.join(dir, n)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
  const z = new Float32Array(rd('z.f32')), bld = new Uint8Array(rd('bld.u8')), road = new Uint8Array(rd('road.u8')), nlcd = new Uint8Array(rd('nlcd.u8'));
  // the cached OSM answer whose first road vertex lies in this box
  const osmF = cache.find(({ f, m }) => m.source === 'osm-local' && (() => { const e = JSON.parse(fs.readFileSync(f, 'utf8')).elements.find(q => q.tags?.highway); const p = e?.geometry?.[0]; return p && p.lon > bbox[0] - 0.003 && p.lon < bbox[2] + 0.003 && p.lat > bbox[1] - 0.003 && p.lat < bbox[3] + 0.003; })()).f;
  const osm = await fetchOSM(bbox, async () => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(osmF, 'utf8')) }));
  const pf = parsePFDS(fs.readFileSync(cache.find(({ m }) => m.url?.includes('hdsc') && m.url.includes(A14[key])).f, 'utf8'));
  const f = { nx: W, ny: H, z, bld, road, cls: nlcd, manning: new Float32Array(W * H).fill(0.03), infil: new Float32Array(W * H) };
  const c = coarsen(f, 2), sim = { ...c, F: 2 };
  const lines = osm.waterways.filter(w => /river|stream|canal|tidal/.test(w.kind)).map(w => toCells(fine, w.line));
  const water = waterCells({ nx: W, ny: H, mask: new Uint8Array(W * H).fill(1) }, 1, fine, nlcd, lines);
  const build = (shoreDist) => synthNetwork(fine, f, osm, pf, sim, { designARI: 10, spacing: 60, shoreWater: water, shoreDist });
  const proj = path.join(projectsDir, `TIDE-${key}-${DATE}-SH3`, 'runs'), run = path.join(proj, fs.readdirSync(proj).filter(d => fs.existsSync(path.join(proj, d, 'summary.json'))).sort().pop());
  const J = (n) => JSON.parse(fs.readFileSync(path.join(run, n), 'utf8')), net = J('network.json'), hgl = J('hgl.json'), inl = J('inlets.json'), sum = J('summary.json');
  const base = build(30), B = new Map(base.nodes.map(n => [n.name, n]));
  const same = net.nodes.filter(n => { const b = B.get(n.name); return b && Math.hypot(b.p[0] - n.p[0], b.p[1] - n.p[1]) < 0.05 && Math.abs(b.invert - n.invert) < 0.01; }).length;
  const R = out[key] = { run: path.basename(run), rebuild_check: { saved_nodes: net.nodes.length, rebuilt_nodes: base.nodes.length, same_name_place_invert: same } };
  const cellOf = (p) => [Math.floor(p[0]), Math.floor(p[1])];
  const nearest = (p, ok) => { let bd = Infinity, b = -1; const [ci, cj] = cellOf(p); for (let k = 0; k < W * H; k++) { if (!ok(k)) continue; const d = Math.hypot(k % W - ci, ((k / W) | 0) - cj); if (d < bd) { bd = d; b = k; } } return b < 0 ? null : { d: bd, k: b }; };
  const profile = (p, k) => { const [a, b] = [cellOf(p), [k % W, (k / W) | 0]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])), pts = []; for (let t = 0; t <= n; t++) { const i = Math.round(a[0] + (b[0] - a[0]) * t / n), j = Math.round(a[1] + (b[1] - a[1]) * t / n), q = j * W + i; pts.push({ m: t, z: r2(z[q]), bld: bld[q], water: water[q], nlcd: nlcd[q] }); } return pts; };
  // ---- 1 and 2: the two pocket inlets
  const sp = (ll) => { const u = toUTM(ll[0], ll[1], fine.zone); return [u[0] - fine.x0, fine.y1 - u[1]]; };
  if (key === 'beach84') R.pocketInlets = ['J91', 'J87'].map(nm => {
    const n = net.nodes.find(q => q.name === nm), m = nearest(n.p, k => water[k]), mo = nearest(n.p, k => water[k] && !bld[k]), w0 = nearest(n.p, k => water[k] && z[k] < 0), any0 = nearest(n.p, k => z[k] < 0);
    const pr = profile(n.p, w0.k), cr = pr.reduce((a, b) => (b.z > a.z ? b : a));
    return { node: nm, ll: n.ll, ground_m: r2(n.ground), nearest_mask_m: r2(m.d, 1), mask_cell: { z: r2(z[m.k]), bld: bld[m.k] }, nearest_open_mask_m: r2(mo.d, 1), nearest_mask_below_0_m: r2(w0.d, 1), nearest_any_cell_below_0_m: r2(any0.d, 1), water_cell_z: r2(z[w0.k]),
      mask_cells_within_30m: (() => { const [ci, cj] = cellOf(n.p); let c = 0, b = 0; for (let j = cj - 30; j <= cj + 30; j++) for (let i = ci - 30; i <= ci + 30; i++) if (i >= 0 && j >= 0 && i < W && j < H && Math.hypot(i - ci, j - cj) <= 30 && water[j * W + i]) { c++; b += bld[j * W + i]; } return { cells: c, building: b }; })(),
      crest_on_line: cr, buildings_on_line: pr.filter(q => q.bld).length, profile_every_5m: pr.filter((q, t) => t % 5 === 0 || t === pr.length - 1) };
  });
  // ---- 3: shoreDist sweep
  const targets = key === 'beach84' ? { 'J91 place': net.nodes.find(q => q.name === 'J91').p, 'J87 place': net.nodes.find(q => q.name === 'J87').p } : { 'Davenport Ct 1': sp(sensors['Q - Davenport Ct 1']), '1st St/104th St': sp(sensors['Q - 1st St/104th St']) };
  R.sweep = [30, 45, 60, 90, 120].map(sd => {
    const N = build(sd), so = N.nodes.map((n, i) => ({ n, i })).filter(({ n }) => n.shoreOutfall), own = new Map(so.map(({ n, i }) => { const p = N.pipes.find(q => q.to === i); return [N.nodes[p.from].name, { p: N.nodes[p.from].p, L: p.L, D: p.D, z: z[Math.floor(n.p[1]) * W + Math.floor(n.p[0])] }]; }));
    return { shoreDist: sd, shore_outfalls: so.length, offsite: N.nodes.filter(n => n.offsite).length, return_cells_above_0: [...own.values()].filter(o => o.z > 0).length, return_cells_above_tide: [...own.values()].filter(o => o.z > 1.463).length,
      targets: Object.fromEntries(Object.entries(targets).map(([t, p]) => {
        const lst = [...own].map(([nm, o]) => ({ node: nm, m: Math.hypot(o.p[0] - p[0], o.p[1] - p[1]), pipe_m: r2(o.L, 1), D: o.D, return_z: r2(o.z) })).sort((a, b) => a.m - b.m);
        return [t, { nearest: lst[0] && { ...lst[0], m: r2(lst[0].m, 1) }, within_100m: lst.filter(o => o.m <= 100).length }];
      })) };
  });
  // ---- 4: from each sensor's nearest inlet to its outfall, in the run's own network
  const nOf = 0.013, Co = 0.6, Ai = 0.2, downstream = (i) => net.pipes.findIndex(q => q.from === i);
  R.sensors = box.scored_names.map(nm => {
    const p = sp(sensors[nm]), near = inl.map((q, m) => ({ m, q, d: Math.hypot(net.nodes[q.node].p[0] - p[0], net.nodes[q.node].p[1] - p[1]) })).filter(x => x.q.grates > 0).sort((a, b) => a.d - b.d)[0];
    let i = near.q.node, L = 0, Dmin = Infinity, np = 0, Kp = 0, guard = 0, maxQ = 0; const first = downstream(i);
    while (guard++ < 400) { const k = downstream(i); if (k < 0) break; const q = net.pipes[k]; L += q.L; Dmin = Math.min(Dmin, q.D); np++; Kp += q.L * (nOf / (0.3117 * q.D ** (8 / 3))) ** 2; i = q.to; }
    const o = net.nodes[i], Kg = 1 / (2 * 9.81 * (Co * Ai * near.q.grates) ** 2), h = hgl.nodes[near.q.node];
    return { sensor: nm, inlet: net.nodes[near.q.node].name, m: Math.round(near.d), grates: near.q.grates, rim_m: r2(net.nodes[near.q.node].ground), outfall: o.name, offsite: !!o.offsite, pipes: np, path_m: Math.round(L), D_min_m: Dmin,
      // both losses go with q², so the split of the head between the grate and the pipes does not depend on the flow (this inlet alone, pipes full)
      head_share_grate: r2(Kg / (Kg + Kp), 3), head_share_pipes: r2(Kp / (Kg + Kp), 3), max_head_m: r2(h.maxHead, 3), back_m3: r2(hgl.inlets[near.m].backVol, 1), first_pipe_peakQ_m3s: r2(hgl.pipes[first]?.maxQ, 3), first_pipe_tPeak_h: r2((hgl.pipes[first]?.tMaxQ ?? 0) / 3600), street_max_depth_at_inlet_m: r2(hgl.inlets[near.m].maxDepth, 3) };
  });
  // ---- pocket volume at Beach 84 St
  if (key === 'beach84') {
    const p = sp(sensors['Q - Beach 84 St']), [si, sj] = cellOf(p), rows = JSON.parse(fs.readFileSync(path.join(here, '../results/20261210T2210Z-SH3.json'), 'utf8')).rows, row = rows.find(r => r.name === 'Q - Beach 84 St' && r.date === DATE), g = row.ground_m;
    const fill = (lev) => { // open 1 m cells joined to the sensor (8-way) with ground below lev; stops being a pocket if it reaches real water
      const seen = new Uint8Array(W * H), st = [sj * W + si]; seen[st[0]] = 1; let a = 0, v = 0, sea = 0; const inlets = new Set();
      while (st.length) { const k = st.pop(), i = k % W, j = (k / W) | 0; a++; v += lev - z[k]; if (water[k] && z[k] < 0) sea++;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const x = i + di, y = j + dj, q = y * W + x; if (x < 0 || y < 0 || x >= W || y >= H || seen[q] || bld[q] || z[q] >= lev) continue; seen[q] = 1; st.push(q); } }
      inl.forEach((q) => { const n = net.nodes[q.node]; if (q.grates > 0 && seen[q.fineCell ?? -1]) inlets.add(n.name); else if (q.grates > 0) { const [a0, b0] = cellOf(n.p); let hit = 0; for (let y = b0 - 3; y <= b0 + 3; y++) for (let x = a0 - 3; x <= a0 + 3; x++) if (x >= 0 && y >= 0 && x < W && y < H && seen[y * W + x]) hit = 1; if (hit) inlets.add(n.name); } });
      return { level_m: r2(lev, 3), area_m2: a, volume_m3: Math.round(v), reaches_sea: sea > 0, inlets_in_pocket: [...inlets] }; };
    const lm = g + row.model_in * 0.0254, lo = g + row.obs_in * 0.0254;
    R.pocket = { sensor_ground_m: g, obs_in: row.obs_in, model_in: row.model_in, peak_tide_m: row.hw_m, at_model_peak: fill(lm), at_peak_tide: fill(row.hw_m), at_observed: fill(lo) };
    const m91 = inl.findIndex(q => net.nodes[q.node].name === 'J91'), h91 = hgl.nodes[inl[m91].node].maxHead, orf = (dh) => r2(Co * Ai * Math.sqrt(2 * 9.81 * Math.max(0, dh)), 3);
    R.J91 = { max_head_m: r2(h91, 3), rim_m: r2(net.nodes[inl[m91].node].ground), back_m3: r2(hgl.inlets[m91].backVol, 1), note: 'no per-grate rate over time is saved; these are the orifice law and the first pipe', orifice_dry_street_m3s: orf(h91 - net.nodes[inl[m91].node].ground), orifice_at_model_peak_street_m3s: orf(h91 - lm), hours_to_pass_back_at_that_rate: r2(hgl.inlets[m91].backVol / orf(h91 - lm) / 3600, 2) };
    // a bucket estimate (not a model run): the pocket fills through g grates at the rim of J91 from the tide, orifice law,
    // with the pipe loss of the run's path (6 pipes) or of a direct 45 m outlet; it never gives water back
    const tab = []; for (let l = 1.0; l <= 1.6; l += 0.01) tab.push([l, fill(l + 1e-6).volume_m3]);
    const levelOf = (v) => { for (let q = 1; q < tab.length; q++) if (v <= tab[q][1]) return tab[q - 1][0] + (tab[q][0] - tab[q - 1][0]) * (v - tab[q - 1][1]) / Math.max(1e-9, tab[q][1] - tab[q - 1][1]); return tab.at(-1)[0]; };
    const T = sum.tide.pts, tide = (s) => { const q = T.findIndex(a => a[0] >= s); return q < 1 ? T[0][1] : T[q - 1][1] + (T[q][1] - T[q - 1][1]) * (s - T[q - 1][0]) / (T[q][0] - T[q - 1][0]); };
    const rim = net.nodes[inl[m91].node].ground, share = R.sensors[0].head_share_grate, K1 = 1 / (2 * 9.81 * (Co * Ai) ** 2), Kpath = K1 * (1 - share) / share, Kdir = 45 * (nOf / (0.3117 * 1.05 ** (8 / 3))) ** 2;
    const hw = T.filter(a => a[0] > 6 * 3600).reduce((a, b) => (b[1] > a[1] ? b : a))[0];
    const bucket = (gr, Kp) => { let v = 0, top = 0, peakQ = 0; for (let s = hw - 6 * 3600; s < hw + 6 * 3600; s += 5) { const dh = tide(s) - Math.max(rim, levelOf(v)); if (dh > 0) { const q = Math.sqrt(dh / (K1 / gr ** 2 + Kp)); peakQ = Math.max(peakQ, q); v += q * 5; } top = Math.max(top, levelOf(v)); } return { level_m: r2(top, 3), depth_at_sensor_in: r2((top - g) / 0.0254, 1), volume_m3: Math.round(v), peakQ_m3s: r2(peakQ, 3) }; };
    R.bucket = { hours_tide_over_rim: r2(T.filter(a => Math.abs(a[0] - hw) < 6 * 3600 && a[1] > rim).length * (T[1][0] - T[0][0]) / 3600, 1), ...Object.fromEntries([1, 2, 3, 4].flatMap(n => [[`${n} grates, run path`, bucket(n, Kpath)], [`${n} grates, direct 45 m`, bucket(n, Kdir)]])) };
  }
  console.log(`\n== ${key}`); for (const [k, v] of Object.entries(R)) { if (Array.isArray(v)) { console.log(k); for (const q of v) console.log('  ', JSON.stringify({ ...q, profile_every_5m: q.profile_every_5m?.map(a => `${a.m}:${a.z}${a.water ? 'w' : ''}${a.bld ? 'b' : ''}`).join(' ') })); } else console.log(k, JSON.stringify(v)); }
}
fs.writeFileSync(path.join(here, 'shoredist.json'), JSON.stringify(out, null, 1));
