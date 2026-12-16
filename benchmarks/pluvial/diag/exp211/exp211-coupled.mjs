// EXP-2026-211 (T2, CPU, 16 Dec 2026): EXP-204's coupled replay (copied from exp204/exp204-coupled.mjs, diag only, no src/ edit)
// plus TRUNK=<a m>: a combined-sewer trunk head imposed at every off-site outlet (proposal + amendment A1).
//   Off-site outlets are marked toStream (two-way) before the Coupler is made, so the coupler's stage path reaches them;
//   each coupler interval the stage of outlet i is the hydrograph: its invert until rain onset; linear rise to L at the end of
//   the peak rain hour + 30 min; hold 30 min; linear fall to the invert over 2 h; L = dip low (lowest road cell within 15 m of
//   the sensor, 1 m ground, EXP-210's rule) + a; capped at the outlet's own street. Until the hydrograph first rises above an
//   outlet's invert, SWMM's own outfall (NORMAL, free) is left untouched; after that the stage is never set below the invert.
//   A2: the rise starts at the start of the peak rain hour - 60 min; peak hour = the 60-min window of the run's area-mean series
//   with the most rain. HOLD_INVERT=1 (run S, A2): outlets marked toStream, stage set at each outlet's invert from t = 0 all run.
// Also: the FloodNet-datum read at the 15 m low (EXP-206: lowest open 1 m cell within 15 m; depth = coarse-cell water level
// minus that cell's ground; reading = depth - H), a 1-min trace there, outlet-street flooding, step-0 checks.
// env as exp204 (INLETS, NORAIN, STIDE, ...) plus TRUNK, H_IN (FloodNet low_point offset, in), CACHES (';' list, read only).
// Default end 72000 s: past the hydrograph's fall (it ends 66240 s at Wallabout, 67200 s at Linden) + 1 h.
// EXP-2026-204 step 0 (T2, CPU, 12 Dec 2026): the dip replay WITH pipes. The EXP-201 replay's ground, roughness, soil, roof
// routing and area-mean rain, on the WHOLE box (as the GPU run), with every grate coupled to EPA SWMM through the app's own
// Coupler (src/coupler.js) on the GPU run's own network.inp. No FloodSim source edit: a small shim gives the CPU solver the
// readInlets / setInletRates pair the Coupler expects (the CPU solver has neither).
//   node exp204-coupled.mjs <run dir> <out json> [end s]
// env: PIPES=<x> scales every conduit diameter in the .inp (arm P; default 1), OUTHEAD=<m> holds every outfall at a FIXED
// stage that far below the street at it (arm O; unset = as the run), INLETS=assumed|real. real: S1's rule (diag/mk-basins.mjs): the synthetic
// pipes, manholes and outfalls (taken from the run's own network.json, because toINP(synthNetwork) here differs from the run by up to 0.15-0.22 m in inverts and in some diameters) as an infrastructure layer (networkToLayer) without its inlets, plus the NYC DEP basins in the box
// (saved sparc-data/pluvial-a6/<project>.box-basins.json, 1 grate each), through realNetwork (each basin joins the nearest pipe
// within 30 m, splitting it). The .inp is then written by toINP with the run's routing (checked: toINP of the assumed network
// against the run's own network.inp).
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { spawnSync } from 'node:child_process';
import { gridFromLonLatBox, toUTM } from '../../../../src/geo.js'; import { downscaleDepth } from '../../../../src/downscale.js'; import { fetchDEM, fetchOSM, fetchNLCD, fetchSoils } from '../../../../src/ingest.js'; import { buildFine, coarsen, roofConnections } from '../../../../src/terrain.js';
import { breachChannels, bridgeMask } from '../../../../src/channels.js'; import { joinLines } from '../../../../src/crossings.js'; import { synthNetwork, outfallCells, toINP, DESIGN_DEFAULTS } from '../../../../src/drainage.js'; import { networkToLayer, layerInputs, feature } from '../../../../src/infra.js'; import { realNetwork } from '../../../../src/network-real.js'; import { fromUTM } from '../../../../src/geo.js'; import { toCells } from '../../../../src/ingest.js'; import { tidalEdgeCells } from '../../../../src/waterlevels.js';
import { gaCells } from '../../../../src/soil.js'; import { CPUSolver } from '../../../../src/solver-cpu.js'; import { loadSWMM } from '../../../../src/swmm.js'; import { Coupler } from '../../../../src/coupler.js';
const [R, out, END = '72000'] = process.argv.slice(2), J = f => JSON.parse(fs.readFileSync(path.join(R, f))), S = J('summary.json'), miss = [], IN = 0.0254;
const SET = process.env.INLETS || 'assumed'; if (!['assumed', 'real'].includes(SET)) throw new Error('INLETS must be assumed or real');
const CACHES = (process.env.CACHES || '.cache;C:/Users/kylew/FloodSim-pluvial/.cache').split(';').filter(Boolean);
const cached = async (url, o = {}) => { const u = new URL(url), key = createHash('sha1').update((o.method || 'GET') + ' ' + u.href + '\n' + (o.body || '')).digest('hex'), f = CACHES.map(d => path.join(d, key)).find(x => fs.existsSync(x)) ?? path.join('.cache', key); if (!fs.existsSync(f)) { miss.push(u.host); return new Response('', { status: 404 }); } return new Response(fs.readFileSync(f), { headers: { 'content-type': /wms/i.test(url) ? 'image/png' : 'application/json' } }); };
const decode = async (buf) => { const t = out + '.nlcd.png'; fs.writeFileSync(t, Buffer.from(buf)); const r = spawnSync('C:/Python314/python', ['-c', 'import sys,matplotlib.image as m,numpy as np;a=m.imread(sys.argv[1]);a=(a*255).round().astype("u1") if a.dtype!=np.uint8 else a;a=a if a.shape[2]==4 else np.dstack([a,np.full(a.shape[:2],255,"u1")]);sys.stdout.buffer.write(a.tobytes())', t], { maxBuffer: 1e9 }); if (r.status) throw new Error(String(r.stderr)); return { data: r.stdout }; };
// ---- ground and network: exactly the EXP-201 replay's build
const F = 2, fine = gridFromLonLatBox(...S.settings.area, 1), dem = await fetchDEM(fine, cached, () => {}, { waits: [] }), osm = await fetchOSM(fine.lonlatBounds(0.0004), cached);
const nlcd = await fetchNLCD(fine, cached, decode).catch(e => { console.log('NLCD', e.message); return null; }), soils = await fetchSoils(fine.lonlatBounds(0.0004), cached).catch(e => { console.log('SOIL', e.message); return []; });
const f = buildFine(fine, dem, osm, nlcd, soils, { curb: 0 }); f.bridge = bridgeMask(fine, f, osm.bridges); breachChannels(fine, f, joinLines(osm.waterways.filter(w => /river|stream|brook|canal|ditch|drain/.test(w.kind))));
const c = { ...coarsen(f, F, 1), F }, ga = gaCells(f, c.nx, c.ny, F, c.mask, { Se: 0.4 }); c.infil = ga.K; const syn = synthNetwork(fine, f, osm, null, c, { designARI: 10, spacing: 60 });
const saved = J('inlets.json'); if (syn.inlets.length !== saved.length || syn.inlets.some((g, m) => g.fineCell !== saved[m].fineCell)) throw new Error('the rebuilt network is not the run\'s');
const PNAME = path.basename(path.resolve(R, '..', '..')); let net = syn, realStats = null;
if (SET === 'real') {
  const ll = n => fromUTM(fine.x0 + n.p[0], fine.y1 - n.p[1], fine.zone), cellLL = k => fromUTM(fine.x0 + (k % fine.nx) + .5, fine.y1 - ((k / fine.nx) | 0) - .5, fine.zone);
  const basins = JSON.parse(fs.readFileSync(`C:/Users/kylew/sparc-data/pluvial-a6/${PNAME}.box-basins.json`)).filter(q => q.the_geom).map(q => q.the_geom.coordinates);
  const RN = J('network.json'), runNet = { nodes: RN.nodes, inlets: [], opts: syn.opts, pipes: RN.pipes.map(q => ({ ...q, inOffset: q.invUp - RN.nodes[q.from].invert, outOffset: q.invDown - RN.nodes[q.to].invert })) };
  const fc = { type: 'FeatureCollection', features: [...networkToLayer(runNet, ll, cellLL).filter(q => q.properties.type !== 'inlet'), ...basins.map(([lo, la]) => feature('inlet', { type: 'Point', coordinates: [lo, la] }, { grates: 1 }))] };
  const LY = layerInputs(JSON.parse(JSON.stringify(fc))); net = realNetwork(fine, f, LY.pipes, { ...c, F }, { realInlets: LY.inlets, outfalls: LY.outfalls });
  realStats = { basins_in_file: basins.length, basins_used: net.stats?.grates, dropped_over_30m: net.stats?.unconnectedGrates, inlets: net.inlets.length, nodes: net.nodes.length, pipes: net.pipes.length, outfalls: net.nodes.filter(q => q.outfall).length };
  { const key = q => Math.round(q.p[0]) + ',' + Math.round(q.p[1]), m = new Map(net.nodes.map(q => [key(q), q])), hit = RN.nodes.filter(q => !q.offsite && !q.storage).map(q => [q, m.get(key(q))]).filter(([, b]) => b); realStats.run_nodes_matched_by_position = hit.length + ' of ' + RN.nodes.filter(q => !q.offsite && !q.storage).length; realStats.max_abs_invert_diff_m = +Math.max(0, ...hit.map(([a, b]) => Math.abs(a.invert - b.invert))).toFixed(4); const dR = RN.pipes.filter(q => !q.offsite && !q.storageLink).map(q => q.D).sort(), dN = net.pipes.filter(q => !q.offsite && !q.storageLink && !q.inletLink).map(q => q.D).sort(); realStats.pipe_D_lists_equal = JSON.stringify(dR) === JSON.stringify(dN); realStats.pipes_run_vs_real = [dR.length, dN.length]; const LD = a => { const o = {}; for (const q of a) o[q.D] = +((o[q.D] || 0) + q.L).toFixed(1); return o; }; realStats.length_by_D_run = LD(RN.pipes.filter(q => !q.offsite && !q.storageLink)); realStats.length_by_D_real = LD(net.pipes.filter(q => !q.offsite && !q.storageLink)); }
  if (process.env.TRACE) { // fate of every basin: off the grid, over 30 m from a pipe, on a node that became an outfall, merged on a cell another manhole exchanges at, or a live grate
    const W = fine.nx, H = fine.ny, cells = basins.map(b => toCells(fine, [b])[0]), lines = LY.pipes.map(r => toCells(fine, r.line));
    const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
    const near = p => Math.min(...lines.map(l => Math.min(...l.slice(1).map((b, k) => segD(p, l[k], b))))) * fine.dx;
    const low = p => { const ci = Math.floor(p[0]), cj = Math.floor(p[1]); let best = Infinity, bk = -1; for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) { if (i < 0 || j < 0 || i >= W || j >= H) continue; const k = j * W + i; if (!f.bld[k] && f.z[k] < best) { best = f.z[k]; bk = k; } } return bk >= 0 ? bk : Math.min(H - 1, Math.max(0, cj)) * W + Math.min(W - 1, Math.max(0, ci)); };
    const onJ = new Map(); net.nodes.forEach((n, i) => { if (!n.outfall) for (const k of n.inletFine) onJ.set(k, (onJ.get(k) || []).concat(i)); });
    const fate = { off_grid: 0, over_30m: 0, attached: 0, on_outfall_node: 0 }, outfallCases = [];
    cells.forEach((p, b) => { if (p[0] < 0 || p[1] < 0 || p[0] >= W || p[1] >= H) { fate.off_grid++; return; } const d = near(p); if (d > 30) { fate.over_30m++; return; } fate.attached++;
      if (!onJ.has(low(p))) { fate.on_outfall_node++; const o = net.nodes.map((n, i) => [i, Math.hypot(n.p[0] - p[0], n.p[1] - p[1]) * fine.dx]).filter(([i]) => net.nodes[i].outfall).sort((x, y) => x[1] - y[1])[0]; const nn = net.nodes.map((n, i) => [i, Math.hypot(n.p[0] - p[0], n.p[1] - p[1]) * fine.dx]).sort((x, y) => x[1] - y[1]).slice(0, 2).map(([i, m]) => { const n = net.nodes[i]; return n.name + "@" + m.toFixed(1) + "m:" + (n.outfall ? "outfall" : "junction") + ":grates" + n.inletFine.length + ":fineIn=" + n.inletFine.includes(low(p)); }); outfallCases.push({ basin: b, to_pipe_m: +d.toFixed(1), nearest_nodes: nn, nearest_outfall: net.nodes[o[0]].name, at_m: +o[1].toFixed(1), edge: !!net.nodes[o[0]].edge }); } });
    const onNodes = net.nodes.reduce((s, n) => s + (n.outfall ? 0 : n.inletFine.length), 0), live = net.inlets.reduce((s, g) => s + g.grates, 0);
    fate.on_junctions = onNodes; fate.lost_cell_taken_by_other_manhole = onNodes - live; fate.live_grates = live; fate.unconnectedGrates_stat = net.stats.unconnectedGrates;
    realStats.basin_fate = fate; realStats.basins_on_outfall_nodes = outfallCases; console.log('basin fate:', JSON.stringify(fate), JSON.stringify(outfallCases)); if (process.env.TRACE === 'only') process.exit(0); }
  console.log('real basins (S1 rule):', JSON.stringify(realStats)); }
