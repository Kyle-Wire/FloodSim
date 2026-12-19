// Phase 1 unit tests: geodesy, terrain assembly, roof routing, downscaling, export encoders.
//   node tests/run-phase1-tests.mjs          (add --live to also hit the real 3DEP / OSM / SSURGO services)
import proj4 from 'proj4';
import { inflateSync } from 'node:zlib';
import { toUTM, fromUTM, GridRef, gridFromLonLatBox, insideRing, polygonCells, geometryCells } from '../src/geo.js';
import { fillRings, strokeLine, coarsen, roofRouting, buildFine } from '../src/terrain.js';
import { downscaleDepth } from '../src/downscale.js';
import { zip, crc32, png16, exr, buildingsGLB } from '../src/export.js';
import { parseWKTRings, fetchDEM, fetchOSM, fetchSoils, fillNoData } from '../src/ingest.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) fails++; };

// ---- geodesy vs proj4
{
  let maxErr = 0, maxRt = 0;
  for (const [lon, lat] of [[-75.1635, 39.9526], [-122.42, 37.77], [-80.19, 25.76], [-71.1, 42.36], [-95.37, 29.76], [-77.9, 34.2]]) {
    const z = Math.floor((lon + 180) / 6) + 1;
    const [x, y] = toUTM(lon, lat, z), [px, py] = proj4('EPSG:4326', `+proj=utm +zone=${z} +datum=WGS84 +units=m +no_defs`, [lon, lat]);
    maxErr = Math.max(maxErr, Math.hypot(x - px, y - py));
    const [lo2, la2] = fromUTM(x, y, z); maxRt = Math.max(maxRt, Math.hypot((lo2 - lon) * 85000, (la2 - lat) * 111000));
  }
  check('UTM forward matches proj4', maxErr < 0.005, `max ${(maxErr * 1000).toFixed(2)} mm`);
  check('UTM round trip', maxRt < 0.005, `max ${(maxRt * 1000).toFixed(2)} mm`);
  const g = gridFromLonLatBox(-75.2475, 39.9055, -75.2355, 39.9145, 1);
  check('grid extent divisible by 8 m', g.nx % 8 === 0 && g.ny % 8 === 0, `${g.nx} × ${g.ny} m, zone ${g.zone}`);
}

// ---- rasterization
{
  const nx = 20, ny = 20, m = new Uint8Array(nx * ny);
  fillRings([[[2, 2], [12, 2], [12, 12], [2, 12]], [[5, 5], [9, 5], [9, 9], [5, 9]]], nx, ny, (k) => { m[k] = 1; });
  const n = m.reduce((a, b) => a + b, 0);
  check('even-odd fill with hole', n === 100 - 16, `${n} cells (expect 84)`);
  const r = new Uint8Array(nx * ny); strokeLine([[0, 10], [20, 10]], 4, nx, ny, (k) => { r[k] = 1; });
  check('road stroke width', r.reduce((a, b) => a + b, 0) === 20 * 4);
}

// ---- roof routing conserves rain
{
  const nx = 30, ny = 30, mask = new Uint8Array(nx * ny).fill(1);
  for (let j = 10; j < 16; j++) for (let i = 8; i < 20; i++) mask[j * nx + i] = 0;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) mask[j * nx + i] = 0; // corner building
  const { rainField, roofLost } = roofRouting(mask, nx, ny, 1);
  let open = 0, total = 0; for (let k = 0; k < nx * ny; k++) if (mask[k]) { open++; total += rainField[k]; }
  check('roof routing conserves rainfall', Math.abs(total - nx * ny) < 1e-9 && roofLost === 0, `Σfactor ${total.toFixed(6)} vs ${nx * ny} cells`);
  const half = roofRouting(mask, nx, ny, 0.5).rainField.reduce((a, b, k) => a + (mask[k] ? b : 0), 0);
  check('connected fraction 0.5', Math.abs(half - (open + 0.5 * (nx * ny - open))) < 1e-9);
}

// ---- coarsen + downscale: still water must project exactly onto the fine DEM
{
  const fine = { nx: 64, ny: 64 }, N = 64 * 64, F = 4;
  const z = new Float32Array(N), bld = new Uint8Array(N), man = new Float32Array(N).fill(0.03), inf = new Float32Array(N);
  for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) z[j * 64 + i] = 0.05 * Math.abs(i - 32) + 0.3 * Math.sin(i * 1.7) * Math.cos(j * 0.9);
  for (let j = 20; j < 28; j++) for (let i = 40; i < 50; i++) bld[j * 64 + i] = 1;
  const f = { ...fine, z, bld, manning: man, infil: inf };
  const c = coarsen(f, F, 1);
  const level = 0.6, h = new Float32Array(c.nx * c.ny);
  for (let k = 0; k < h.length; k++) h[k] = c.mask[k] ? Math.max(0, level - c.z[k]) : 0;
  const d = downscaleDepth(c, h, 1, f, F, 0.005);
  let err = 0;
  for (let k = 0; k < N; k++) {
    const J = ((k / 64 | 0) / F) | 0, I = ((k % 64) / F) | 0, nearWet = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].some(([a, b]) => { const q = (J + b) * c.nx + I + a; return J + b >= 0 && J + b < c.ny && I + a >= 0 && I + a < c.nx && h[q] > 0.005; });
    if (!bld[k] && nearWet) err = Math.max(err, Math.abs(d[k] - Math.max(0, level - z[k])));
  }
  check('downscaling reproduces a still water surface', err < 1e-5, `max |Δd| ${err.toExponential(1)} m`);
  check('coarse walls where > half building', c.mask.reduce((a, b) => a + (b ? 0 : 1), 0) > 0);
}

