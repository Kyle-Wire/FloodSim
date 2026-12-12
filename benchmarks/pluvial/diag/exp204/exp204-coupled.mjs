// EXP-2026-204 step 0 (T2, CPU, 12 Dec 2026): the dip replay WITH pipes. The EXP-201 replay's ground, roughness, soil, roof
// routing and area-mean rain, on the WHOLE box (as the GPU run), with every grate coupled to EPA SWMM through the app's own
// Coupler (src/coupler.js) on the GPU run's own network.inp. No FloodSim source edit: a small shim gives the CPU solver the
// readInlets / setInletRates pair the Coupler expects (the CPU solver has neither).
//   node exp204-coupled.mjs <run dir> <out json> [end s]
// env: PIPES=<x> scales every conduit diameter in the .inp (arm P; default 1), OUTHEAD=<m> holds every outfall at a FIXED
// stage that far below the street at it (arm O; unset = as the run), INLETS=assumed (real: not built yet, see README).
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { spawnSync } from 'node:child_process';
import { gridFromLonLatBox, toUTM } from '../../../../src/geo.js'; import { fetchDEM, fetchOSM, fetchNLCD, fetchSoils } from '../../../../src/ingest.js'; import { buildFine, coarsen, roofConnections } from '../../../../src/terrain.js';
import { breachChannels, bridgeMask } from '../../../../src/channels.js'; import { joinLines } from '../../../../src/crossings.js'; import { synthNetwork, outfallCells, DESIGN_DEFAULTS } from '../../../../src/drainage.js';
import { gaCells } from '../../../../src/soil.js'; import { CPUSolver } from '../../../../src/solver-cpu.js'; import { loadSWMM } from '../../../../src/swmm.js'; import { Coupler } from '../../../../src/coupler.js';
const [R, out, END = '61200'] = process.argv.slice(2), J = f => JSON.parse(fs.readFileSync(path.join(R, f))), S = J('summary.json'), miss = [], IN = 0.0254;
if ((process.env.INLETS || 'assumed') !== 'assumed') throw new Error('only INLETS=assumed is built in step 0');
const cached = async (url, o = {}) => { const u = new URL(url), f = path.join('.cache', createHash('sha1').update((o.method || 'GET') + ' ' + u.href + '\n' + (o.body || '')).digest('hex')); if (!fs.existsSync(f)) { miss.push(u.host); return new Response('', { status: 404 }); } return new Response(fs.readFileSync(f), { headers: { 'content-type': /wms/i.test(url) ? 'image/png' : 'application/json' } }); };
const decode = async (buf) => { const t = out + '.nlcd.png'; fs.writeFileSync(t, Buffer.from(buf)); const r = spawnSync('C:/Python314/python', ['-c', 'import sys,matplotlib.image as m,numpy as np;a=m.imread(sys.argv[1]);a=(a*255).round().astype("u1") if a.dtype!=np.uint8 else a;a=a if a.shape[2]==4 else np.dstack([a,np.full(a.shape[:2],255,"u1")]);sys.stdout.buffer.write(a.tobytes())', t], { maxBuffer: 1e9 }); if (r.status) throw new Error(String(r.stderr)); return { data: r.stdout }; };
// ---- ground and network: exactly the EXP-201 replay's build
const F = 2, fine = gridFromLonLatBox(...S.settings.area, 1), dem = await fetchDEM(fine, cached, () => {}, { waits: [] }), osm = await fetchOSM(fine.lonlatBounds(0.0004), cached);
const nlcd = await fetchNLCD(fine, cached, decode).catch(e => { console.log('NLCD', e.message); return null; }), soils = await fetchSoils(fine.lonlatBounds(0.0004), cached).catch(e => { console.log('SOIL', e.message); return []; });
const f = buildFine(fine, dem, osm, nlcd, soils, { curb: 0 }); f.bridge = bridgeMask(fine, f, osm.bridges); breachChannels(fine, f, joinLines(osm.waterways.filter(w => /river|stream|brook|canal|ditch|drain/.test(w.kind))));
const c = { ...coarsen(f, F, 1), F }, ga = gaCells(f, c.nx, c.ny, F, c.mask, { Se: 0.4 }); c.infil = ga.K; const net = synthNetwork(fine, f, osm, null, c, { designARI: 10, spacing: 60 });
const saved = J('inlets.json'); if (net.inlets.length !== saved.length || net.inlets.some((g, m) => g.fineCell !== saved[m].fineCell)) throw new Error('the rebuilt network is not the run\'s');
const inp = S.settings.inputs; net.opts = { ...net.opts, clog: 0, inletArea: +inp.inletArea, inletPerim: +inp.inletPerim, Cw: +inp.inletCw, Co: +inp.inletCo }; for (const g of net.inlets) if (g.crest == null) g.crest = +inp.inletCrest / 100;
const roof = roofConnections(c, net, +inp.downspout / 100, +inp.roof / 100, 80); c.rainField = roof.rainField;
const returns = outfallCells(net.nodes, fine.nx, { ...c, F }, new Set(net.inlets.map(g => g.cell)));
const { nx, ny } = c, N = nx * ny, A = F * F; console.log('cache misses', miss.length, 'soils', soils.length, 'nlcd', !!nlcd, 'inlets', net.inlets.length, 'nodes', net.nodes.length, 'returns', returns.length);
// ---- SWMM on the run's own .inp (arm P / O edit a copy of it)
let text = fs.readFileSync(path.join(R, 'network.inp'), 'utf8'); const PIPES = Number(process.env.PIPES ?? 1), OUTHEAD = process.env.OUTHEAD == null ? null : Number(process.env.OUTHEAD), edits = { pipes: 0, outfalls: 0 };
const section = (name, fn) => { const re = new RegExp(`(\\[${name}\\][^\\n]*\\n)([\\s\\S]*?)(?=\\n\\[|$)`); text = text.replace(re, (_, h, body) => h + body.split('\n').map(l => (!l.trim() || l.trim().startsWith(';')) ? l : fn(l)).join('\n')); };
if (PIPES !== 1) section('XSECTIONS', l => { const p = l.trim().split(/\s+/); if (p[1] !== 'CIRCULAR') return l; p[2] = (Number(p[2]) * PIPES).toFixed(4); edits.pipes++; return p.join('  '); });
if (OUTHEAD != null) { const gr = new Map(net.nodes.map(n => [n.name, n.ground])); section('OUTFALLS', l => { const p = l.trim().split(/\s+/); const g = gr.get(p[0]) ?? gr.get(p[0].replace(/X$/, '')); if (g == null) throw new Error('outfall ' + p[0] + ': no street ground'); edits.outfalls++; return [p[0], p[1], 'FIXED', (g - OUTHEAD).toFixed(3), p[3] === 'YES' || p[3] === 'NO' ? p[3] : 'NO'].join('  '); }); }
const swmm = await loadSWMM(); swmm.open(text);
// ---- surface solver, whole box, free edges (the run's sideEdges: free)
const s = new CPUSolver({ nx, ny, dx: F, z: c.z, mask: c.mask, manning: c.manning, ga: { psiD: ga.psiD, fmax: ga.fmax, perv: ga.perv }, bc: { west: 'outflow', east: 'outflow', south: 'outflow', north: 'outflow' }, hdry: 1e-5, hfront: 1e-3, dtDry: 2 });
s.hz.cell = () => {}; s.rainField = new Float64Array(s.NX * s.NY); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { s.infil[s.idx(i, j)] = c.infil[j * nx + i]; s.rainField[s.idx(i, j)] = c.rainField[j * nx + i]; }
// ---- the shim: exchange points = inlets (net order) then outfall-return cells, as the GPU solver's inlet list
const pts = [...net.inlets.map(g => g.cell), ...returns.map(r => r.cell)].map(k => s.idx(k % nx, (k / nx) | 0)), P = pts.length, rate = new Float64Array(P), vol = new Float64Array(P);
// app: the GPU's approachAt (F21 grate capture), as the street sandbox's CPU twin (benchmarks/physics/street/exec-cpu.mjs readInlets)
const approach = () => { const NX = s.NX, app = new Float32Array(4 * P); pts.forEach((cc, m) => { const i = cc % NX - (s.NX - nx) / 2, j = Math.floor(cc / NX) - (s.NY - ny) / 2;
  const f_ = [i > 0 ? Math.max(0, s.hu[cc - 1]) : 0, i < nx - 1 ? Math.max(0, -s.hu[cc + 1]) : 0, j > 0 ? Math.max(0, s.hv[cc - NX]) : 0, j < ny - 1 ? Math.max(0, -s.hv[cc + NX]) : 0];
  let k = 0; for (let q = 1; q < 4; q++) if (f_[q] > f_[k]) k = q; const fm = f_[k], nb = [cc - 1, cc + 1, cc - NX, cc + NX][k];
  app.set([fm * F, (f_[0] + f_[1] + f_[2] + f_[3] - fm) * F, fm > 0 ? s.h[nb] : 0, k >= 2 ? 1 : 0], 4 * m); }); return app; };