const inp = S.settings.inputs; net.opts = { ...net.opts, clog: 0, inletArea: +inp.inletArea, inletPerim: +inp.inletPerim, Cw: +inp.inletCw, Co: +inp.inletCo }; for (const g of net.inlets) if (g.crest == null) g.crest = +inp.inletCrest / 100;
const roof = roofConnections(c, net, +inp.downspout / 100, +inp.roof / 100, 80); c.rainField = roof.rainField;
const returns = outfallCells(net.nodes, fine.nx, { ...c, F }, new Set(net.inlets.map(g => g.cell)));
const { nx, ny } = c, N = nx * ny, A = F * F; console.log('cache misses', miss.length, 'soils', soils.length, 'nlcd', !!nlcd, 'inlets', net.inlets.length, 'nodes', net.nodes.length, 'returns', returns.length);
// ---- SWMM on the run's own .inp (arm P / O edit a copy of it)
// OUTLEVEL=<m> (arm O', amendment A1): every outfall held at ONE level, the lowest street at any outfall less that much. NORAIN=1: no rain on ground or roofs.
const runInp = fs.readFileSync(path.join(R, 'network.inp'), 'utf8'), hm = /END_TIME\s+(\S+)/.exec(runInp)[1].split(':').map(Number), durationS = (Number(/END_DATE\s+\d+\/(\d+)\//.exec(runInp)[1]) - 1) * 86400 + hm[0] * 3600 + hm[1] * 60 + (hm[2] || 0);
const mkInp = n => toINP(n, fine, { durationS, title: 'FloodSim synthetic network (data tier 2)', pressurise: !!inp.twoWay, routing: { routingStep: +inp.swmmStep, variableStep: +inp.swmmVarStep, headTol: +inp.swmmHeadTol / 1000, maxTrials: +inp.swmmTrials, minSurfArea: +inp.swmmMinArea, minSlope: +inp.swmmMinSlope, surcharge: inp.swmmSurcharge, inertialDamping: inp.swmmDamping, normalFlowLimited: inp.swmmNormal, lengthen: !!inp.swmmLengthen } });
const norm = s_ => s_.replace(/\r/g, '').split('\n').map(l => l.trimEnd()).filter(l => l && !/^;/.test(l)), A1 = norm(mkInp(syn)), A2 = norm(runInp), dk = A1.findIndex((l, q) => l !== A2[q]), inpCheck = { lines_run: A2.length, lines_toINP: A1.length, differing: A1.filter((l, k) => l !== A2[k]).length, first_diff: dk < 0 ? null : [A1[dk], A2[dk]] }; console.log('toINP(assumed) vs run network.inp:', JSON.stringify(inpCheck));
let text = SET === 'real' ? mkInp(net) : runInp; const PIPES = Number(process.env.PIPES ?? 1), OUTHEAD = process.env.OUTHEAD == null ? null : Number(process.env.OUTHEAD), edits = { pipes: 0, outfalls: 0 };
const OUTLEVEL = process.env.OUTLEVEL == null ? null : Math.min(...net.nodes.filter(n => n.outfall).map(n => n.ground)) - Number(process.env.OUTLEVEL), HELD = OUTHEAD != null || OUTLEVEL != null, heldAt = g => OUTLEVEL ?? g - OUTHEAD;
const section = (name, fn) => { const re = new RegExp(`(\\[${name}\\][^\\n]*\\n)([\\s\\S]*?)(?=\\n\\[|$)`); text = text.replace(re, (_, h, body) => h + body.split('\n').map(l => (!l.trim() || l.trim().startsWith(';')) ? l : fn(l)).join('\n')); };
if (PIPES !== 1) section('XSECTIONS', l => { const p = l.trim().split(/\s+/); if (p[1] !== 'CIRCULAR') return l; p[2] = (Number(p[2]) * PIPES).toFixed(4); edits.pipes++; return p.join('  '); });
if (OUTHEAD != null && OUTLEVEL != null) throw new Error('OUTHEAD and OUTLEVEL are two different arms'); if (HELD) { const gr = new Map(net.nodes.map(n => [n.name, n.ground])); section('OUTFALLS', l => { const p = l.trim().split(/\s+/); const g = gr.get(p[0]) ?? gr.get(p[0].replace(/X$/, '')); if (g == null) throw new Error('outfall ' + p[0] + ': no street ground'); edits.outfalls++; return [p[0], p[1], 'FIXED', heldAt(g).toFixed(3), p[3] === 'YES' || p[3] === 'NO' ? p[3] : 'NO'].join('  '); }); }
fs.writeFileSync(out.replace(/\.json$/, '') + '.inp', text); // the exact SWMM input this run opens, edits included
const swmm = await loadSWMM(); swmm.open(text);
// ---- surface solver, whole box, free edges (the run's sideEdges: free)
// STIDE=1 (implies TIDE): the surface side of the tide as the GPU run had it (app/map.js stageEdgeCells + startWater):
// edge cells on mapped water (NLCD 11/90/95, or within 30 m of an OSM river/stream/canal/tidal line) → tidalEdgeCells at
// the highest level from 1 h before the storm to 1 h after its tail; the solver holds them at the tide (setStage), and
// the run's own start_depth.asc is the starting water.
let stageCells = null, startDepth = null;
if (process.env.STIDE) {
  if (!S.tide?.pts?.length) throw new Error('STIDE set but the run has no tide series');
  const W_ = fine.nx, lines = (osm.waterways || []).filter(w => /river|stream|canal|tidal/.test(w.kind)).map(w => toCells(fine, w.line));
  const nearW = (fi, fj) => lines.some(l => { for (let q = 0; q + 1 < l.length; q++) { const [ax, ay] = l[q], [bx, by] = l[q + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((fi - ax) * dx + (fj - ay) * dy) / L2)); if (Math.hypot(fi - ax - t * dx, fj - ay - t * dy) * fine.dx < 30) return true; } return false; });
  const water = new Uint8Array(c.nx * c.ny);
  for (let J = 0; J < c.ny; J++) for (let I = 0; I < c.nx; I++) { if (I && J && I < c.nx - 1 && J < c.ny - 1) continue; const K = J * c.nx + I; if (!c.mask[K]) continue; const fi = I * F + F / 2, fj = J * F + F / 2, cls = nlcd?.[Math.min(fine.ny - 1, fj | 0) * W_ + Math.min(W_ - 1, fi | 0)]; if (cls === 11 || cls === 90 || cls === 95 || nearW(fi, fj)) water[K] = 1; }
  const P_ = S.tide.pts, t1 = S.storm.durationMin * 60 + Number(S.settings.inputs.tail) * 60, inWin = P_.filter(([t]) => t >= -3600 && t <= t1 + 3600).map(p => p[1]);
  const lvl0 = (() => { let lo = 0; while (lo + 1 < P_.length && P_[lo + 1][0] <= 0) lo++; const [ta, va] = P_[lo], [tb, vb] = P_[Math.min(lo + 1, P_.length - 1)]; return tb > ta ? va + (vb - va) * (0 - ta) / (tb - ta) : va; })();
  const top = Math.max(...inWin, lvl0); stageCells = tidalEdgeCells(c, c.mask, water, top);
  const asc = fs.readFileSync(path.join(R, 'start_depth.asc'), 'utf8').trim().split(/\r?\n/), hdr = Object.fromEntries(asc.slice(0, 6).map(l => l.trim().split(/\s+/)).map(([k, v]) => [k.toLowerCase(), +v]));
  if (hdr.ncols !== c.nx || hdr.nrows !== c.ny) throw new Error(`start_depth.asc is ${hdr.ncols}x${hdr.nrows}, the grid is ${c.nx}x${c.ny}`);
  startDepth = new Float64Array(c.nx * c.ny); asc.slice(6).forEach((l, j) => l.trim().split(/\s+/).forEach((v, i) => { const x = +v; startDepth[j * c.nx + i] = x > 0 && x !== hdr.nodata_value ? x : 0; }));
  console.log('surface tide: water edge cells', water.reduce((a, v) => a + v, 0), 'stage cells', stageCells?.length ?? 0, 'top', top, 'start level', lvl0, 'start water m3', startDepth.reduce((a, v) => a + v, 0) * F * F);
}
const s = new CPUSolver({ nx, ny, dx: F, z: c.z, mask: c.mask, manning: c.manning, ga: { psiD: ga.psiD, fmax: ga.fmax, perv: ga.perv }, bc: { west: 'outflow', east: 'outflow', south: 'outflow', north: 'outflow' }, ...(stageCells?.length ? { stageCells } : {}), hdry: 1e-5, hfront: 1e-3, dtDry: 2 });
if (startDepth) s.setDepth((x, y) => startDepth[Math.floor(y / F) * nx + Math.floor(x / F)]);
s.hz.cell = () => {}; s.rainField = new Float64Array(s.NX * s.NY); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { s.infil[s.idx(i, j)] = c.infil[j * nx + i]; s.rainField[s.idx(i, j)] = c.rainField[j * nx + i]; }
// ---- the shim: exchange points = inlets (net order) then outfall-return cells, as the GPU solver's inlet list
const pts = [...net.inlets.map(g => g.cell), ...returns.map(r => r.cell)].map(k => s.idx(k % nx, (k / nx) | 0)), P = pts.length, rate = new Float64Array(P), vol = new Float64Array(P);
// app: the GPU's approachAt (F21 grate capture), as the street sandbox's CPU twin (benchmarks/physics/street/exec-cpu.mjs readInlets)
const approach = () => { const NX = s.NX, app = new Float32Array(4 * P); pts.forEach((cc, m) => { const i = cc % NX - (s.NX - nx) / 2, j = Math.floor(cc / NX) - (s.NY - ny) / 2;
  const f_ = [i > 0 ? Math.max(0, s.hu[cc - 1]) : 0, i < nx - 1 ? Math.max(0, -s.hu[cc + 1]) : 0, j > 0 ? Math.max(0, s.hv[cc - NX]) : 0, j < ny - 1 ? Math.max(0, -s.hv[cc + NX]) : 0];
  let k = 0; for (let q = 1; q < 4; q++) if (f_[q] > f_[k]) k = q; const fm = f_[k], nb = [cc - 1, cc + 1, cc - NX, cc + NX][k];
  app.set([fm * F, (f_[0] + f_[1] + f_[2] + f_[3] - fm) * F, fm > 0 ? s.h[nb] : 0, k >= 2 ? 1 : 0], 4 * m); }); return app; };
let exNet = 0; const shim = { nx, dx: F, rainRate: 0, async readInlets() { const v = Float64Array.from(vol); for (const x of v) exNet += x; vol.fill(0); return { vol: v, h: Float64Array.from(pts, q => s.h[q]), app: process.env.NOCAPTURE ? null : approach() }; }, setInletRates(q) { for (let m = 0; m < P; m++) rate[m] = q[m]; } };
// the run's outfalls on mapped water keep that mark on the real-basin network (realNetwork always clears it), so the coupler
// gives them the tide: matched by position (within 2 m). Linden: the run's O73 is O85 here. Bell and Wallabout have none.
const waterOutfalls = []; if (SET === 'real') for (const q of syn.nodes.filter(n => n.outfall && n.toStream)) { const n = net.nodes.filter(n => n.outfall && !n.offsite).map(n => [n, Math.hypot(n.p[0] - q.p[0], n.p[1] - q.p[1]) * fine.dx]).sort((a, b) => a[1] - b[1])[0]; if (!n || n[1] > 2) throw new Error('no outfall at the run\'s ' + q.name); n[0].toStream = true; waterOutfalls.push([q.name, n[0].name]); }
// ---- EXP-211 TRUNK: off-site outlets, the hydrograph, and the two lows
const TRUNK = process.env.HOLD_INVERT ? 0 : process.env.TRUNK == null ? null : Number(process.env.TRUNK), IN_ = 0.0254, H_IN = process.env.H_IN == null ? null : Number(process.env.H_IN);
const site0 = JSON.parse(fs.readFileSync(path.join(path.resolve(R, '..', '..'), 'sensor.json'))).site, [sE, sN] = toUTM(site0.lon, site0.lat, fine.zone), fx = sE - fine.x0, fy = fine.y1 - sN;
const lowOf = (ok) => { let b = null; for (let j = Math.max(0, Math.floor(fy - 16)); j <= Math.min(fine.ny - 1, Math.ceil(fy + 16)); j++) for (let i = Math.max(0, Math.floor(fx - 16)); i <= Math.min(fine.nx - 1, Math.ceil(fx + 16)); i++) { const k = j * fine.nx + i, d = Math.hypot(i + .5 - fx, j + .5 - fy) * fine.dx; if (d > 15 || !ok(k)) continue; if (!b || f.z[k] < b.z) b = { z: f.z[k], k, i, j, d }; } return b; };
const dipLow = lowOf(k => f.road[k] && !f.bld[k]), readLow = lowOf(k => !f.bld[k]); // EXP-210 dip (road) for L; EXP-206 low (open) for the reading
const rainI = S.storm.intensityMMHR, BLK = S.storm.blockMin * 60, nHr = Math.round(3600 / BLK); let pk = 0, pkSum = -1; for (let k = 0; k + nHr <= rainI.length; k++) { let x = 0; for (let q = k; q < k + nHr; q++) x += rainI[q]; if (x > pkSum) { pkSum = x; pk = k; } }
const tOn = Math.max(0, pk * BLK - 3600), tFirstRain = Math.max(0, rainI.findIndex(v => v > 0)) * BLK, // A2: the rise starts 60 min before the peak rain hour
  HOLD_INV = !!process.env.HOLD_INVERT,  tPk1 = (pk + nHr) * BLK, tRise = tPk1 + 1800, tHold = tRise + 1800, tFall = tHold + 7200;
const L = TRUNK == null ? null : dipLow.z + TRUNK;
const trunkFrac = t => t <= tOn ? 0 : t < tRise ? (t - tOn) / (tRise - tOn) : t <= tHold ? 1 : t < tFall ? 1 - (t - tHold) / 7200 : 0;
const trunk = TRUNK == null ? [] : net.nodes.map((n, i) => n.outfall && n.offsite ? i : -1).filter(i => i >= 0);
const trunkStage = (i, t) => { const n = net.nodes[i]; if (HOLD_INV) return n.invert; const top = Math.min(L, n.ground); return top <= n.invert ? n.invert : n.invert + (top - n.invert) * trunkFrac(t); };
if (TRUNK != null) { if (!trunk.length) throw new Error('TRUNK: no off-site outlet in the network'); for (const i of trunk) net.nodes[i].toStream = true; }
const trunkInfo = TRUNK == null ? null : { mode: HOLD_INV ? 'S: toStream, stage held at each outlet invert all run (A2)' : 'trunk hydrograph (A2 timing)', first_rain_s: tFirstRain, a_m: HOLD_INV ? null : TRUNK, dip_low_m: +dipLow.z.toFixed(3), dip_low_dist_m: +dipLow.d.toFixed(1), L_m: +L.toFixed(3), rain_onset_s: tOn, peak_hour_s: [pk * BLK, tPk1], peak_hour_mm: +(pkSum / nHr).toFixed(2), rise_start_s: tOn, rise_end_s: tRise, hold_end_s: tHold, fall_end_s: tFall,
  storm_start_utc: S.storm.startUTC, outlets: trunk.map(i => ({ name: net.nodes[i].name, street_m: +net.nodes[i].ground.toFixed(3), invert_m: +net.nodes[i].invert.toFixed(3), top_m: +Math.min(L, net.nodes[i].ground).toFixed(3), capped_at_street: L > net.nodes[i].ground, never_above_invert: Math.min(L, net.nodes[i].ground) <= net.nodes[i].invert })) };
console.log('EXP-211 lows: dip (road) ', JSON.stringify(dipLow && { z: dipLow.z, d: dipLow.d }), 'read (open)', JSON.stringify(readLow && { z: readLow.z, d: readLow.d }), 'offsite outlets', net.nodes.filter(n => n.outfall && n.offsite).length, 'of', net.nodes.filter(n => n.outfall).length, 'outfalls');
if (trunkInfo) console.log('EXP-211 trunk:', JSON.stringify({ ...trunkInfo, outlets: trunkInfo.outlets.length }));
const cp = new Coupler(shim, net, swmm, c.z, { interval: 2, roofArea: roof.roofArea, twoWay: !!inp.twoWay, returns, nodeArea: +inp.swmmMinArea || 1.2, tailwater: 'stage', stageRamp: 0 });
// the coupler hands every streamOutfall one stage; the trunk outlets take their own hydrograph value instead (per outlet, capped)
let tNow = 0; const trunkSw = new Map(trunk.map(i => [cp.swIdx[i], i])), active = new Set(), setStage0 = swmm.setOutfallStage.bind(swmm), lastSet = new Map();
swmm.setOutfallStage = (si, z) => { const i = trunkSw.get(si); if (i == null) return setStage0(si, z); const v = trunkStage(i, tNow); if (!active.has(i)) { if (!HOLD_INV && v <= net.nodes[i].invert + 1e-9) return; active.add(i); } /* S (HOLD_INVERT): set at the invert from the first exchange */ const w = Math.max(v, net.nodes[i].invert); lastSet.set(i, w); return setStage0(si, w); };
const step0 = { max_abs_head_minus_stage_m: 0, worst: null, checked: 0, head_above_stage_by_flow: 0, surcharged_first_10s: [], surcharged_max_first_600s: 0 };
const outStreet = trunk.map(i => ({ i, up: net.pipes.find(q => q.to === i)?.from ?? -1 })).map(o => ({ ...o, max: -Infinity, t: null }));
const lowK = readLow ? Math.floor(readLow.j / F) * nx + Math.floor(readLow.i / F) : null; let lowMax = 0, lowMaxT = null; const lowTrace = []; let lowNext = 0, hc = new Float64Array(nx * ny);
// depth on the 1 m low cell as the app writes its 1 m grids (app/map.js toFine -> src/downscale.js downscaleDepth, hmin 5 mm), from a solver-grid field
const lowDepth = (get) => { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) hc[j * nx + i] = get(s.idx(i, j)); return downscaleDepth(c, hc, 1, f, F, 0.005)[readLow.k]; };
console.log('coupler: twoWay', cp.twoWay, 'follow', cp.follow, 'capture', cp.capture, 'grate opt', JSON.stringify(cp.opt[0]), 'edits', edits);
// ---- sensor
const PRJ = path.resolve(R, '..', '..'), site = JSON.parse(fs.readFileSync(path.join(PRJ, 'sensor.json'))).site, [E, Nn] = toUTM(site.lon, site.lat, fine.zone), si = Math.floor((E - fine.x0) / F), sj = Math.floor((fine.y1 - Nn) / F), sc = s.idx(si, sj);
const dist = k => F * Math.hypot(k % nx - si, ((k / nx) | 0) - sj);
// ---- run
const I = S.storm.intensityMMHR, B = S.storm.blockMin * 60, tEnd = Number(END), info = { inlets: SET, real_stats: realStats, inp_check: inpCheck, capture_approach: !process.env.NOCAPTURE, project: path.basename(PRJ), run: path.basename(R), pipes_x: PIPES, outfall_head_below_street_m: OUTHEAD, outfall_one_level_m: OUTLEVEL, no_rain: !!process.env.NORAIN, inp_edits: edits, returns: returns.length, first_wet_s: null, first_wet_1cm_s: null };
const series = []; let next = 1800, wet = null, wet1 = null, t0 = Date.now(), peak = [0, 0];
const save = (final = false) => { const rep = cp.report(), hgl = J('hgl.json'), gpuNet = J('network.json'), byName = new Map(gpuNet.nodes.map((n, i) => [n.name, i]));
  const node = nm => { const i = net.nodes.findIndex(n => n.name === nm), g = byName.get(nm); return i < 0 ? null : { name: nm, ground_m: net.nodes[i].ground, cpu_maxHead_m: rep.nodes[i].maxHead, cpu_surchargedS: rep.nodes[i].surchargedS, cpu_tMax_s: rep.nodes[i].tMax, gpu_maxHead_m: g == null ? null : hgl.nodes[g].maxHead, gpu_surchargedS: g == null ? null : hgl.nodes[g].surchargedS, gpu_tMax_s: g == null ? null : hgl.nodes[g].tMax }; };
  const near = net.inlets.map((g, m) => ({ m, d: dist(g.cell), node: net.nodes[g.node].name })).filter(x => x.d <= 60).sort((a, b) => a.d - b.d);
  const dh = net.nodes.map((n, i) => { const g = byName.get(n.name); return g == null || rep.nodes[i].maxHead == null || hgl.nodes[g].maxHead == null ? null : rep.nodes[i].maxHead - hgl.nodes[g].maxHead; }).filter(v => v != null);
  info.t_s = s.t; info.max_sensor_in = s.maxDepth[sc] / IN; info.peak_sensor_t_s = peak[1];
  { let b = [0, null]; for (let k = 0; k < N; k++) if (c.mask[k] && c.roadFrac[k] > 0 && dist(k) <= 15) { const q = s.idx(k % nx, (k / nx) | 0); if (s.maxDepth[q] > b[0]) b = [s.maxDepth[q], k]; } info.M15_in = b[0] / IN; info.M15_dist_m = b[1] == null ? null : dist(b[1]); }
  info.nodes_near_sensor = [...new Set(near.map(x => x.node))].map(node); info.J103 = node('J103');
  info.all_nodes_maxHead_cpu_minus_gpu_m = dh.length ? { n: dh.length, mean: dh.reduce((a, v) => a + v, 0) / dh.length, rmse: Math.sqrt(dh.reduce((a, v) => a + v * v, 0) / dh.length), max_abs: Math.max(...dh.map(Math.abs)) } : null;
  info.grates_within_60m = near.map(x => ({ node: x.node, dist_m: +x.d.toFixed(1), intake_m3: rep.inlets[x.m].volume, peak_m3s: rep.inlets[x.m].peakQ, max_depth_in: rep.inlets[x.m].maxDepth / IN, backVol_m3: rep.inlets[x.m].backVol, retVol_m3: rep.inlets[x.m].retVol, gpu_volume_m3: SET === 'assumed' ? saved[x.m].volume : null, gpu_maxDepth_in: SET === 'assumed' ? saved[x.m].maxDepth / IN : null, gpu_backVol_m3: SET === 'assumed' ? saved[x.m].backVol : null }));
  const exch = exNet + vol.reduce((a, x) => a + x, 0), st = s.volume(), W = s.vol, err = W.initial + W.rain - W.infil - W.outflow - (W.clipped || 0) - exch - st;
  info.surface_books_m3 = { rain_in: W.rain, infiltrated: W.infil, to_pipes_net: exch, out_over_edge: W.outflow, clipped: W.clipped || 0, standing: st, closing_error_m3: err, closing_error_pct: 100 * err / Math.max(1e-9, W.rain) };
  info.coupler_totals_m3 = { ...cp.totals }; info.gpu = { sensor_cell_max_in: null, network: S.results?.network ?? null, exchange: S.results?.exchange ?? null };
  info.water_outfalls_run_to_here = waterOutfalls;
  { const sur = net.nodes.map((n, i) => ({ name: n.name, s: rep.nodes[i].surchargedS, flood_m3: rep.nodes[i].floodVol, off: !!n.offsite, d: Math.hypot(n.p[0] / F - si, n.p[1] / F - sj) * F })).filter(n => !n.off && n.s > 0).sort((a, b) => b.s - a.s); info.surcharged_nodes = { count: sur.length, total_s: sur.reduce((a, n) => a + n.s, 0), max_s: sur[0]?.s ?? 0, list: sur.map(n => [n.name, n.s, +n.d.toFixed(0)]) }; }
  info.outfall_heads = net.nodes.map((n, i) => n.outfall ? { name: n.name, street_m: +n.ground.toFixed(3), invert_m: +n.invert.toFixed(3), head_m: +cp.state.head[i].toFixed(3), set_m: HELD ? +heldAt(n.ground).toFixed(3) : null } : null).filter(Boolean);
  info.backVol_all_m3 = rep.inlets.reduce((a, g) => a + (g.backVol || 0), 0); info.intake_all_m3 = rep.inlets.reduce((a, g) => a + (g.volume || 0), 0);
  { const rdg = H_IN == null ? null : lowTrace.map(([t, d]) => [t, d - H_IN]), thr = 10 / 25.4, on = rdg?.find(([, r]) => r > thr), pkT = lowMaxT, off = rdg && on ? rdg.filter(([t, r]) => t > pkT && r <= thr)[0] : null, last = rdg ? [...rdg].reverse().find(([, r]) => r > thr) : null;
    const appMax = lowK == null ? 0 : lowDepth(k => s.maxDepth[k]), coarseMax = lowK == null ? 0 : s.maxDepth[s.idx(lowK % nx, (lowK / nx) | 0)];
    info.exp211 = { trunk: trunkInfo, max_depth_at_low_app_in: +(appMax / IN_).toFixed(2), max_depth_coarse_cell_in: +(coarseMax / IN_).toFixed(2), datum_reading_app_in: H_IN == null ? null : +Math.max(0, appMax / IN_ - H_IN).toFixed(2), read_low: readLow && { z_m: +readLow.z.toFixed(3), dist_m: +readLow.d.toFixed(1), coarse_cell_ground_m: +c.z[lowK].toFixed(3) }, dip_low: dipLow && { z_m: +dipLow.z.toFixed(3), dist_m: +dipLow.d.toFixed(1) }, H_in: H_IN,
      max_depth_at_low_in: +(lowMax / IN_).toFixed(2), t_max_s: lowMaxT, datum_reading_in: H_IN == null ? null : +Math.max(0, lowMax / IN_ - H_IN).toFixed(2),
      floodnet_10mm: rdg ? { first_above_s: on?.[0] ?? null, peak_s: pkT, first_below_after_peak_s: off?.[0] ?? null, last_above_s: last?.[0] ?? null, onset_to_peak_min: on ? +((pkT - on[0]) / 60).toFixed(1) : null, drain_min: off ? +((off[0] - pkT) / 60).toFixed(1) : null, minutes_above: rdg.filter(([, r]) => r > thr).length } : null,
      outlet_streets: outStreet.filter(o => o.up >= 0).map(o => ({ outlet: net.nodes[o.i].name, street_node: net.nodes[o.up].name, street_m: +net.nodes[o.up].ground.toFixed(3), max_head_above_street_m: +o.max.toFixed(3), t_s: o.t, flood_m3: cp.report().nodes[o.up]?.floodVol ?? null })),
      outlet_street_floods: outStreet.filter(o => o.up >= 0 && o.max > 0).map(o => [net.nodes[o.up].name, +o.max.toFixed(3)]),
      grate_backflow_m3: rep_backflow(), step0, trace_low_columns: ['t_s', 'depth_at_low_1m_in (downscaled, every 60 s)', 'solver_cell_depth_in'], trace_low_every_s: 60, trace_low: lowTrace }; }
  if (final) { info.swmm_continuity = SWMM_CONT; const q = SWMM_CONT ?? {}; // volumes in 10^6 L; the stored water no booked inflow explains (A2: a set outfall stage fills its pipe unbooked)
    info.swmm_unbooked_stage_fill_m3 = q.finalStored == null ? null : +(((q.finalStored ?? 0) + (q.externalOutflow ?? 0) + (q.flooding ?? 0) - (q.externalInflow ?? 0) - (q.dryWeatherInflow ?? 0) - (q.initialStored ?? 0)) * 1000).toFixed(1); }
  fs.writeFileSync(out, JSON.stringify({ info, series, swmm_report: final ? rep : undefined }, null, 1)); };