// ---- encoders
{
  const files = [{ name: 'a.txt', data: new TextEncoder().encode('hello') }, { name: 'dir/b.bin', data: new Uint8Array([1, 2, 3]) }];
  const z = new Uint8Array(await zip(files).arrayBuffer()), dv = new DataView(z.buffer);
  check('zip signature + entries', dv.getUint32(0, true) === 0x04034b50 && dv.getUint16(z.length - 22 + 10, true) === 2);
  check('crc32', crc32(new TextEncoder().encode('123456789')) === 0xcbf43926);

  const w = 7, h = 5, v = new Uint16Array(w * h).map((_, i) => i * 1000);
  const p = await png16(v, w, h);
  const idat = (() => { let o = 8; const parts = []; while (o < p.length) { const len = new DataView(p.buffer, p.byteOffset).getUint32(o), t = String.fromCharCode(...p.subarray(o + 4, o + 8)); if (t === 'IDAT') parts.push(p.subarray(o + 8, o + 8 + len)); o += 12 + len; } return Buffer.concat(parts); })();
  const raw = inflateSync(idat); let ok = raw.length === h * (1 + 2 * w);
  for (let j = 0; j < h && ok; j++) for (let i = 0; i < w; i++) if (raw.readUInt16BE(j * (1 + 2 * w) + 1 + 2 * i) !== v[j * w + i]) ok = false;
  check('16-bit PNG decodes to input', ok);

  const R = new Float32Array(w * h).map((_, i) => i * 0.25), G = R.map(x => -x);
  const e = exr({ R, G }, w, h), ev = new DataView(e.buffer);
  const tableOff = e.length - h * (8 + 8 * w) - 8 * h, first = Number(ev.getBigUint64(tableOff, true));
  const y0 = ev.getInt32(first, true), g00 = ev.getFloat32(first + 8, true), r01 = ev.getFloat32(first + 8 + 4 * w + 4, true);
  check('EXR magic, offsets and channel order (G before R)', ev.getUint32(0, true) === 20000630 && y0 === 0 && g00 === -0 && r01 === 0.25, `G[0]=${g00} R[1]=${r01}`);

  const sq = [[0, 0], [10, 0], [10, 6], [0, 6], [0, 0]];
  const earcut = (await import('https://cdn.jsdelivr.net/npm/earcut@3.0.1/+esm').catch(() => null))?.default
    ?? ((flat) => { const t = []; for (let i = 1; i + 1 < flat.length / 2; i++) t.push(0, i, i + 1); return t; });
  for (const ring of [sq, [...sq].reverse()]) {
    const glb = buildingsGLB([{ rings: [ring], height: 5 }], earcut, () => 1), gv = new DataView(glb.buffer);
    const jl = gv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + jl))), bin = glb.subarray(28 + jl);
    const P = new Float32Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + json.bufferViews[0].byteLength));
    const Nn = new Float32Array(bin.buffer.slice(bin.byteOffset + json.bufferViews[1].byteOffset, bin.byteOffset + json.bufferViews[1].byteOffset + json.bufferViews[1].byteLength));
    const I = new Uint32Array(bin.buffer.slice(bin.byteOffset + json.bufferViews[2].byteOffset, bin.byteOffset + json.bufferViews[2].byteOffset + json.bufferViews[2].byteLength));
    let bad = 0;
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t], I[t + 1], I[t + 2]].map(i => [P[3 * i], P[3 * i + 1], P[3 * i + 2]]);
      const u = b.map((x, k) => x - a[k]), v2 = c.map((x, k) => x - a[k]);
      const n = [u[1] * v2[2] - u[2] * v2[1], u[2] * v2[0] - u[0] * v2[2], u[0] * v2[1] - u[1] * v2[0]];
      const sn = [Nn[3 * I[t]], Nn[3 * I[t] + 1], Nn[3 * I[t] + 2]];
      if (n[0] * sn[0] + n[1] * sn[1] + n[2] * sn[2] <= 0) bad++;
    }
    check(`GLB faces wound outward (${ring === sq ? 'CCW' : 'CW'} footprint)`, bad === 0 && I.length === 2 * 3 + 4 * 6 && gv.getUint32(0, true) === 0x46546c67, `${I.length / 3} tris, ${bad} inverted`);
  }
}

// ---- outflow boundary: rain on a slope tilting into the domain must never draw water in
{
  const { CPUSolver } = await import('../src/solver-cpu.js');
  const nx = 40, ny = 20, dx = 2, z = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = 2 - 0.02 * i * dx + 0.3 * Math.sin(j / 3); // falls east, west edge is the high side
  const run = (type) => {
    const s = new CPUSolver({ nx, ny, dx, z, manning: 0.03, bc: { west: type, east: type, south: type, north: type } });
    s.setDepth(() => 0); s.rainRate = 100 / 1000 / 3600;
    let minOut = 0; for (let t = 60; t <= 1200; t += 60) { s.run(t); minOut = Math.min(minOut, s.vol.outflow); }
    return { minOut, out: s.vol.outflow, mass: s.massBalance().rel };
  };
  const open = run('open'), outflow = run('outflow');
  check('outflow BC never imports water', outflow.minOut >= -1e-9 && outflow.out > 0 && Math.abs(outflow.mass) < 1e-10,
    `cum. outflow ${outflow.out.toFixed(2)} m³ (transmissive "open" gives ${open.out.toFixed(2)} m³, min ${open.minOut.toFixed(2)})`);
}

// ---- Atlas 14 design storms (fixture: real PFDS response for Eastwick, Philadelphia)
{
  const { readFileSync } = await import('node:fs');
  const { parsePFDS, ddf, hyetograph, constantStorm, rainAt, rainDepthTo, A14_DURATIONS } = await import('../src/storm.js');
  const pf = parsePFDS(readFileSync(new URL('./fixtures/atlas14-eastwick-pds-metric.txt', import.meta.url), 'utf8'));
  check('PFDS parse', pf.median.length === 19 && pf.median[4][6] === 73 && pf.upper && pf.lower && pf.volume === '2', `100-yr 1-hr = ${pf.median[4][6]} mm, ${pf.region} vol ${pf.volume} v${pf.version}`);
  check('DDF hits table values', A14_DURATIONS.every((d, i) => Math.abs(ddf(pf, 100, d) - pf.median[i][6]) < 1e-9));
  const d90 = ddf(pf, 100, 90);
  check('DDF log-log between rows', d90 > 73 && d90 < 91, `100-yr 90-min = ${d90.toFixed(1)} mm`);
  let worst = 0;
  for (const [ari, T] of [[100, 60], [10, 180], [500, 1440], [2, 30]]) {
    const h = hyetograph(pf, { ari, durationMin: T });
    const n = h.depth.length;
    worst = Math.max(worst, Math.abs(h.depth.reduce((a, b) => a + b, 0) - ddf(pf, ari, T)));
    for (let k = 1; k <= n; k++) { // the k blocks around the peak are contiguous and hold the Atlas 14 depth for k·Δt
      const idx = h.order.slice(0, k), contiguous = Math.max(...idx) - Math.min(...idx) === k - 1;
      const w = idx.reduce((a, q) => a + h.depth[q], 0);
      worst = Math.max(worst, contiguous ? Math.abs(w - ddf(pf, ari, k * 5)) : Infinity);
    }
  }
  check('alternating block matches the site DDF at every sub-duration', worst < 1e-9, `max error ${worst.toExponential(1)} mm`);
  const c = hyetograph(pf, { ari: 100, durationMin: 120 }), early = hyetograph(pf, { ari: 100, durationMin: 120, peak: 0.25 });
  const argmax = (a) => a.indexOf(Math.max(...a));
  check('peak position', argmax(c.intensity) === 12 && argmax(early.intensity) === 6, `centred block ${argmax(c.intensity)}, early block ${argmax(early.intensity)} of 24`);
  check('5-min peak intensity = Atlas 14 5-min depth ×12', Math.abs(c.peakIntensity - pf.median[0][6] * 12) < 1e-9, `${c.peakIntensity} mm/hr`);
  const up = hyetograph(pf, { ari: 100, durationMin: 60, which: 'upper', factor: 1.2 });
  check('upper bound and climate factor', Math.abs(up.total - pf.upper[4][6] * 1.2) < 1e-9);
  const u = hyetograph(pf, { ari: 25, durationMin: 60, pattern: 'uniform' });
  check('uniform pattern', u.intensity.every(v => Math.abs(v - pf.median[4][4]) < 1e-9));
  const k = constantStorm(75, 60);
  check('rain schedule blocks', rainAt(k, 0).mmhr === 75 && rainAt(k, 299.9).until === 300 && rainAt(k, 3600).mmhr === 0 && Math.abs(k.total - 75) < 1e-12);
  const near = (x, y) => Math.abs(x - y) < 1e-9;
  check('rain fallen by a time (the hyetograph integral)', near(rainDepthTo(k, 0), 0) && near(rainDepthTo(k, 450), 9.375) && near(rainDepthTo(k, 3600), 75) && near(rainDepthTo(k, 9e9), 75) &&
    near(rainDepthTo(c, c.durationMin * 60), c.total) && near(rainDepthTo(c, 13 * c.blockMin * 60), c.depth.slice(0, 13).reduce((x, y) => x + y, 0)));
}

