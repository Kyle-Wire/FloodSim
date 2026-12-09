// Cycle 2: the creek right at each DEV gauge (G3 runs). For each site: the model's cross-section through the gauge
// (rt1.sections.gauge) against the USGS field measurements at high flow (width, area, velocity), the datum, the bed
// deficit (lowest ground vs lowest measured stage), the outlet distance and the water-surface vs ground slope below the
// gauge. CPU only. Reads the built "C2 <site> G3" projects, their scored G3 run, the cached 3DEP tiles in .cache, the
// cached USGS channel measurements in benchmarks/rating/.cache/bed3 and sites.rdb (USGS site service, beside this file).
//   node benchmarks/cycles/c2/gauge-reach/reach.mjs      → reach.json, README.md (reach.png by reach-chart.py)
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { toUTM } from '../../../../src/geo.js';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..', '..', '..', '..');
const projectsDir = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects');
const VARIANT = process.env.C2_VARIANT || 'G3';
const SITES = [['05063398', 'MN'], ['03202750', 'WV'], ['010965852', 'NH'], ['03431060', 'TN'], ['04276842', 'NY'],
  ['09143000', 'CO'], ['06402430', 'SD'], ['0242354750', 'AL'], ['01452000', 'PA'], ['10265150', 'CA']];
const HIGH = new Set(['05063398', '03202750', '010965852', '03431060', '04276842']);
const FT = 0.3048;
const fast = JSON.parse(fs.readFileSync(path.join(here, '..', 'fast', 'results', '20261209_035239', 'fast.json'), 'utf8'));
const rd = (x, n = 2) => (Number.isFinite(x) ? +x.toFixed(n) : null);
const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN;
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };

// USGS site metadata (datum)
const rdb = fs.readFileSync(path.join(here, 'sites.rdb'), 'utf8').split(/\r?\n/).filter(l => l && !l.startsWith('#'));
const hdr = rdb[0].split('\t'), meta = Object.fromEntries(rdb.slice(2).map(l => { const v = l.split('\t'); const o = Object.fromEntries(hdr.map((h, i) => [h, v[i]?.trim()])); return [o.site_no, o]; }));

// cached USGS channel measurements, by site
const cmDir = path.join(root, 'benchmarks', 'rating', '.cache', 'bed3', 'api'), chan = {};
for (const f of fs.readdirSync(cmDir)) {
  const s = fs.readFileSync(path.join(cmDir, f), 'utf8'); if (!s.includes('channel_width')) continue;
  let j; try { j = JSON.parse(s); } catch { continue; }
  for (const x of j.features || []) { const p = x.properties || {}; const id = (p.monitoring_location_id || '').replace('USGS-', ''); if (p.channel_width === undefined) continue; (chan[id] ??= new Map()).set(p.id ?? x.id, p); }
}

// cached 3DEP tiles: { zone, x0, y1, dx, nx, ny, file }
const tiles = [];
for (const f of fs.readdirSync(path.join(root, '.cache')).filter(f => f.endsWith('.json'))) {
  let m; try { m = JSON.parse(fs.readFileSync(path.join(root, '.cache', f), 'utf8')); } catch { continue; }
  const u = m.url || ''; if (!/3DEPElevation.*exportImage/.test(u)) continue;
  const q = new URL(u).searchParams, [x0, y0, x1, y1] = q.get('bbox').split(',').map(Number), [nx, ny] = q.get('size').split(',').map(Number), sr = +q.get('bboxSR');
  if (!(sr > 32600 && sr < 32661)) continue;
  tiles.push({ zone: sr - 32600, x0, y0, x1, y1, nx, ny, dx: (x1 - x0) / nx, file: path.join(root, '.cache', f.slice(0, -5)) });
}
tiles.sort((a, b) => a.dx - b.dx);
const tileData = new Map();
function lidar(zone, x, y) {
  for (const t of tiles) {
    if (t.zone !== zone || x < t.x0 || x >= t.x1 || y <= t.y0 || y > t.y1) continue;
    let d = tileData.get(t.file); if (!d) { const b = fs.readFileSync(t.file); if (b.length < t.nx * t.ny * 4) continue; d = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + t.nx * t.ny * 4)); /* bsq: band, then a 1-bit validity mask */ tileData.set(t.file, d); }
    const v = d[Math.floor((t.y1 - y) / t.dx) * t.nx + Math.floor((x - t.x0) / t.dx)];
    if (Number.isFinite(v) && v > -1000) return v;
  }
  return null;
}