let SWMM_CONT = null; cp.tNext = 2; function rep_backflow() { const r = cp.report(); return { grate_backVol_m3: r.inlets.reduce((a, g) => a + (g.backVol || 0), 0), coupler_backflow_m3: cp.totals.backflow, overflow_returned_m3: cp.totals.overflowReturned }; }
// TIDE=1: the run's observed water level (summary.tide.pts, the NOAA CO-OPS series it used, s from the storm start) is
// given to the coupler as its stage, as app/map.js does (run.coupler.stage = stageAt(storm, t), linear in time, no ramp).
// The coupler applies it to the outfalls it treats as on the water (toStream or tideGate). The solver's 96 open-water
// edge cells and the tidal starting water are NOT applied here.
const TP = (process.env.TIDE || process.env.STIDE) ? S.tide?.pts : null; if (TP == null && process.env.TIDE && !TP?.length) throw new Error('TIDE set but the run has no tide series');
// STAGE_FIX=<m>: a component check only: the stage held at that level throughout, in place of the series
const tideAt = process.env.STAGE_FIX != null ? () => Number(process.env.STAGE_FIX) : t => { if (t <= TP[0][0]) return TP[0][1]; if (t >= TP.at(-1)[0]) return TP.at(-1)[1]; let lo = 0, hi = TP.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (TP[m][0] <= t) lo = m; else hi = m; } return TP[lo][1] + (TP[hi][1] - TP[lo][1]) * (t - TP[lo][0]) / (TP[hi][0] - TP[lo][0]); };
if (stageCells?.length) s.setStage(tideAt(0));
const edgeLv = () => { if (!stageCells?.length) return []; let wet = 0, dmax = 0, zmin = Infinity; const L = tideAt(s.t); for (const k of stageCells) { const q = s.idx(k % nx, (k / nx) | 0); zmin = Math.min(zmin, c.z[k]); if (s.h[q] > 1e-3) { wet++; dmax = Math.max(dmax, Math.abs(c.z[k] + s.h[q] - L)); } } const below = stageCells.filter(k => c.z[k] < L), dv = below.map(k => Math.abs(c.z[k] + s.h[s.idx(k % nx, (k / nx) | 0)] - L)).sort((x, y) => x - y); return [wet, +dmax.toFixed(3), +zmin.toFixed(3), +s.vol.outflow.toFixed(3), below.length, dv.length ? +dv[dv.length >> 1].toFixed(3) : null, dv.length ? +dv.at(-1).toFixed(3) : null]; };
const tideTrace = []; let tideNext = 0; if (TP) { info.tide = { station: S.tide.station, peak_m: S.tide.peak, stage_outfalls: cp.streamOutfalls.map(i => net.nodes[i].name), surface_edge_cells_applied: !!stageCells?.length, stage_cells: stageCells?.length ?? 0, start_water_m3: startDepth ? startDepth.reduce((a, v) => a + v, 0) * A : null, trace_columns: ["t_s", "tide_m", ...cp.streamOutfalls.map(i => net.nodes[i].name + "_head_m"), ...(stageCells?.length ? ["edge_cells_wet", "edge_max_abs_level_minus_tide_m", "edge_lowest_ground_m", "solver_outflow_m3", "edge_cells_ground_below_stage", "their_median_abs_level_minus_stage_m", "their_max_abs_level_minus_stage_m"] : [])], trace_every_s: 360, trace: tideTrace }; console.log('tide: stage outfalls', info.tide.stage_outfalls.join(' ')); }
while (s.t < tEnd - 1e-6) {
  const b = Math.floor(s.t / B + 1e-9), r = process.env.NORAIN ? 0 : (I[b] ?? 0) / 3.6e6; s.rainRate = r; shim.rainRate = r;
  const dt = s.step(Math.max(1e-6, Math.min(2, (b + 1) * B - s.t, cp.tNext - s.t)));
  for (let m = 0; m < P; m++) { const q = rate[m], k = pts[m]; if (q > 0) { const h = s.h[k], take = Math.min(q * dt / A, h); if (take > 0) { const f_ = (h - take) / h; s.h[k] -= take; s.hu[k] *= f_; s.hv[k] *= f_; vol[m] += take * A; } } else if (q < 0) { s.h[k] += -q * dt / A; vol[m] -= -q * dt; } }
  if (s.h[sc] > peak[0]) peak = [s.h[sc], s.t]; s.maxDepth[sc] = Math.max(s.maxDepth[sc], s.h[sc]);
  if (wet == null && s.h[sc] > 0.05) { wet = s.t; info.first_wet_s = wet; } if (wet1 == null && s.h[sc] > 0.01) { wet1 = s.t; info.first_wet_1cm_s = wet1; }
  if (TP && s.t >= cp.tNext - 1e-6) { const L = tideAt(s.t); if (!HELD) cp.stage = L; if (stageCells?.length) s.setStage(L); }
  if (s.t >= cp.tNext - 1e-6) { tNow = s.t; if (TRUNK != null && !TP) cp.stage = 0; await cp.exchange(); // cp.stage only switches the stage path on; trunk outlets ignore its value
    for (const [i, w] of lastSet) { const hd = cp.state.head[i]; step0.checked++; const dlt = hd - w; if (dlt > 0.01) step0.head_above_stage_by_flow++; else if (Math.abs(dlt) > step0.max_abs_head_minus_stage_m) { step0.max_abs_head_minus_stage_m = Math.abs(dlt); step0.worst = [net.nodes[i].name, +s.t.toFixed(0), +w.toFixed(3), +hd.toFixed(3)]; } }
    for (const o of outStreet) if (o.up >= 0) { const v = cp.state.head[o.up] - net.nodes[o.up].ground; if (v > o.max) { o.max = v; o.t = s.t; } }
    if (s.t <= 10) step0.surcharged_first_10s.push([+s.t.toFixed(0), cp.state.surcharged]); if (s.t <= 600) step0.surcharged_max_first_600s = Math.max(step0.surcharged_max_first_600s, cp.state.surcharged); }
  if (lowK != null && s.t >= lowNext - 1e-6) { const d = lowDepth(k => s.h[k]); if (d > lowMax) { lowMax = d; lowMaxT = s.t; } lowTrace.push([Math.round(s.t), +(d / IN_).toFixed(3), +(s.h[s.idx(lowK % nx, (lowK / nx) | 0)] / IN_).toFixed(3)]); lowNext += 60; }
  if (TP && s.t >= tideNext - 1e-6) { tideTrace.push([Math.round(s.t), +tideAt(s.t).toFixed(3), ...cp.streamOutfalls.map(i => +cp.state.head[i].toFixed(3)), ...edgeLv()]); tideNext += Number(process.env.TRACE_DT || 360); }
  if (s.t >= next - 1e-6) { series.push([Math.round(s.t), s.h[sc], cp.state.head[net.nodes.findIndex(n => n.name === 'J103')] ?? null]); save(); console.log(`t ${(s.t / 3600).toFixed(1)} h  sensor ${(s.h[sc] / IN).toFixed(2)} in  max ${(s.maxDepth[sc] / IN).toFixed(2)} in  to pipes ${cp.totals.toNetwork.toFixed(0)} m3  surcharged ${cp.state.surcharged}  (${((Date.now() - t0) / 1000).toFixed(0)} s)`); next += 1800; }
}
{ const st = Date.parse(S.storm.startUTC), iso = x => x == null ? null : new Date(st + x * 1000).toISOString(); info.storm_start_utc = S.storm.startUTC; info.first_wet_utc = iso(info.first_wet_s); info.first_wet_1cm_utc = iso(info.first_wet_1cm_s); info.peak_sensor_utc = iso(peak[1]); }
const rpt = swmm.finish(); SWMM_CONT = (await import('../../../../src/swmm.js')).SWMM.continuity(rpt); fs.writeFileSync(out.replace(/\.json$/, '') + '.rpt', rpt); save(true);
console.log(JSON.stringify(info, null, 1));