// ---- OSM tags written as an explicit "no" (Little Sioux: the river is way 637565741, tunnel=no)
{
  const line = [{ lon: -95.9, lat: 41.6 }, { lon: -95.9, lat: 41.61 }];
  const els = [
    { type: 'way', id: 1, tags: { waterway: 'river', tunnel: 'no', name: 'R' }, geometry: line },
    { type: 'way', id: 2, tags: { waterway: 'stream', tunnel: 'culvert' }, geometry: line },
    { type: 'way', id: 3, tags: { waterway: 'river' }, geometry: line },
    { type: 'way', id: 4, tags: { highway: 'residential', bridge: 'no', tunnel: 'no' }, geometry: line },
    { type: 'way', id: 5, tags: { highway: 'residential', tunnel: 'yes' }, geometry: line },
  ];
  const fake = async () => ({ ok: true, json: async () => ({ elements: els }) });
  const o = await fetchOSM([-96, 41.5, -95.8, 41.7], fake);
  { // a mirror that answers 200 with an XML error page, then one whose JSON remark is a runtime error: both are skipped
    const calls = [], seq = [
      { ok: true, status: 200, json: async () => { throw new SyntaxError("Unexpected token '<'"); } },
      { ok: true, status: 200, json: async () => ({ remark: 'runtime error: open64: No such file or directory', elements: [] }) },
      { ok: true, status: 200, json: async () => ({ elements: els }) }];
    const o2 = await fetchOSM([-96, 41.5, -95.8, 41.7], async (u) => { calls.push(u); return seq[calls.length - 1]; });
    check('Overpass: a 200 error page or runtime-error remark falls through to the next server', calls.length === 3 && o2.waterways.length === o.waterways.length && o2.buildings.length === o.buildings.length);
    let msg = ''; try { await fetchOSM([-96, 41.5, -95.8, 41.7], async () => seq[0]); } catch (e) { msg = e.message; }
    check('Overpass: every server answering an error page is an error, not an empty area', /Overpass unavailable/.test(msg), msg);
  }
  check('OSM: tunnel=no keeps a river, tunnel=culvert makes a culvert', o.waterways.length === 2 && o.culverts.length === 1 && o.culverts[0].id === 2, `${o.waterways.length} waterways, ${o.culverts.length} culverts`);
  check('OSM: bridge=no / tunnel=no roads are burned, tunnel=yes is not', o.roads.length === 1 && o.bridges.length === 0, `${o.roads.length} roads, ${o.bridges.length} bridges`);
}

// ---- historic storms (synthetic inputs; live services are exercised in --live)
{
  const H = await import('../src/history.js');
  const { readFileSync } = await import('node:fs');
  const { parsePFDS } = await import('../src/storm.js');
  const pf = parsePFDS(readFileSync(new URL('./fixtures/atlas14-eastwick-pds-metric.txt', import.meta.url), 'utf8'));
  const hd = `AL182012,              SANDY,     3,\n20121029, 1800,  , EX, 39.5N,  74.5W,  70,  945,\n20121030, 0000,  , EX, 39.8N,  75.4W,  65,  948,\n20121030, 0600,  , EX, 40.1N,  76.9W,  50,  960,\nAL092020,             ISAIAS,     2,\n20200804, 1200,  , TS, 38.0N,  76.5W,  60,  995,\n20200804, 1800,  , TS, 40.2N,  75.3W,  55,  996,\n`;
  const storms = H.parseHurdat(hd), near = H.cyclonesNear(storms, -75.2415, 39.91, 250);
  check('HURDAT2 parse + proximity', storms.length === 2 && near.length === 2 && near.find(c => c.name === 'Sandy').minKm < 20, near.map(c => `${c.name} ${c.minKm.toFixed(0)} km`).join(', '));
  const daily = [['2020-08-03', 3], ['2020-08-04', 147], ['2020-08-05', 0], ['2020-08-06', 12], ['2020-08-07', 0]].map(([date, mm]) => ({ date, mm }));
  const ev = H.rainEvents(daily, 5), cat = H.catalog(ev, near);
  check('rain events + cyclone naming', ev[0].maxDay === 147 && cat[0].name === 'Isaias (2020)' && cat.some(c => c.kind === 'cyclone' && c.name === 'Sandy (2012)'));
  const hourly = { t0: Date.UTC(2020, 7, 4, 0), stepMin: 60, mm: [0, 10, 30, 0, 0], source: 'site' };
  const gauge = { t0: Date.UTC(2020, 7, 4, 0), stepMin: 1, mm: new Array(300).fill(0).map((_, i) => (i >= 70 && i < 75 ? 2 : i >= 120 && i < 180 ? 0.5 : 0)), source: 'gauge' };
  const b = H.blendSeries(hourly, gauge), hrSum = (h) => b.mm.slice(h * 60, h * 60 + 60).reduce((x, y) => x + y, 0);
  check('blend keeps site hourly totals, takes gauge timing', Math.abs(hrSum(1) - 10) < 1e-12 && Math.abs(hrSum(2) - 30) < 1e-12 && b.mm[72] === 2 && b.mm[60] === 0);
  const st = H.seriesStorm(b, { blockMin: 5 });
  check('series storm trims to the wet stretch', st.depth.length > 0 && Math.abs(st.total - 40) < 1e-9 && st.t0 === Date.UTC(2020, 7, 4, 1, 10) && H.maxWindow(st, 1) === null);
  check('return period inverts Atlas 14', Math.abs(H.returnPeriod(pf, 60, 73).ari - 100) < 1e-9 && H.returnPeriod(pf, 60, 5).label === '< 1-yr');
  const wl = { t: [0, 3600e3, 7200e3], v: [1, 2, 0] };
  check('water level interpolation', H.levelAt(wl, 1800e3) === 1.5 && H.levelAt(wl, -5) === 1 && H.levelAt(wl, 1e9) === 0);
  // live: observed for an hour 0.3 m above the prediction, then the prediction + 0.3 m to 4 h; no prediction holds the last reading
  const tide = (t) => Math.sin(2 * Math.PI * t / 44712e3), T = (n, dt) => Array.from({ length: n }, (_, i) => i * dt);
  const pred = { t: T(41, 360e3), v: T(41, 360e3).map(tide) }, ob = { t: T(11, 360e3), v: T(11, 360e3).map(t => tide(t) + 0.3), station: 'x', datum: 'NAVD88' };
  const lv = H.liveLevel(ob, pred, 4 * 3600e3), after = lv.t.map((t, i) => [t, lv.v[i]]).filter(([t]) => t > 3600e3);
  check('live water level: observed, then the prediction plus the surge now', Math.abs(lv.surge - 0.3) < 1e-9 && lv.observedUntil === 3600e3 && after.length === 30 && after.every(([t, v]) => Math.abs(v - tide(t) - 0.3) < 1e-9) && lv.t.at(-1) === 4 * 3600e3, `surge ${lv.surge?.toFixed(3)}, ${after.length} predicted points`);
  const held = H.liveLevel(ob, null, 4 * 3600e3);
  check('live water level: no prediction holds the last reading', held.surge === null && held.t.at(-1) === 4 * 3600e3 && held.v.at(-1) === ob.v.at(-1));
  const ewkb = '0103000020E61000000100000005000000DD4BD015DB2054C08D976E1283D04340DD4BD015DB2054C0D7A3703D0A1745404EF38E5374BA52C0D7A3703D0A1745404EF38E5374BA52C08D976E1283D04340DD4BD015DB2054C08D976E1283D04340';
  const bb = H.ewkbBounds(ewkb);
  check('EWKB extent (IEM PA_ASOS)', Math.abs(bb[0] + 80.51) < 0.01 && Math.abs(bb[3] - 42.18) < 0.01, bb.map(v => v.toFixed(2)).join(', '));
}