let exNet = 0; const shim = { nx, dx: F, rainRate: 0, async readInlets() { const v = Float64Array.from(vol); for (const x of v) exNet += x; vol.fill(0); return { vol: v, h: Float64Array.from(pts, q => s.h[q]), app: process.env.NOCAPTURE ? null : approach() }; }, setInletRates(q) { for (let m = 0; m < P; m++) rate[m] = q[m]; } };
const cp = new Coupler(shim, net, swmm, c.z, { interval: 2, roofArea: roof.roofArea, twoWay: !!inp.twoWay, returns, nodeArea: +inp.swmmMinArea || 1.2, tailwater: 'stage', stageRamp: 0 });
console.log('coupler: twoWay', cp.twoWay, 'follow', cp.follow, 'capture', cp.capture, 'grate opt', JSON.stringify(cp.opt[0]), 'edits', edits);
// ---- sensor
const PRJ = path.resolve(R, '..', '..'), site = JSON.parse(fs.readFileSync(path.join(PRJ, 'sensor.json'))).site, [E, Nn] = toUTM(site.lon, site.lat, fine.zone), si = Math.floor((E - fine.x0) / F), sj = Math.floor((fine.y1 - Nn) / F), sc = s.idx(si, sj);
const dist = k => F * Math.hypot(k % nx - si, ((k / nx) | 0) - sj);
// ---- run
const I = S.storm.intensityMMHR, B = S.storm.blockMin * 60, tEnd = Number(END), info = { capture_approach: !process.env.NOCAPTURE, project: path.basename(PRJ), run: path.basename(R), pipes_x: PIPES, outfall_head_below_street_m: OUTHEAD, inp_edits: edits, returns: returns.length, first_wet_s: null, first_wet_1cm_s: null };
const series = []; let next = 1800, wet = null, wet1 = null, t0 = Date.now(), peak = [0, 0];
const save = (final = false) => { const rep = cp.report(), hgl = J('hgl.json'), gpuNet = J('network.json'), byName = new Map(gpuNet.nodes.map((n, i) => [n.name, i]));
  const node = nm => { const i = net.nodes.findIndex(n => n.name === nm), g = byName.get(nm); return i < 0 ? null : { name: nm, ground_m: net.nodes[i].ground, cpu_maxHead_m: rep.nodes[i].maxHead, cpu_surchargedS: rep.nodes[i].surchargedS, cpu_tMax_s: rep.nodes[i].tMax, gpu_maxHead_m: g == null ? null : hgl.nodes[g].maxHead, gpu_surchargedS: g == null ? null : hgl.nodes[g].surchargedS, gpu_tMax_s: g == null ? null : hgl.nodes[g].tMax }; };
  const near = net.inlets.map((g, m) => ({ m, d: dist(g.cell), node: net.nodes[g.node].name })).filter(x => x.d <= 60).sort((a, b) => a.d - b.d);
  const dh = net.nodes.map((n, i) => { const g = byName.get(n.name); return g == null || rep.nodes[i].maxHead == null || hgl.nodes[g].maxHead == null ? null : rep.nodes[i].maxHead - hgl.nodes[g].maxHead; }).filter(v => v != null);
  info.t_s = s.t; info.max_sensor_in = s.maxDepth[sc] / IN; info.peak_sensor_t_s = peak[1];
  { let b = [0, null]; for (let k = 0; k < N; k++) if (c.mask[k] && c.roadFrac[k] > 0 && dist(k) <= 15) { const q = s.idx(k % nx, (k / nx) | 0); if (s.maxDepth[q] > b[0]) b = [s.maxDepth[q], k]; } info.M15_in = b[0] / IN; info.M15_dist_m = b[1] == null ? null : dist(b[1]); }
  info.nodes_near_sensor = [...new Set(near.map(x => x.node))].map(node); info.J103 = node('J103');
  info.all_nodes_maxHead_cpu_minus_gpu_m = dh.length ? { n: dh.length, mean: dh.reduce((a, v) => a + v, 0) / dh.length, rmse: Math.sqrt(dh.reduce((a, v) => a + v * v, 0) / dh.length), max_abs: Math.max(...dh.map(Math.abs)) } : null;
  info.grates_within_60m = near.map(x => ({ node: x.node, dist_m: +x.d.toFixed(1), intake_m3: rep.inlets[x.m].volume, peak_m3s: rep.inlets[x.m].peakQ, max_depth_in: rep.inlets[x.m].maxDepth / IN, backVol_m3: rep.inlets[x.m].backVol, retVol_m3: rep.inlets[x.m].retVol, gpu_volume_m3: saved[x.m].volume, gpu_maxDepth_in: saved[x.m].maxDepth / IN, gpu_backVol_m3: saved[x.m].backVol }));
  const exch = exNet + vol.reduce((a, x) => a + x, 0), st = s.volume(), W = s.vol, err = W.initial + W.rain - W.infil - W.outflow - (W.clipped || 0) - exch - st;
  info.surface_books_m3 = { rain_in: W.rain, infiltrated: W.infil, to_pipes_net: exch, out_over_edge: W.outflow, clipped: W.clipped || 0, standing: st, closing_error_m3: err, closing_error_pct: 100 * err / Math.max(1e-9, W.rain) };
  info.coupler_totals_m3 = { ...cp.totals }; info.gpu = { sensor_cell_max_in: null, network: S.results?.network ?? null, exchange: S.results?.exchange ?? null };
  if (final) info.swmm_continuity = SWMM_CONT;
  fs.writeFileSync(out, JSON.stringify({ info, series, swmm_report: final ? rep : undefined }, null, 1)); };
