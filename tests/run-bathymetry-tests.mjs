// Channel bathymetry tests: the regional curves against Bieger et al. (2015), BED-3's learned model (JS = sklearn), the flattened water surface found among
// noisy ground, D8 accumulation, and the carved section (centre depth = bankfull depth less the bank height, parabolic
// across the width, volume ≈ ⅔·depth·width·length); surveyed bathymetry: a tiled, deflated float GeoTIFF read across
// tile edges, sampled onto a model grid, and merged under the flattened water only.
// Usage: node tests/run-bathymetry-tests.mjs
import { deflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import * as B from '../src/bathymetry.js';
import { parseTiff } from '../src/tiff.js';
import { blueTopoGrid, mergeSurvey } from '../src/topobathy.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) fails++; };

{
  const u = B.bankfull(100), p = B.bankfull(756, B.CURVES.AHI);
  check('nationwide curve: W = 2.70·A^0.352, D = 0.30·A^0.213', Math.abs(u.W - 2.70 * 100 ** 0.352) < 1e-12 && Math.abs(u.D - 0.30 * 100 ** 0.213) < 1e-12, `A 100 km²: W ${u.W.toFixed(1)} m, D ${u.D.toFixed(2)} m`);
  check('Appalachian Highlands (Patapsco, 756 km²)', p.W > 30 && p.W < 50 && p.D > 1.5 && p.D < 3, `W ${p.W.toFixed(1)} m, D ${p.D.toFixed(2)} m`);
}

// a valley 200 × 120 cells (1 m) draining east: a flattened river 24 m wide (rows 48–71) stepping down 1 mm per column,
// banks rising 1 m over 4 m then a floodplain with ±1.5 cm lidar noise
const nx = 200, ny = 120, z = new Float64Array(nx * ny), water0 = new Uint8Array(nx * ny);
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.03;
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
  const k = j * nx + i, off = j < 48 ? 48 - j : j > 71 ? j - 71 : 0, surf = 10 - 0.001 * i;
  if (!off) { z[k] = surf; water0[k] = 1; } else z[k] = surf + Math.min(1, off / 4) + (off > 4 ? 0.002 * (off - 4) + rnd() : rnd() * 0.3);
}
{
  const seeds = []; for (let i = 0; i < nx; i++) seeds.push(60 * nx + i); // the mapped centreline
  const m = B.flatWater(z, nx, ny, seeds);
  let hit = 0, extra = 0, miss = 0; for (let k = 0; k < m.length; k++) { if (m[k] && water0[k]) hit++; else if (m[k]) extra++; else if (water0[k]) miss++; }
  check('flattened surface found, noisy banks left out', miss < 0.002 * hit && extra < 0.01 * hit, `${hit} water cells, ${extra} extra, ${miss} missed`);
  const acc = B.accumulation(z, nx, ny); let mx = 0; for (const v of acc) mx = Math.max(mx, v);
  check('D8 accumulation gathers the valley', mx > 0.3 * nx * ny, `${mx} cells at the outlet of ${nx * ny}`);
  // 20 km² entering from upstream: W ≈ 7.7 m, D ≈ 0.57 m < the 1 m bank → the minimum depth; with 2000 km², D ≈ 1.5 m
  const big = B.carveChannels(z, nx, ny, 1, m, { areaAt: (k) => (k % nx === 0 ? 2000 : 0) }), c = big.comps[0];
  const centre = big.dz[60 * nx + 100], quarter = big.dz[54 * nx + 100], edge = big.dz[48 * nx + 100];
  check('centre depth = bankfull centre depth (1.5 × mean) − bank height', Math.abs(c.bank - 1) < 0.05 && Math.abs(c.dc - (1.5 * c.D - c.bank)) < 1e-9 && Math.abs(centre - c.dc) < 0.05 * c.dc, `A ${c.areaKm2.toFixed(0)} km², D ${c.D.toFixed(2)} m, bank ${c.bank.toFixed(2)} m, centre ${centre.toFixed(2)} m`);
  check('parabolic across the width, shallow at the edge', quarter > 0.6 * centre && quarter < 0.85 * centre && edge < 0.2 * centre, `quarter ${(quarter / centre).toFixed(2)}·centre, edge ${(edge / centre).toFixed(2)}·centre`);
  check('volume ≈ ⅔ · depth · width · length', Math.abs(big.volume / (2 / 3 * c.dc * 24 * nx) - 1) < 0.15, `${big.volume.toFixed(0)} m³`);
  const small = B.carveChannels(z, nx, ny, 1, m, { areaAt: (k) => (k % nx === 0 ? 20 : 0) }).comps[0];
  check('a small river well below its banks: the minimum depth', small.dc === 0.3 && 1.5 * small.D < small.bank, `centre depth ${(1.5 * small.D).toFixed(2)} m vs bank ${small.bank.toFixed(2)} m`);
  check('nothing carved outside the water', [...big.dz].every((v, k) => !v || m[k]));

  // ---- BED-3 (src/bed3.js, benchmarks/rating/bed3): the learned channel model
  const bed3 = await import('../src/bed3.js'), M3 = await B.loadBed3();
  const T = JSON.parse(readFileSync(new URL('./data/bed3-check.json', import.meta.url), 'utf8'));
  let e3 = 0; for (const k in T.pred) T.rows.forEach((r, i) => { e3 = Math.max(e3, Math.abs(bed3.evalTrees(M3.models[k], r.map(v => (v == null ? NaN : v))) - T.pred[k][i])); });
  check('BED-3: the JS trees reproduce sklearn (9 outputs × 509 rows, every division, a missing altitude)', e3 < 1e-6, `max difference ${e3.toExponential(1)}`);
  const areaAt = (k) => (k % nx === 0 ? 2000 : 0), noHook = B.carveChannels(z, nx, ny, 1, m, { areaAt, curve: B.CURVES.BED3 });
  check('BED-3 picked with no Q2 hook: the nationwide carve, bit for bit', noHook.dz.every((v, k) => v === big.dz[k]));
  const divs = { RMS: [39.7, -105.5], IPL: [38.5, -98], APL: [29.8, -95.4], AHI: [40.4, -80.0], PMS: [45.5, -122.7] };
  check('BED-3 division grid: Denver foothills, Kansas, Houston, Pittsburgh, Portland', Object.entries(divs).every(([d, [la, lo]]) => bed3.divisionAt(la, lo) === d) && bed3.divisionAt(10, -150) === 'NA',
    Object.entries(divs).map(([d, [la, lo]]) => `${d}:${bed3.divisionAt(la, lo)}`).join(' '));
  const p = B.bed3Bankfull(150, 40, 39, -90, 150), small3 = B.bed3Bankfull(20, 8, 39, -90, 150), big3 = B.bed3Bankfull(2000, 400, 39, -90, 150);
  check('BED-3 bankfull: ordered bands, the widened band outside p10-p90, bigger rivers wider and deeper',
    p.band.D[0] <= p.D && p.D <= p.band.D[1] && p.band.W[0] <= p.W && p.W <= p.band.W[1] && p.band.Dwide[0] <= p.band.D[0] && p.band.Dwide[1] >= p.band.D[1] && M3.bandK > 1
    && small3.W < p.W && p.W < big3.W && small3.D < p.D && p.D < big3.D && p.shape >= 1 && p.shape <= 3,
    `150 km², Q2 40: W ${p.W.toFixed(1)} m (${p.band.W.map(v => v.toFixed(1)).join('–')}), D ${p.D.toFixed(2)} m (${p.band.D.map(v => v.toFixed(2)).join('–')}; widened ×${M3.bandK} ${p.band.Dwide.map(v => v.toFixed(2)).join('–')}), shape ${p.shape.toFixed(2)}`);
  const hooked = B.carveChannels(z, nx, ny, 1, m, { areaAt, curve: B.CURVES.BED3, bankfullAt: (c) => B.bed3Bankfull(c.areaKm2, 300, 39, -90, 150) }).comps[0], want3 = B.bed3Bankfull(hooked.areaKm2, 300, 39, -90, 150);
  check('BED-3 through carveChannels\' bankfullAt: the carve takes its W and D', Math.abs(hooked.W - want3.W) < 1e-12 && Math.abs(hooked.D - want3.D) < 1e-12 && Math.abs(hooked.dc - Math.min(1.5 * want3.D, Math.max(0.3, 1.5 * want3.D - hooked.bank))) < 1e-12,
    `W ${hooked.W.toFixed(1)} m, D ${hooked.D.toFixed(2)} m, centre ${hooked.dc.toFixed(2)} m`);
  let threw = false; bed3.setBed3Model(null); try { B.bed3Bankfull(150, 40, 39, -90); } catch { threw = true; } bed3.setBed3Model(M3);
  check('BED-3 before the model is loaded: a clear error, not a silent curve', threw);
}