// ---- real utility inlets snapped into the synthetic network
{
  const { synthNetwork } = await import('../src/drainage.js');
  const g = new GridRef({ zone: 18, x0: 486000, y0: 4422000, x1: 486200, y1: 4422200, dx: 1 }), N = 200 * 200;
  const ll = (x, y) => fromUTM(486000 + x, 4422000 + y, 18);
  const z = new Float32Array(N), bld = new Uint8Array(N), road = new Uint8Array(N);
  for (let j = 0; j < 200; j++) for (let i = 0; i < 200; i++) z[j * 200 + i] = 10 + 0.01 * i + 0.005 * (199 - j);
  const roads = [{ line: [ll(-5, 100), ll(205, 100)], kind: 'residential', width: 8 }, { line: [ll(100, -5), ll(100, 205)], kind: 'residential', width: 8 }];
  const real = [ll(50, 104), ll(51, 96), ll(150, 104), ll(100, 50.5), ll(140, 140), ll(20, 180)]; // two facing grates, one, one, one 40 m off, one 85 m off
  const sim = { nx: 200, ny: 200, F: 1, mask: new Uint8Array(N).fill(1) };
  const net = synthNetwork(g, { z, bld, road, cls: null }, { roads, waterways: [] }, null, sim, { realInlets: real.map(([lon, lat]) => ({ lon, lat })) });
  const s = net.stats, facing = net.inlets.filter(i => i.grates > 0 && net.nodes[i.node] === net.nodes[net.inlets.find(q => Math.abs((q.fineCell % 200) - 50) < 2)?.node]);
  const outfallLinks = new Map(); net.pipes.forEach(p => { if (net.nodes[p.to].outfall) outfallLinks.set(p.to, (outfallLinks.get(p.to) || 0) + 1); });
  check('real grates snap to streets, facing grates share a manhole', s.realInlets && s.grates === 5 && s.unconnectedGrates === 1 && facing.length === 2,
    `${s.grates} grates on ${net.inlets.filter(i => i.grates).length} exchange cells, ${s.unconnectedGrates} unconnected, ${s.lids} lid points`);
  check('every exchange cell is unique and every outfall has one link', new Set(net.inlets.map(i => i.cell)).size === net.inlets.length && [...outfallLinks.values()].every(n => n === 1));
}

// ---- real grates beside shore water (compound EXP-2026-506): with shoreWater a grate does not snap onto the canal wall
{
  const { synthNetwork } = await import('../src/drainage.js');
  const g = new GridRef({ zone: 18, x0: 486000, y0: 4422000, x1: 486200, y1: 4422200, dx: 1 }), N = 200 * 200;
  const ll = (x, y) => fromUTM(486000 + x, 4422000 + y, 18);
  const z = new Float32Array(N), bld = new Uint8Array(N), road = new Uint8Array(N), sw = new Uint8Array(N);
  for (let j = 0; j < 200; j++) for (let i = 0; i < 200; i++) z[j * 200 + i] = 10 + 0.01 * i + 0.005 * (199 - j);
  for (let j = 0; j < 200; j++) { z[j * 200 + 47] = 5; sw[j * 200 + 47] = 1; } // a canal one cell wide at x = 47
  const roads = [{ line: [ll(-5, 100), ll(205, 100)], kind: 'residential', width: 8 }, { line: [ll(100, -5), ll(100, 205)], kind: 'residential', width: 8 }];
  const sim = { nx: 100, ny: 100, F: 2, mask: new Uint8Array(100 * 100).fill(1) };
  const cellX = (net) => net.nodes.flatMap(n => n.inletFine ?? []).map(k => k % 200);
  const mk = (o) => synthNetwork(g, { z, bld, road, cls: null }, { roads, waterways: [] }, null, sim, { realInlets: [ll(48.5, 104.5), ll(150, 104)].map(([lon, lat]) => ({ lon, lat })), ...o });
  const plain = cellX(mk({})), guarded = cellX(mk({ shoreWater: sw }));
  check('shore grates: plain snap lands on the canal wall; with shoreWater the grate stays on dry ground outside any wet solver cell',
    plain.includes(47) && guarded.length === 2 && !guarded.includes(47) && guarded.every(x => Math.floor(x / 2) !== Math.floor(47 / 2)) && guarded.includes(plain.find(x => x > 100)), JSON.stringify({ plain, guarded }));
}

// ---- utility registry: only GIS whose terms allow commercial use, unless asked for all
{
  const { utilityFor } = await import('../src/utilities.js');
  const southStreet = [-75.1590, 39.9405, -75.1525, 39.9440], forestHills = [-73.855, 40.715, -73.845, 40.722];
  check('Philadelphia Water (no commercial use) is skipped by default', utilityFor(southStreet) === null);
  check('?utilities=all still reaches it for research', utilityFor(southStreet, { all: true })?.id === 'pwd');
  check('NYC DEP (commercial use allowed, 11 Dec 2026) is used by default', utilityFor(forestHills)?.id === 'nycdep');
  check('?utilities=none turns every utility off (own placement, for A/B tests)', utilityFor(forestHills, { none: true }) === null && utilityFor(southStreet, { all: true, none: true }) === null);
}