function readGrid(dir, name) {
  const h = Object.fromEntries(fs.readFileSync(path.join(dir, name + '.hdr'), 'utf8').trim().split(/\r?\n/).map(l => l.trim().split(/\s+/)));
  const b = fs.readFileSync(path.join(dir, name + '.f32'));
  return { nx: +h.ncols, ny: +h.nrows, x0: +h.xllcorner, y0: +h.yllcorner, dx: +h.cellsize, z: new Float32Array(b.buffer, b.byteOffset, b.length / 4) };
}
const cell = (g, x, y) => { const i = Math.floor((x - g.x0) / g.dx), j = g.ny - 1 - Math.floor((y - g.y0) / g.dx); if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) return null; const v = g.z[j * g.nx + i]; return Number.isFinite(v) && v > -1000 ? v : null; };

function spearman(a, b) {
  const ok = a.map((v, i) => [v, b[i]]).filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)); if (ok.length < 4) return { rho: null, n: ok.length };
  const rank = v => { const s = v.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]), r = new Array(v.length); for (let i = 0; i < s.length;) { let j = i; while (j + 1 < s.length && s[j + 1][0] === s[i][0]) j++; for (let k = i; k <= j; k++) r[s[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
  const ra = rank(ok.map(p => p[0])), rb = rank(ok.map(p => p[1])), ma = mean(ra), mb = mean(rb);
  const cov = ra.reduce((s, v, i) => s + (v - ma) * (rb[i] - mb), 0), sa = Math.sqrt(ra.reduce((s, v) => s + (v - ma) ** 2, 0)), sb = Math.sqrt(rb.reduce((s, v) => s + (v - mb) ** 2, 0));
  return { rho: rd(cov / (sa * sb), 2), n: ok.length };
}

const out = [];
const ONLY = (process.env.C2_PROBE || '').split(/\s+/).filter(Boolean);
for (const [site, st] of SITES.filter(([id]) => !ONLY.length || ONLY.includes(id))) {
  const dir = path.join(projectsDir, `C2 ${site} ${VARIANT}`), rt1 = JSON.parse(fs.readFileSync(path.join(dir, 'rt1.json'), 'utf8'));
  const sd = JSON.parse(JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8')).inputs.steadyTest), zone = rt1.zone;
  const run = fs.readdirSync(path.join(dir, 'runs')).filter(r => /^2/.test(r) && fs.existsSync(path.join(dir, 'runs', r, 'rt2-score.json'))).sort().at(-1);
  const rdir = path.join(dir, 'runs', run), sc = JSON.parse(fs.readFileSync(path.join(rdir, 'rt2-score.json'), 'utf8'));
  const wse = readGrid(path.join(rdir, 'grids'), 'max_wse'), dep = readGrid(path.join(rdir, 'grids'), 'max_depth'), spd = readGrid(path.join(rdir, 'grids'), 'max_speed');

  // the section through the gauge, sampled every 0.5 m
  const [A, B] = rt1.sections.gauge.map(([lo, la]) => toUTM(lo, la, zone)), L = Math.hypot(B[0] - A[0], B[1] - A[1]), step = 0.5, sec = [];
  for (let s = 0; s <= L; s += step) {
    const x = A[0] + (B[0] - A[0]) * s / L, y = A[1] + (B[1] - A[1]) * s / L, w = cell(wse, x, y), d = cell(dep, x, y), wet = w != null && d != null && d > 0.01;
    const lz = lidar(zone, x, y);
    sec.push({ s, wet, wse: wet ? w : null, ground: wet ? w - d : lz, lidar: lz, v: wet ? cell(spd, x, y) : null });
  }
  // model section at the top step (max grids: the steps go down from the fill, so the max is the top step)
  const qTop = sd.steps[0][0], wetS = sec.filter(p => p.wet), Wm = wetS.length * step, Am = wetS.reduce((t, p) => t + (p.wse - p.ground) * step, 0);
  const zTopModel = sc.levels[0].z, Vm = qTop / Am, VmaxSec = Math.max(...wetS.map(p => p.v ?? 0));

  // scored high-flow measurements joined to their channel measurement (by time → visit)
  const vis = new Map((rt1.measurements || []).map(m => [m.time, m.visit])), cm = [...(chan[site]?.values() ?? [])];
  const highs = (sc.measurements || []).filter(m => m.band === 'high').map(m => {
    const v = vis.get(m.time), c = cm.filter(p => p.field_visit_id === v && +p.channel_area > 0).sort((a, b) => (+b.channel_flow) - (+a.channel_flow))[0];
    if (!c) return { ...m, W: null, A: null, V: null };
    const fu = c.channel_flow_unit === 'ft^3/s' || /ft/.test(c.channel_flow_unit ?? 'ft') ? FT ** 3 : 1;
    return { ...m, W: +c.channel_width * FT, A: +c.channel_area * FT * FT, V: +c.channel_velocity * FT, Qc: +c.channel_flow * fu, chName: c.channel_name };
  });
  const hm = highs.filter(m => m.A > 0);
  // area of the model's section (its ground: the carved bed where wet, lidar where dry) below each measured level
  const areaBelow = z => sec.reduce((t, p) => t + (p.ground != null && z > p.ground ? (z - p.ground) * step : 0), 0);
  const widthBelow = z => sec.filter(p => p.ground != null && z > p.ground).length * step;
  const rows = hm.map(m => ({ time: m.time, q: rd(m.q, 2), obs: rd(m.obs, 3), model: rd(m.model, 3), Wmeas: rd(m.W, 1), Ameas: rd(m.A, 1), Vmeas: rd(m.V, 2),
    AmodelAtObs: rd(areaBelow(m.obs), 1), WmodelAtObs: rd(widthBelow(m.obs), 1), AmodelAtModel: rd(areaBelow(m.model), 1), WmodelAtModel: rd(widthBelow(m.model), 1) }));
  const ratio = (k1, k2) => rd(median(rows.filter(r => r[k1] > 0 && r[k2] > 0).map(r => r[k1] / r[k2])), 2);
  const AratioObs = ratio('AmodelAtObs', 'Ameas'), AratioModel = ratio('AmodelAtModel', 'Ameas'), WratioModel = ratio('WmodelAtModel', 'Wmeas');
  const VratioModel = rd(median(rows.filter(r => r.AmodelAtModel > 0 && r.Vmeas > 0).map(r => (r.q / r.AmodelAtModel) / r.Vmeas)), 2);

  // bed: lowest ground in the section (model: carved; lidar: raw) vs lowest measured stage
  const lowStage = rt1.ghRange[0], gm = sec.filter(p => p.ground != null).map(p => p.ground), gl = sec.filter(p => p.lidar != null).map(p => p.lidar);
  const minModel = Math.min(...gm), minLidar = gl.length ? Math.min(...gl) : NaN;
  // hydro-flattening: the longest run of lidar samples within 3 mm of each other inside the measured top width
  let run0 = 0, best = 0; for (let i = 1; i < sec.length; i++) { const a = sec[i].lidar, b = sec[i - 1].lidar; if (a != null && b != null && Math.abs(a - b) <= 0.003) { run0 += step; best = Math.max(best, run0); } else run0 = 0; }
  const lidarFlatRunM = rd(best, 1), flatLevel = (() => { const lv = sec.filter((p, i) => i && p.lidar != null && sec[i - 1].lidar != null && Math.abs(p.lidar - sec[i - 1].lidar) <= 0.003).map(p => p.lidar); return lv.length ? rd(median(lv), 2) : null; })();

  // slope below the gauge: model water surface and lowest ground along the stem, gauge → +200 m
  const stem = sd.bedStem.map(([lo, la]) => toUTM(lo, la, zone)), cum = [0]; for (let i = 1; i < stem.length; i++) cum.push(cum[i - 1] + Math.hypot(stem[i][0] - stem[i - 1][0], stem[i][1] - stem[i - 1][1]));
  const proj = ([x, y]) => { let b = { ch: 0, d: Infinity }; for (let i = 0; i + 1 < stem.length; i++) { const [ax, ay] = stem[i], [bx, by] = stem[i + 1], vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy, u = l2 ? Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / l2)) : 0, d = Math.hypot(x - ax - u * vx, y - ay - u * vy); if (d < b.d) b = { ch: cum[i] + u * (cum[i + 1] - cum[i]), d }; } return b; };
  const at = ch => { ch = Math.max(0, Math.min(cum.at(-1), ch)); let i = 0; while (i + 2 < cum.length && cum[i + 1] < ch) i++; const u = (ch - cum[i]) / ((cum[i + 1] - cum[i]) || 1); return [stem[i][0] + u * (stem[i + 1][0] - stem[i][0]), stem[i][1] + u * (stem[i + 1][1] - stem[i][1])]; };
  const gch = proj(rt1.gaugeXY).ch, R = Math.max(5, rt1.bankfull.W / 2);
  const near = (g, [x, y], f) => { const vs = []; for (let a = -R; a <= R; a += 1) for (let b = -R; b <= R; b += 1) if (a * a + b * b <= R * R) { const v = f(x + a, y + b); if (v != null) vs.push(v); } return vs; };
  const pts = []; for (let d = 0; d <= 200; d += 10) { const p = at(gch + d), w = near(wse, p, (x, y) => { const d0 = cell(dep, x, y); return d0 > 0.01 ? cell(wse, x, y) : null; }), g = near(null, p, (x, y) => lidar(zone, x, y)); pts.push({ d, w: w.length ? median(w) : null, g: g.length ? Math.min(...g) : null }); }
  const fit = k => { const q = pts.filter(p => p[k] != null); if (q.length < 5) return null; const mx = mean(q.map(p => p.d)), my = mean(q.map(p => p[k])); return -q.reduce((s, p) => s + (p.d - mx) * (p[k] - my), 0) / q.reduce((s, p) => s + (p.d - mx) ** 2, 0); };
  const sW = fit('w'), sG = fit('g');

  const md = meta[site] || {}, e = fast.sites.find(s => s.id === site);
  out.push({
    site, state: st, high: HIGH.has(site), run, errorG3: e?.G3 ?? null, scorerHighBias: sc.rows?.high?.biasM ?? null,
    nHigh: highs.length, nHighWithChannel: hm.length, measuredHigh: rows,
    section: { lengthM: rd(L, 0), qTop: rd(qTop, 2), zTopModel: rd(zTopModel, 3), wetWidthTop: rd(Wm, 1), areaTop: rd(Am, 1), meanVTop: rd(Vm, 2), maxSpeedInSection: rd(VmaxSec, 2) },
    ratios: { AmodelBelowMeasuredLevel_over_Ameas: AratioObs, AmodelBelowModelLevel_over_Ameas: AratioModel, WmodelAtModelLevel_over_Wmeas: WratioModel, VmodelAtModelLevel_over_Vmeas: VratioModel },
    datum: { alt_ft: +md.alt_va, alt_datum_cd: md.alt_datum_cd, alt_meth_cd: md.alt_meth_cd, alt_acy_ft: +md.alt_acy_va, scorerDatumM: rd(rt1.datum, 3), note: 'scorer: gage height + alt_va × 0.3048, no datum conversion (all ten are NAVD88)' },
    bed: { lowestMeasuredStage: rd(lowStage, 2), minGroundModelSection: rd(minModel, 2), minLidarSection: rd(minLidar, 2), lidarNearGauge60m: rd(rt1.lidarNearGauge, 2),
      deficitModel: rd(minModel - lowStage, 2), deficitLidar: rd(minLidar - lowStage, 2), lidarFlatRunM, lidarFlatLevel: flatLevel },
    downstream: { gaugeToOutletM: rd(cum.at(-1) - gch, 0), outlet: 'free outfall (normal depth on the edge ground slope, 0.05-5 %)', wseSlope200: rd(sW, 5), groundSlope200: rd(sG, 5), slopeRatio: sW != null && sG > 0 ? rd(sW / sG, 2) : null, rt1Slope: rt1.slope },
  });
}

const cols = { 'A_model/A_meas (at measured level)': s => s.ratios.AmodelBelowMeasuredLevel_over_Ameas, 'A_model/A_meas (at model level)': s => s.ratios.AmodelBelowModelLevel_over_Ameas, 'W_model/W_meas': s => s.ratios.WmodelAtModelLevel_over_Wmeas,
  'V_model/V_meas': s => s.ratios.VmodelAtModelLevel_over_Vmeas, 'bed deficit, model ground (m)': s => s.bed.deficitModel, 'bed deficit, lidar (m)': s => s.bed.deficitLidar, 'gauge→outlet (m)': s => s.downstream.gaugeToOutletM, 'WSE/ground slope ratio': s => s.downstream.slopeRatio };
const err = out.map(s => s.errorG3), spear = Object.fromEntries(Object.entries(cols).map(([k, f]) => [k, spearman(err, out.map(f))]));
fs.writeFileSync(path.join(here, VARIANT === 'G3' ? 'reach.json' : `reach-${VARIANT}.json`), JSON.stringify({ made: new Date().toISOString(), variant: VARIANT, spearman: spear, sites: out }, null, 1));
const f = (v, n = 2) => v == null ? '—' : (+v).toFixed(n), sg = v => v == null ? '—' : (v > 0 ? '+' : '') + (+v).toFixed(2);
const table = [`| Site | G3 error (m) | A_model/A_meas at measured level | A_model/A_meas at model level | W_model/W_meas | V_model/V_meas | datum | bed deficit model / lidar (m) | gauge → outlet (m) | WSE/ground slope 200 m |`, '|---|---|---|---|---|---|---|---|---|---|',
  ...out.map(s => `| ${s.state} ${s.site}${s.high ? ' **(high)**' : ''} | ${sg(s.errorG3)} | ${f(s.ratios.AmodelBelowMeasuredLevel_over_Ameas)} | ${f(s.ratios.AmodelBelowModelLevel_over_Ameas)} | ${f(s.ratios.WmodelAtModelLevel_over_Wmeas)} | ${f(s.ratios.VmodelAtModelLevel_over_Vmeas)} | ${s.datum.alt_datum_cd} | ${sg(s.bed.deficitModel)} / ${sg(s.bed.deficitLidar)} | ${s.downstream.gaugeToOutletM} | ${f(s.downstream.slopeRatio)} |`)].join('\n');
const sp = ['| Column | Spearman ρ with G3 error (n) |', '|---|---|', ...Object.entries(spear).map(([k, v]) => `| ${k} | ${v.rho ?? '—'} (${v.n}) |`)].join('\n');
if (VARIANT === 'G3') fs.writeFileSync(path.join(here, 'README.md'), `# Cycle 2: the creek at each DEV gauge (G3 runs)

Made ${new Date().toISOString().slice(0, 16)}Z by \`reach.mjs\` (CPU). Section = rt1.sections.gauge through the gauge, sampled every 0.5 m; model ground =
the run's carved bed where wet (max_wse − max_depth), raw 3DEP lidar where dry. Measured W, A, V = the USGS field measurement (channel
measurements) of each scored high-flow point, median ratio over those points. "At measured level": the model section's area below the measured
water level (is the model channel big enough to carry the flow at the right level?). "At model level": area below the model's own level.
V_model = Q / A at the model level. Bed deficit = lowest ground in the section − lowest measured stage (negative: the measured water has been
below the model's ground). Slope ratio = model water-surface slope / lowest-ground slope over 200 m below the gauge.

${table}

${sp}

High readers = MN, WV, NH, TN, NY (G3 error +0.48 to +1.12 m). Spearman over 10 sites is a pointer, not a test.
`);
console.log(table + '\n\n' + sp);
for (const s of out) console.log(s.state, 'nHigh', s.nHigh, 'withChannel', s.nHighWithChannel, JSON.stringify(s.section), JSON.stringify(s.bed));