// ---- surveyed bathymetry
/** A little-endian tiled GeoTIFF of float32 samples (deflate), north-up at (x0, y0) with pixel size d, NAD83 / UTM zone + a vertical datum. */
function geoTiff(w, h, tw, th, spp, val, { x0, y0, d, zone = 18, vertical = 'navd88', nodata = 'nan' }) {
  const across = Math.ceil(w / tw), down = Math.ceil(h / th), blocks = [];
  for (let tj = 0; tj < down; tj++) for (let ti = 0; ti < across; ti++) {
    const f = new Float32Array(tw * th * spp);
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) for (let s = 0; s < spp; s++) { const c = ti * tw + x, r = tj * th + y; f[(y * tw + x) * spp + s] = c < w && r < h ? val(c, r, s) : NaN; }
    blocks.push(deflateSync(Buffer.from(f.buffer)));
  }
  const cite = `NAD83 / UTM zone ${zone}N + ${vertical}|`, ascii = cite + vertical + '|\0';
  const keys = [1, 1, 0, 5, 1024, 0, 1, 1, 1025, 0, 1, 1, 3072, 0, 1, 26900 + zone, 4096, 34737, vertical.length + 1, cite.length, 1026, 34737, cite.length, 0];
  const entries = [[256, 4, [w]], [257, 4, [h]], [258, 3, Array(spp).fill(32)], [259, 3, [8]], [277, 3, [spp]], [284, 3, [1]], [317, 3, [1]], [322, 3, [tw]], [323, 3, [th]],
    [324, 4, blocks.map(() => 0)], [325, 4, blocks.map(b => b.length)], [339, 3, Array(spp).fill(3)], [33550, 12, [d, d, 0]], [33922, 12, [0, 0, 0, x0, y0, 0]], [34735, 3, keys], [34737, 2, ascii], [42113, 2, nodata + '\0']];
  const size = { 2: 1, 3: 2, 4: 4, 12: 8 }, ifd = 8;
  let at = ifd + 2 + 12 * entries.length + 4;
  for (const e of entries) { const n = e[2].length, len = n * size[e[1]]; e.push(n, len > 4 ? at : null); if (len > 4) at += len + (len & 1); }
  let off = at; const offs = blocks.map(b => { const o = off; off += b.length; return o; });
  entries.find(e => e[0] === 324)[2] = offs;
  const buf = Buffer.alloc(off), dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  buf.write('II', 0, 'latin1'); dv.setUint16(2, 42, true); dv.setUint32(4, ifd, true); dv.setUint16(ifd, entries.length, true);
  const put = (p, type, vals) => { if (type === 2) { buf.write(vals, p, 'latin1'); return; } vals.forEach((v, i) => { const q = p + i * size[type]; if (type === 3) dv.setUint16(q, v, true); else if (type === 4) dv.setUint32(q, v, true); else dv.setFloat64(q, v, true); }); };
  entries.forEach((e, m) => { const p = ifd + 2 + 12 * m; dv.setUint16(p, e[0], true); dv.setUint16(p + 2, e[1], true); dv.setUint32(p + 4, e[3], true); if (e[4] == null) put(p + 8, e[1], e[2]); else { dv.setUint32(p + 8, e[4], true); put(e[4], e[1], e[2]); } });
  blocks.forEach((b, i) => b.copy(buf, offs[i]));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}
{
  // 70 × 50 pixels of 4 m in 32 × 32 tiles, 3 samples (elevation, uncertainty, contributor); no data in the north-west
  const bed = (c, r) => (c < 10 && r < 10 ? NaN : -2 - 0.05 * c - 0.01 * r);
  const tif = parseTiff(geoTiff(70, 50, 32, 32, 3, (c, r, s) => (s === 0 ? bed(c, r) : s === 1 ? 0.5 : 7), { x0: 480000, y0: 4425000, d: 4 }));
  check('GeoTIFF: size, georeferencing and vertical datum', tif.width === 70 && tif.height === 50 && tif.geo.x0 === 480000 && tif.geo.y0 === 4425000 && tif.geo.dx === 4 && tif.geo.epsg === 26918 && /navd88/.test(tif.geo.vertical), JSON.stringify(tif.geo));
  const v = await tif.read(25, 5, 20, 40, 0), u = await tif.read(25, 5, 20, 40, 1);
  let ok = true; for (let r = 0; r < 40; r++) for (let c = 0; c < 20; c++) if (Math.abs(v[r * 20 + c] - bed(25 + c, 5 + r)) > 1e-5) ok = false;
  check('GeoTIFF: a window across four tiles, the right sample', ok && u.every(x => x === 0.5));
  const nd = await tif.read(0, 0, 12, 12, 0);
  check('GeoTIFF: no data and outside the image read NaN', Number.isNaN(nd[0]) && !Number.isNaN(nd[11 * 12 + 11]) && (await tif.read(65, 45, 10, 10, 0)).filter(Number.isNaN).length === 75);

  // a model grid at 1 m inside the tile, same zone: bilinear between pixel centres
  const grid = { zone: 18, x0: 480100, y1: 4424900, dx: 1, nx: 60, ny: 40 }, buf = geoTiff(70, 50, 32, 32, 3, (c, r, s) => (s === 0 ? bed(c, r) : 0), { x0: 480000, y0: 4425000, d: 4 });
  const sv = await blueTopoGrid(grid, async () => ({ tiles: [{ tile: 'T1', url: 'u', resolution: '4m', utm: '18', delivered: '2026-09-03' }] }), async () => ({ ok: true, arrayBuffer: async () => buf }));
  // cell (i, j) centre: x = 480100.5 + i, y = 4424899.5 − j → pixel coordinates (x − 480000)/4 − 0.5, (4425000 − y)/4 − 0.5
  const want = (i, j) => -2 - 0.05 * ((100.5 + i) / 4 - 0.5) - 0.01 * ((100.5 + j) / 4 - 0.5);
  let err = 0; for (let j = 0; j < 40; j++) for (let i = 0; i < 60; i++) err = Math.max(err, Math.abs(sv.z[j * 60 + i] - want(i, j)));
  check('survey on the model grid: bilinear, every cell', sv.cells === 2400 && err < 1e-5 && sv.tiles[0].tile === 'T1', `max error ${err.toExponential(1)} m`);
  const mllw = geoTiff(70, 50, 32, 32, 1, () => -3, { x0: 480000, y0: 4425000, d: 4, vertical: 'MLLW' });
  const sk = await blueTopoGrid(grid, async () => ({ tiles: [{ tile: 'T2', url: 'u', utm: '18' }] }), async () => ({ ok: true, arrayBuffer: async () => mllw }));
  check('survey: a tile not on NAVD88 is left out, with the reason', sk.cells === 0 && /MLLW/.test(sk.skipped[0]?.why), sk.skipped[0]?.why);

  // merge: surveyed water takes the survey; a survey above the lidar (a bank in a coarse pixel) carves nothing; the rest keeps the estimate
  const zl = Float64Array.from([0.5, 0.5, 0.5, 3, 0.5]), wat = Uint8Array.from([1, 1, 1, 0, 1]), sur = Float32Array.from([-6, 1.2, NaN, -6, -2]), est = Float32Array.from([1, 1, 1, 0, 1.5]);
  const mg = mergeSurvey(zl, wat, sur, est, 1);
  check('merge: surveyed bed under the water, none above the lidar, the estimate where unsurveyed, land untouched', [...mg.dz].join(',') === '6.5,0,1,0,2.5' && mg.surveyed === 3 && mg.volume.surveyed === 9 && mg.volume.estimated === 1, [...mg.dz].join(','));
}