// ---- roofs to sewer, linked pipe layers, tier-1 builder, continuation outlets
{
  const { roofConnections } = await import('../src/terrain.js');
  const { detectPipeFields, pipeRecords } = await import('../src/linked.js');
  const { realNetwork } = await import('../src/network-real.js');
  const { toINP } = await import('../src/drainage.js');
  // roof conservation: ground share + piped share = every roof cell, for any connected fraction
  const nx = 40, ny = 30, mask = new Uint8Array(nx * ny).fill(1);
  for (let j = 5; j < 12; j++) for (let i = 5; i < 15; i++) mask[j * nx + i] = 0;
  for (let j = 18; j < 25; j++) for (let i = 25; i < 35; i++) mask[j * nx + i] = 0;
  const net0 = { nodes: [{ p: [10, 14], outfall: false }, { p: [30, 15], outfall: false }, { p: [0, 0], outfall: true }] };
  let ok = true;
  for (const [s, g] of [[1, 1], [0.6, 1], [0.6, 0.5], [0, 1]]) {
    const rc = roofConnections({ F: 1, nx, ny, mask }, net0, s, g);
    let rf = 0, open = 0; for (let k = 0; k < nx * ny; k++) if (mask[k]) { rf += rc.rainField[k]; open++; }
    const roofs = 140, piped = rc.roofArea.reduce((a, b) => a + b, 0);
    if (Math.abs((rf - open) + piped - roofs * (s * 1 + (1 - s) * g)) > 1e-9) ok = false;
  }
  check('roof downspouts: ground + piped shares conserve roof rain', ok);
  const fields = ['OBJECTID', 'DIA_HGT', 'WIDTH', 'X_SEC_SHP', 'ABAND', 'US_INV', 'DS_INV'];
  const sample = [{ DIA_HGT: 24 }, { DIA_HGT: 36 }, { DIA_HGT: 48 }];
  const mp = detectPipeFields(fields, sample);
  check('pipe field detection', mp.size === 'DIA_HGT' && mp.width === 'WIDTH' && mp.shape === 'X_SEC_SHP' && mp.status === 'ABAND' && mp.upInvert === 'US_INV' && mp.dnInvert === 'DS_INV' && mp.sizeUnits === 'in', JSON.stringify(mp));
  const g = new GridRef({ zone: 18, x0: 486000, y0: 4422000, x1: 486200, y1: 4422200, dx: 1 }), N = 200 * 200;
  const ll = (x, y) => fromUTM(486000 + x, 4422000 + y, 18);
  const z = new Float32Array(N); for (let j = 0; j < 200; j++) for (let i = 0; i < 200; i++) z[j * 200 + i] = 10 + 0.02 * i; // falls west
  const feats = [
    { kind: 'line', coords: [ll(190, 100), ll(100, 100)], props: { DIA_HGT: 24, X_SEC_SHP: 'Round', ABAND: 'No' } },          // main, east half
    { kind: 'line', coords: [ll(100, 100), ll(-20, 100)], props: { DIA_HGT: 9999, X_SEC_SHP: 'Round', ABAND: 'No' } },        // main leaving west (placeholder size; the box tee splits it, so 2 segments get filled)
    { kind: 'line', coords: [ll(140, 160), ll(140, 100.5)], props: { DIA_HGT: 12, X_SEC_SHP: 'Round', ABAND: 'No' } },        // lateral teeing into the main
    { kind: 'line', coords: [ll(60, 40), ll(60, 99.5)], props: { DIA_HGT: 48, WIDTH: 60, X_SEC_SHP: 'Box', ABAND: 'No' } },   // box culvert teeing in
    { kind: 'line', coords: [ll(20, 20), ll(30, 30)], props: { DIA_HGT: 18, X_SEC_SHP: 'Round', ABAND: 'Yes' } },             // abandoned: dropped
  ];
  const recs = pipeRecords(feats, detectPipeFields(fields.slice(0, 5), feats.map(f => f.props)));
  check('placeholder sizes and abandoned pipes', recs.length === 4 && recs[1].h === null && recs[3].shape === 'RECT_CLOSED' && Math.abs(recs[3].w - 1.524) < 1e-9);
  // Portland BES: FRM_ELEV / TO_ELEV, 0 = missing, inverts on the City datum (+2.10 ft to NAVD88)
  const pdx = detectPipeFields(['OBJECTID', 'Shape', 'UNITTYPE', 'SERVSTAT', 'FRM_NODE', 'TO_NODE', 'FRM_ELEV', 'TO_ELEV', 'FRM_DEPTH', 'TO_DEPTH', 'PIPESIZE', 'PIPEHEIGHT', 'PIPESHPE'], [{ PIPESIZE: 24 }, { PIPESIZE: 15 }, { PIPESIZE: 67 }]);
  const pr = pipeRecords([{ kind: 'line', coords: [ll(0, 0), ll(10, 0)], props: { PIPESIZE: 24, PIPESHPE: 'CIRC', FRM_ELEV: 120.1, TO_ELEV: 117.06, UNITTYPE: 'CSML' } }, { kind: 'line', coords: [ll(0, 5), ll(10, 5)], props: { PIPESIZE: 67, PIPESHPE: 'HS', FRM_ELEV: 0, TO_ELEV: 109.53, UNITTYPE: 'STML' } }], pdx, { datum: 2.1 });
  check('linked pipes: FRM_/TO_ELEV inverts, a datum offset, 0 read as missing; UNITTYPE CSML is a combined sewer', pdx.system === 'UNITTYPE' && pr[0].combined === true && pr[1].combined === false && pdx.upInvert === 'FRM_ELEV' && pdx.dnInvert === 'TO_ELEV' && pdx.size === 'PIPESIZE' && pdx.shape === 'PIPESHPE' && pdx.sizeUnits === 'in' &&
    Math.abs(pr[0].upInv - 122.2) < 1e-9 && Math.abs(pr[0].dnInv - 119.16) < 1e-9 && pr[1].upInv === null && Math.abs(pr[1].dnInv - 111.63) < 1e-9, JSON.stringify({ pdx, a: pr[0].upInv, b: pr[1].upInv }));
  // Charlotte: US_ELEV (the rim) listed before US_INVERT, size in PACP_Height, and Active = 1 for a pipe in use
  const clt = detectPipeFields(['ITPIPE_ASSETID', 'PI_SHAPE', 'MATERIAL', 'PACP_Height', 'PACP_Width', 'US_ASSETID', 'US_ELEV', 'US_INVERT', 'US_DEPTH', 'DS_ASSETID', 'DS_ELEV', 'DS_INVERT', 'DS_DEPTH', 'Shape.STLength()', 'SLOPE', 'Active', 'Shape', 'lifecyclestatus'], [{ PACP_Height: 15 }, { PACP_Height: 12 }, { PACP_Height: 36 }]);
  const cr = pipeRecords([{ kind: 'line', coords: [ll(0, 0), ll(10, 0)], props: { PI_SHAPE: 'Circular', PACP_Height: 12, US_ELEV: 740, US_INVERT: 736.3, DS_ELEV: 735, DS_INVERT: 732, Active: '1' } },
    { kind: 'line', coords: [ll(0, 5), ll(10, 5)], props: { PI_SHAPE: 'Box', PACP_Height: 48, PACP_Width: 60, US_INVERT: 730, DS_INVERT: 729, Active: '0' } }], clt);
  check('Charlotte pipes: inverts not rims, PACP_Height in inches, Active = 1 kept and 0 dropped', clt.upInvert === 'US_INVERT' && clt.dnInvert === 'DS_INVERT' && clt.size === 'PACP_Height' && clt.width === 'PACP_Width' && clt.shape === 'PI_SHAPE' && clt.sizeUnits === 'in' && clt.status === 'Active' &&
    cr.length === 1 && cr[0].upInv === 736.3 && Math.abs(cr[0].h - 0.3048) < 1e-9, JSON.stringify({ clt, n: cr.length }));
  { // a chain with inverts in feet (2 m cover), one end missing and one 40 m deep: neither may reach SWMM as given
    const ft = (x) => (8 + 0.02 * x) / 0.3048, xs = [190, 145, 100, 55, 10];
    const chain = xs.slice(0, -1).map((x, k) => ({ line: [ll(x, 60), ll(xs[k + 1], 60)], h: 0.45, w: null, shape: 'CIRCULAR', barrels: 1, upInv: ft(x), dnInv: k === 3 ? null : ft(xs[k + 1]) }));
    chain[1].upInv = (8 + 0.02 * 145 - 40) / 0.3048; // a typo'd invert 40 m under the street
    const nk = realNetwork(g, { z, bld: new Uint8Array(N), road: new Uint8Array(N) }, chain, { nx: 200, ny: 200, F: 1, mask: new Uint8Array(N).fill(1) }, {});
    const deep = nk.nodes.filter(n => !n.outfall).map(n => n.ground - n.invert);
    check('tier-1 inverts: a missing end is carried at the slope, an implausible one is not used (no end at 0 m)', nk.stats.inverts === 'from layer (ft)' && nk.stats.invPartial === 2 && nk.stats.invRejected === 1 && deep.every(c => c > 0.2 && c < 5),
      JSON.stringify({ inv: nk.stats.inverts, p: nk.stats.invPartial, r: nk.stats.invRejected, deep: deep.map(c => +c.toFixed(2)) }));
  }
  const net = realNetwork(g, { z, bld: new Uint8Array(N), road: new Uint8Array(N) }, recs, { nx: 200, ny: 200, F: 1, mask: new Uint8Array(N).fill(1) },
    { realInlets: [{ lon: ll(170, 103)[0], lat: ll(170, 103)[1] }] });
  const s = net.stats, links = new Map(); net.pipes.forEach(p => { if (net.nodes[p.to].outfall) links.set(p.to, (links.get(p.to) || 0) + 1); });
  const inp = toINP(net, g, { durationS: 600 });
  check('tier-1 builder: tees, mid-pipe inlet, filled size, boundary continuation', s.tees === 2 && s.filledSizes === 2 && s.grates === 1 && s.offsiteOutlets === 1 && s.interiorEnds === 0 &&
    [...links.values()].every(n => n === 1) && /RECT_CLOSED/.test(inp) && /NORMAL/.test(inp), JSON.stringify({ tees: s.tees, filled: s.filledSizes, grates: s.grates, offsite: s.offsiteOutlets, ends: s.interiorEnds }));
}