let SWMM_CONT = null; cp.tNext = 2;
while (s.t < tEnd - 1e-6) {
  const b = Math.floor(s.t / B + 1e-9), r = (I[b] ?? 0) / 3.6e6; s.rainRate = r; shim.rainRate = r;
  const dt = s.step(Math.max(1e-6, Math.min(2, (b + 1) * B - s.t, cp.tNext - s.t)));
  for (let m = 0; m < P; m++) { const q = rate[m], k = pts[m]; if (q > 0) { const h = s.h[k], take = Math.min(q * dt / A, h); if (take > 0) { const f_ = (h - take) / h; s.h[k] -= take; s.hu[k] *= f_; s.hv[k] *= f_; vol[m] += take * A; } } else if (q < 0) { s.h[k] += -q * dt / A; vol[m] -= -q * dt; } }
  if (s.h[sc] > peak[0]) peak = [s.h[sc], s.t]; s.maxDepth[sc] = Math.max(s.maxDepth[sc], s.h[sc]);
  if (wet == null && s.h[sc] > 0.05) { wet = s.t; info.first_wet_s = wet; } if (wet1 == null && s.h[sc] > 0.01) { wet1 = s.t; info.first_wet_1cm_s = wet1; }
  if (s.t >= cp.tNext - 1e-6) await cp.exchange();
  if (s.t >= next - 1e-6) { series.push([Math.round(s.t), s.h[sc], cp.state.head[net.nodes.findIndex(n => n.name === 'J103')] ?? null]); save(); console.log(`t ${(s.t / 3600).toFixed(1)} h  sensor ${(s.h[sc] / IN).toFixed(2)} in  max ${(s.maxDepth[sc] / IN).toFixed(2)} in  to pipes ${cp.totals.toNetwork.toFixed(0)} m3  surcharged ${cp.state.surcharged}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`); next += 1800; }
}
{ const st = Date.parse(S.storm.startUTC), iso = x => x == null ? null : new Date(st + x * 1000).toISOString(); info.storm_start_utc = S.storm.startUTC; info.first_wet_utc = iso(info.first_wet_s); info.first_wet_1cm_utc = iso(info.first_wet_1cm_s); info.peak_sensor_utc = iso(peak[1]); }
const rpt = swmm.finish(); SWMM_CONT = (await import('../../../../src/swmm.js')).SWMM.continuity(rpt); fs.writeFileSync(out.replace(/\.json$/, '') + '.rpt', rpt); save(true);
console.log(JSON.stringify(info, null, 1));