// cycle 2 G1/G2 (benchmarks/cycles/c2/FASTLOOP.md)
{
  await B.loadBed3();
  const bf = B.bed3Bankfull(150, 40, 40.4, -80, 250), f10 = B.bed3Flight(150, 40, 40.4, -80, 250, 0.1), f30 = B.bed3Flight(150, 40, 40.4, -80, 250, 0.3);
  check('G1: the flight-day channel (0.1 Q2) is shallower and narrower than bankfull, and grows with the flow', f10.D < bf.D && f10.W <= bf.W && f30.D >= f10.D, `bf ${bf.W.toFixed(1)}x${bf.D.toFixed(2)} f10 ${f10.W.toFixed(1)}x${f10.D.toFixed(2)} f30 ${f30.D.toFixed(2)}`);
  // a straight creek along x (flat 0.4 m-wide-noise-free water 12 m wide at z = 10, banks rising 1:4), carved at W 10, D 0.5
  const nx = 120, ny = 60, z = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const e = Math.abs(j - 30) - 6; z[j * nx + i] = 10 + (e > 0 ? e / 4 : 0); }
  const line = { pts: [[5, 30], [115, 30]], Wp: [10, 10], Dp: [0.5, 0.5] };
  const area = (r) => { let t = 0; for (let j = 0; j < ny; j++) t += r.dz[j * nx + 60]; return t; };
  const a = B.sectionCarve(z, nx, ny, 1, [line]), A0 = area(a);
  check('G1: on flat water the section carve takes about W·D (5 m²) below it', Math.abs(A0 - 5) < 0.5, `section area ${A0.toFixed(2)} m²`);
  const b = B.sectionCarve(z, nx, ny, 1, [{ ...line, Xp: [0.4, 0.4] }]), A1 = area(b);
  check('G2: a station extra depth X adds about (2/3)·W·X to the section', Math.abs(A1 - A0 - 2 / 3 * 10 * 0.4) < 0.4, `${(A1 - A0).toFixed(2)} m² (want 2.67)`);
  const c = B.sectionCarve(z, nx, ny, 1, [line]);
  check('G1/G2 off: no extra depth leaves the carve bit-identical', c.dz.every((v, k) => v === a.dz[k]));
  const fp = B.sectionCarve(z, nx, ny, 1, [{ ...line, Dp: [1e-6, 1e-6] }], { minW: 2 }), wcol = Array.from({ length: ny }, (_, j) => fp.mask[j * nx + 60] ? 1 : 0).reduce((x, y) => x + y, 0);
  check('G3: a near-zero-depth section gives the bankfull footprint (about W cells across) and carves nothing', wcol >= 9 && wcol <= 13 && fp.dz.every(v => v < 0.01), `footprint ${wcol} cells across (W 10)`);
  const so = B.sectionCarve(z, nx, ny, 1, [{ ...line, Dp: [1e-6, 1e-6], Xp: [0.4, 0.4] }], { minW: 2 }), As = area(so);
  check('G2 without G1 (P3): a near-zero section plus scour X carves about (2/3)·W·X and no more', Math.abs(As - 2 / 3 * 10 * 0.4) < 0.5, `${As.toFixed(2)} m² (want 2.67)`);
  { // G5: the same section, flat water (bed unseen) is carved; a lidar V-bed (bed seen) is not
    const zv = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const e = Math.abs(j - 30); zv[j * nx + i] = 9 + (e <= 6 ? e * 0.15 : 0.9 + (e - 6) / 4); }
    const f = area(B.sectionCarve(z, nx, ny, 1, [line], { flatTol: 0.05 })), v = (() => { let t = 0; const r = B.sectionCarve(zv, nx, ny, 1, [line], { flatTol: 0.05 }); for (let j = 0; j < ny; j++) t += r.dz[j * nx + 60]; return t; })();
    check('G5: flatTol carves the hydro-flattened section as before and leaves a lidar V-bed alone', Math.abs(f - A0) < 1e-6 && v < 0.01, `flat ${f.toFixed(2)} (want ${A0.toFixed(2)}), V-bed ${v.toFixed(3)}`);
  }
  const sb = B.stemCrossings([[0, 30], [100, 30]], [[[40, 20], [40, 40]], [[70, 0], [80, 10]]], 2);
  check('G2: deck crossings along the stem, in metres', sb.length === 1 && Math.abs(sb[0] - 80) < 1e-9, JSON.stringify(sb));
  const sbt = [B.stemCrossings([[0, 30], [100, 30]], [[[50, 10], [50, 25]]], 2), B.stemCrossings([[0, 30], [100, 30]], [[[50, 10], [50, 25]]], 2, 20)];
  check('G2 deck tolerance: a deck ending 5 cells (10 m) short of the stem crosses only with tol 20 m', sbt[0].length === 0 && sbt[1].length === 1 && Math.abs(sbt[1][0] - 100) < 1e-9, JSON.stringify(sbt));
  const sd = (x) => B.scourDepth(x, [100], 20, 2, 0.5);
  check('G2: scour full under the deck, decaying downstream to 4 W, none upstream beyond W/2', sd(100) === 1 && sd(105) === 1 && sd(150) < 1 && sd(150) > 0.3 && sd(181) === 0 && sd(85) === 0, [sd(100), sd(150), sd(181), sd(85)].map(v => v.toFixed(3)).join(','));
  const sv = (x) => B.surveyDepth(x, 500, 1.2, 200);
  check('G6: surveyed-bed depth full within ±reach of the gauge, linear to 0 at 2 × reach, off for X 0', sv(500) === 1.2 && sv(300) === 1.2 && Math.abs(sv(800) - 0.6) < 1e-12 && sv(900) === 0 && sv(50) === 0 && B.surveyDepth(500, 500, 0, 200) === 0, [sv(500), sv(800), sv(900)].join(','));
  { // G36M: a 0.8 m sill across a sloping channel is cut to the running minimum; a falling bed is left alone
    const nx = 60, ny = 11, z = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = 10 - 0.01 * i + (Math.abs(j - 5) > 1 ? 2 : 0) + (i >= 30 && i <= 32 ? 0.8 : 0);
    const z0 = Float32Array.from(z), r = B.monoStem(z, nx, ny, 1, [[0, 5], [59, 5]], [0, 59], [8, 8], 0, 59);
    const sill = z[5 * nx + 31], up = z[5 * nx + 20];
    check('G36M: sill on the stem cut to the running minimum, rest of the bed untouched', sill <= z0[5 * nx + 29] + 1e-6 && up === z0[5 * nx + 20] && r.cells > 0 && z[0] === z0[0], `sill ${sill.toFixed(2)} cells ${r.cells}`);
    const z2 = Float32Array.from(z0); B.monoStem(z2, nx, ny, 1, [[0, 5], [59, 5]], [0, 59], [8, 8], 0, 20);
    check('G36M: outside [lo, hi] nothing changes', z2.every((v, k) => v === z0[k]));
  }
}

console.log(fails ? `\n${fails} FAILED` : '\nall bathymetry tests passed');
process.exit(fails ? 1 : 0);