// ---- outfall stub (compound EXP-2026-501/502): off writes the same .inp; on splits only pipes that end at a stage-seeing outfall
{
  const { toINP, DESIGN_DEFAULTS } = await import('../src/drainage.js');
  const nd = (name, x, o) => ({ name, p: [x, 5], ground: 2, inletFine: [], grateOpen: [], grateCrest: [], ...o });
  const net = { nodes: [nd('J0', 50, { invert: 0.0, depth: 2 }), nd('O1', 10, { invert: -0.8, depth: 0.5, outfall: true, toStream: true, outfallType: 'FREE' }),
    nd('J1', 60, { invert: 0.1, depth: 2 }), nd('X1', 99, { invert: -0.5, depth: 0.5, outfall: true, offsite: true, outfallType: 'NORMAL' })],
    pipes: [{ name: 'C0', from: 0, to: 1, L: 40, D: 0.6, inOffset: 0, outOffset: 0.1 }, { name: 'C1', from: 2, to: 3, L: 39, D: 0.45, inOffset: 0, outOffset: 0 }], opts: { ...DESIGN_DEFAULTS } };
  const g = { x0: 0, y1: 10, dx: 1 }, base = toINP(net, g), off = toINP(net, g, { outfallStub: 0 }), on = toINP(net, g, { outfallStub: 2 });
  const sec = (t, h) => t.split('[' + h + ']')[1].split('\n\n')[0].split('\n').filter(l => l && !l.startsWith(';;'));
  const cond = Object.fromEntries(sec(on, 'CONDUITS').map(l => l.trim().split(/\s+/)).map(a => [a[0], a]));
  check('outfallStub 0 writes the same .inp as before', base === off);
  check('outfallStub 2: toStream pipe split 38 m + 2 m stub, offsets carried, off-site outlet untouched',
    cond.C0?.[2] === 'O1_s0' && +cond.C0[3] === 38 && +cond.C0[6] === 0 && cond.C0_s?.[1] === 'O1_s0' && cond.C0_s[2] === 'O1' && +cond.C0_s[3] === 2 && +cond.C0_s[6] === 0.1 &&
    +cond.C1[3] === 39 && !cond.C1_s && sec(on, 'JUNCTIONS').some(l => l.startsWith('O1_s0') && Math.abs(+l.trim().split(/\s+/)[1] - -0.7) < 1e-9) &&
    sec(on, 'XSECTIONS').filter(l => l.startsWith('C0')).length === 2 && sec(on, 'COORDINATES').length === 5, JSON.stringify({ C0: cond.C0, C0_s: cond.C0_s }));
  let threw = false; try { toINP(net, g, { outfallStub: -1 }); } catch { threw = true; }
  check('outfallStub rejects a negative length', threw);
  // Core EXP-2026-701: outfallStubNode 'storage' books the stub node's water (a storage unit of the minimum node area)
  const st = toINP(net, g, { outfallStub: 2, outfallStubNode: 'storage' }), stL = sec(st, 'STORAGE');
  check('outfallStubNode storage: the stub node is a 1.2 m² storage unit, not a junction; the rest as with junction',
    !sec(st, 'JUNCTIONS').some(l => l.startsWith('O1_s0')) && stL.length === 1 && stL[0].startsWith('O1_s0') && +stL[0].trim().split(/\s+/)[7] === 1.2 &&
    sec(st, 'CONDUITS').join() === sec(on, 'CONDUITS').join() && toINP(net, g, { outfallStub: 2, outfallStubNode: 'junction' }) === on, stL.join(' | '));
  const tank = { ...net, nodes: net.nodes.map((n, i) => (i === 2 ? { ...n, storageArea: 5 } : n)) }, tL = sec(toINP(tank, g, { outfallStub: 2, outfallStubNode: 'storage' }), 'STORAGE');
  check('outfallStubNode storage with tanks: one [STORAGE] section holding both', tL.length === 2 && tL.some(l => l.startsWith('O1_s0')));
  threw = false; try { toINP(net, g, { outfallStub: 2, outfallStubNode: 'tank' }); } catch { threw = true; }
  check('outfallStubNode rejects an unknown kind', threw);
}

// ---- gate orifice (Core EXP-2026-708 A1): a gated outfall becomes junction + flap-gated orifice + ungated outfall
{
  const { toINP, DESIGN_DEFAULTS } = await import('../src/drainage.js');
  const nd = (name, x, o) => ({ name, p: [x, 5], ground: 2, inletFine: [], grateOpen: [], grateCrest: [], ...o });
  const mk = (gated) => ({ nodes: [nd('J0', 50, { invert: 0.0, depth: 2 }), nd('O1', 10, { invert: -0.8, depth: 0.5, outfall: true, toStream: true, outfallType: 'FREE', gated }),
    nd('J1', 60, { invert: 0.1, depth: 2 }), nd('X1', 99, { invert: -0.5, depth: 0.5, outfall: true, offsite: true, outfallType: 'NORMAL' })],
    pipes: [{ name: 'C0', from: 0, to: 1, L: 40, D: 0.6, inOffset: 0, outOffset: 0.1 }, { name: 'C1', from: 2, to: 3, L: 39, D: 0.45, inOffset: 0, outOffset: 0 }], opts: { ...DESIGN_DEFAULTS } });
  const g = { x0: 0, y1: 10, dx: 1 }, sec = (t, h) => (t.split('[' + h + ']')[1] ?? '').split('\n\n')[0].split('\n').filter(l => l && !l.startsWith(';;')).map(l => l.trim().split(/\s+/));
  check('gateOrifice: a network with no gated outfall writes the same .inp', toINP(mk(false), g, { gateOrifice: true }) === toINP(mk(false), g));
  const on = toINP(mk(true), g, { gateOrifice: true }), off = toINP(mk(true), g), cond = Object.fromEntries(sec(on, 'CONDUITS').map(a => [a[0], a]));
  const orf = sec(on, 'ORIFICES'), xs = Object.fromEntries(sec(on, 'XSECTIONS').map(a => [a[0], a])), outf = Object.fromEntries(sec(on, 'OUTFALLS').map(a => [a[0], a]));
  const jn = sec(on, 'JUNCTIONS').find(a => a[0] === 'O1_g');
  check('gateOrifice: pipe ends at O1_g; flap SIDE orifice O1_G to O1 (Cd 0.65); O1 ungated; X1 untouched; option off still Gated YES',
    cond.C0[2] === 'O1_g' && +cond.C0[6] === 0.1 && cond.C1[2] === 'X1' && orf.length === 1 && orf[0].join(' ') === 'O1_G O1_g O1 SIDE 0 0.65 YES 0' &&
    outf.O1.at(-1) === 'NO' && sec(off, 'OUTFALLS').find(a => a[0] === 'O1').at(-1) === 'YES' && !/\[ORIFICES\]/.test(off) && jn && +jn[1] === -0.8 && +jn[2] === 2.8, JSON.stringify({ C0: cond.C0, orf, jn }));
  check('gateOrifice: orifice rise = pipe D, Cd x area = pipe area; node on the map', xs.O1_G[1] === 'RECT_CLOSED' && +xs.O1_G[2] === 0.6 && Math.abs(0.65 * 0.6 * xs.O1_G[3] - Math.PI / 4 * 0.36) < 2e-3 &&
    sec(on, 'COORDINATES').some(a => a[0] === 'O1_g'), JSON.stringify(xs.O1_G));
  const st = toINP(mk(true), g, { gateOrifice: true, outfallStub: 2 });
  check('gateOrifice with outfallStub: no stub on the gated pipe (it no longer sees the stage)', !/O1_s0/.test(st) && sec(st, 'CONDUITS').find(a => a[0] === 'C0')[2] === 'O1_g');
  // gateStub (Core EXP-2026-708 A14/A16): the same gated outfall as a flap-gated 2 m stub conduit
  check('gateStub: a network with no gated outfall writes the same .inp', toINP(mk(false), g, { gateStub: true }) === toINP(mk(false), g));
  const gs = toINP(mk(true), g, { gateStub: true }), gc = Object.fromEntries(sec(gs, 'CONDUITS').map(a => [a[0], a])), gx = Object.fromEntries(sec(gs, 'XSECTIONS').map(a => [a[0], a]));
  const gl = sec(gs, 'LOSSES'), gj = sec(gs, 'JUNCTIONS').find(a => a[0] === 'O1_j'), go = Object.fromEntries(sec(gs, 'OUTFALLS').map(a => [a[0], a]));
  check('gateStub: C0 ends at O1_j (offset kept); 2 m stub O1_g O1_j -> O1 of C0\'s section, FlapGate YES; O1 ungated; X1 untouched',
    gc.C0[2] === 'O1_j' && +gc.C0[6] === 0.1 && gc.O1_g[1] === 'O1_j' && gc.O1_g[2] === 'O1' && +gc.O1_g[3] === 2 && gx.O1_g[1] === 'CIRCULAR' && +gx.O1_g[2] === 0.6 &&
    gl.length === 1 && gl[0].join(' ') === 'O1_g 0 0 0 YES' && go.O1.at(-1) === 'NO' && go.X1.at(-1) === 'NO' && gc.C1[2] === 'X1' && gj && +gj[1] === -0.8 && +gj[2] === 2.8 &&
    sec(gs, 'COORDINATES').some(a => a[0] === 'O1_j') && !/\[ORIFICES\]/.test(gs), JSON.stringify({ C0: gc.C0, stub: gc.O1_g, gl, gj }));
  let both = null; try { toINP(mk(true), g, { gateStub: true, gateOrifice: true }); } catch (e) { both = e.message; }
  check('gateStub and gateOrifice together are refused', /choose one/.test(both ?? ''));
}

// ---- site-record design storms (where Atlas 14 has none)
{
  const { fitGEV, gevQuantile, pdsToAms, wettest24, recordStorm, annualMaxima24h } = await import('../src/storm.js');
  const truth = { xi: 50, alpha: 15, k: -0.1 }; let seed = 7; const u = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const sample = Array.from({ length: 4000 }, () => gevQuantile(truth, 1 / (1 - Math.max(1e-9, u()))));
  const fit = fitGEV(sample), q100 = gevQuantile(fit, 100), t100 = gevQuantile(truth, 100);
  check('GEV L-moment fit recovers a known 100-yr value', Math.abs(q100 / t100 - 1) < 0.05, `fit ${q100.toFixed(1)} vs true ${t100.toFixed(1)} mm (k ${fit.k.toFixed(3)})`);
  check('PDS ARI → annual-maximum return period', Math.abs(pdsToAms(100) - 100.5) < 0.01 && Math.abs(pdsToAms(2) - 2.541) < 0.01);
  const pat = wettest24({ stepMin: 60, mm: [0, 0, 1, 2, 10, 30, 5, 0, ...new Array(30).fill(0)] });
  check('storm pattern from the wettest 24 h sums to 1', Math.abs(pat.reduce((a, b) => a + b, 0) - 1) < 1e-12 && pat.length === 24);
  const st = recordStorm(fit, pat, { ari: 100 });
  check('record storm total = GEV depth', Math.abs(st.depth.reduce((a, b) => a + b, 0) - gevQuantile(fit, pdsToAms(100))) < 1e-9 && st.durationMin === 1440);
  const daily = []; for (let y = 2000; y < 2003; y++) for (let d = 0; d < 365; d++) daily.push({ date: `${y}-01-01`, mm: d === 100 ? 40 + y - 2000 : 1 });
  const am = annualMaxima24h(daily);
  check('annual maxima × 1.13', am.length === 3 && Math.abs(am[2].mm - 42 * 1.13) < 1e-9);
}

// ---- WKT, nodata fill
{
  const r = parseWKTRings('MULTIPOLYGON (((0 0, 1 0, 1 1, 0 0)), ((2 2, 3 2, 3 3, 2 2), (2.2 2.1, 2.5 2.1, 2.5 2.4, 2.2 2.1)))');
  check('WKT multipolygon rings', r.length === 3 && r[1][2][1] === 3);
  const z = new Float32Array([1, -9999, 3, -9999, -9999, -9999, 7, -9999, 9]);
  fillNoData(z, 3, 3, -1000);
  check('DEM void fill', z.every(v => v > 0 && v < 10));
}

// 3DEP busy: a tile answered 504 is asked again (waits stubbed); one that stays down fails with the reason
{
  const g = { nx: 3, ny: 2, x0: 0, y1: 2, dx: 1, x1: 3, y0: 0, epsg: 32618 };
  const ok = () => ({ ok: true, status: 200, arrayBuffer: async () => new Float32Array([1, 2, 3, 4, 5, 6]).buffer, json: async () => ({ features: [] }) });
  let n = 0, slept = [];
  const flaky = async (url) => (/exportImage/.test(url) && n++ < 2 ? { ok: false, status: 504 } : ok());
  const d = await fetchDEM(g, flaky, () => {}, { waits: [5, 10, 20], sleep: async (ms) => { slept.push(ms); } });
  check('3DEP 504 retried', d.z[5] === 6 && n === 3 && slept.join() === '5,10', `${n} tries, waits ${slept.join(', ')} ms`);
  let err = ''; try { await fetchDEM(g, async () => ({ ok: false, status: 504 }), () => {}, { waits: [1, 1], sleep: async () => {} }); } catch (e) { err = e.message; }
  check('3DEP down: fails with the reason', /504, still after 2 more tries/.test(err), err);
  let m = 0; try { await fetchDEM(g, async () => { m++; return { ok: false, status: 400 }; }, () => {}, { sleep: async () => {} }); } catch { /* expected */ }
  check('3DEP 400 not retried', m === 1, `${m} tries`);
}

// ---- live services (opt-in)
// polygon areas: cells inside a drawn ring (centre test), any UTM zone
{
  check('point in ring (concave)', insideRing(1, 1, [[0, 0], [4, 0], [4, 4], [2, 2], [0, 4]]) && !insideRing(2, 3, [[0, 0], [4, 0], [4, 4], [2, 2], [0, 4]]), 'notch excluded');
  const g = gridFromLonLatBox(-122.36, 47.60, -122.35, 47.607, 1); // Seattle, UTM 10
  const [w, s, e, n] = [-122.36, 47.60, -122.35, 47.607], tri = [[w, s], [e, s], [(w + e) / 2, n]];
  const m = polygonCells(g, tri, 4), frac = m.reduce((a, b) => a + b, 0) / m.length;
  const m1 = polygonCells(g, tri, 1), f1 = m1.reduce((a, b) => a + b, 0) / m1.length;
  check('triangle covers ~half its box', Math.abs(frac - 0.5) < 0.06 && Math.abs(f1 - frac) < 0.01 && m.length === (g.nx / 4) * (g.ny / 4), `${(100 * frac).toFixed(1)}% at 4 m, ${(100 * f1).toFixed(1)}% at 1 m`);
  // the scanline polygonCells gives insideRing's own answer cell for cell (EXP-2026-144 D2), concave and self-crossing rings too
  let seed = 11, bad = 0, cnt = 0; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t < 12; t++) {
    const V = 3 + Math.floor(rnd() * 400), ring = [];
    for (let v = 0; v < V; v++) { const a = 2 * Math.PI * v / V, r = 0.2 + 0.8 * rnd(); ring.push(t % 4 === 0 ? [w + (e - w) * rnd(), s + (n - s) * rnd()] : [(w + e) / 2 + 0.005 * r * Math.cos(a), (s + n) / 2 + 0.0035 * r * Math.sin(a)]); }
    const F = [1, 2, 4, 8][t % 4], got = polygonCells(g, ring, F), pts = ring.map(([lo, la]) => toUTM(lo, la, g.zone)), gx = Math.round(g.nx / F);
    for (let k = 0; k < got.length; k++) { const i = k % gx, j = (k / gx) | 0; cnt++; if (got[k] !== (insideRing(g.x0 + (i + 0.5) * F, g.y1 - (j + 0.5) * F, pts) ? 1 : 0)) bad++; }
  }
  check('polygonCells = insideRing cell for cell (scanline)', bad === 0, `${bad} of ${cnt.toLocaleString()} cells differ`);
  // geometryCells (EXP-2026-152): a MultiPolygon with a hole = outer minus hole, OR'd with a second polygon; empty -> zeros
  { const sq = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d], [a, b]], mx = (w + e) / 2, my = (s + n) / 2;
    const outer = sq(w, s, mx, n), hole = sq(w + (mx - w) / 4, s + (n - s) / 4, mx - (mx - w) / 4, n - (n - s) / 4), right = sq(mx, s, e, my);
    const got = geometryCells(g, { type: 'MultiPolygon', coordinates: [[outer, hole], [right]] }, 2);
    const want = polygonCells(g, outer, 2).map((v, k) => (v ^ polygonCells(g, hole, 2)[k]) | polygonCells(g, right, 2)[k]);
    const same = got.every((v, k) => v === want[k]), holeIn = polygonCells(g, hole, 2).some((v, k) => v && got[k]);
    const none = geometryCells(g, null, 2); check('geometryCells: holes cut, polygons OR\'d, none = zeros', same && !holeIn && none.length === got.length && !none.some(v => v), `${got.reduce((a, b) => a + b, 0)} cells`); }
}

if (process.argv.includes('--live')) {
  const fetcher = (url, o = {}) => fetch(url, { method: o.method, body: o.body, headers: { 'user-agent': 'FloodSim/0.1 test', ...(o.contentType ? { 'content-type': o.contentType } : {}) } });
  const g = gridFromLonLatBox(-75.2440, 39.9085, -75.2400, 39.9115, 1);
  const t0 = Date.now();
  const [dem, osm, soils] = await Promise.all([fetchDEM(g, fetcher), fetchOSM(g.lonlatBounds(0.0003), fetcher), fetchSoils(g.lonlatBounds(0.0003), fetcher)]);
  let zmin = Infinity, zmax = -Infinity; for (const v of dem.z) { zmin = Math.min(zmin, v); zmax = Math.max(zmax, v); }
  check('live 3DEP DEM', dem.z.length === g.nx * g.ny && zmin > -10 && zmax < 100, `${g.nx}×${g.ny}, z ${zmin.toFixed(2)}…${zmax.toFixed(2)} m, native ${dem.sourceRes} m, ${dem.filled} voids filled`);
  check('live OSM', osm.buildings.length > 10 && osm.roads.length > 3, `${osm.buildings.length} buildings, ${osm.roads.length} roads`);
  check('live SSURGO', soils.length > 0, soils.map(s => `${s.name} (${s.hsg ?? '–'})`).join('; '));
  const f = buildFine(g, dem, osm, null, soils, { curb: 0 });
  check('assembled fine model', f.stats.buildingArea > 0 && f.infil.some(v => v > 0), `${f.stats.buildingArea} m² buildings, ${f.stats.roadArea} m² streets, ${(Date.now() - t0) / 1000}s`);
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
