// Regional surge solve: textbook checks (EXP-2026-411, answers fixed before the first run).
//   node tests/run-regional-surge-tests.mjs
import { makeGrid, makeState, step, volume, stableDt, G, RHO_W, PN, prepareTrack, trackAt, gradientWind, fitRmax, hollandB, parseHurdat2 } from '../src/regional-surge.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) fails++; };
const run = (g, s, dt, secs, F, opt) => { const n = Math.ceil(secs / dt); for (let k = 0; k < n; k++) step(g, s, dt, F, opt); };
const dlon = 1 / 111.195; // ~1 km at the equator

{ // (a) lake at rest: step bed, an island above water, a dry shore
  const nx = 60, ny = 40, z = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = i < 20 ? -50 : i < 40 ? -5 : i < 50 ? -0.5 + (i - 40) * 0.3 : NaN;
  for (let j = 15; j < 20; j++) for (let i = 10; i < 14; i++) z[j * nx + i] = 2;
  const g = makeGrid({ lon0: -80, lat0: 29, nx, ny, dlon, dlat: dlon, z }), s = makeState(g, 0), dt = stableDt(g);
  run(g, s, dt, 86400, null, {});
  let m = 0; for (let k = 0; k < nx * ny; k++) if (g.mask[k] && s.eta[k] - g.z[k] > 0) m = Math.max(m, Math.abs(s.eta[k]));
  check('(a) lake at rest with dry land, a step bed and an island moves < 1 mm in 24 h', m < 1e-3, `max |eta| ${(m * 1000).toExponential(2)} mm`);
}
{ // (b) steady wind setup in a closed flat channel
  const nx = 100, h = 10, tau = 0.1, z = new Float64Array(nx).fill(-h);
  const g = makeGrid({ lon0: 0, lat0: -0.0045, nx, ny: 1, dlon, dlat: dlon, z }), s = makeState(g, 0), dt = stableDt(g);
  const F = { tx: new Float64Array(nx).fill(tau), ty: new Float64Array(nx), pa: null, etaOpen: null };
  run(g, s, dt, 10 * 86400, F, { n: 0.1 });
  const L = nx * g.dxRow[0], rise = s.eta[nx - 1] - s.eta[0];
  // exact (nonlinear, mass kept): (h+eta)^2 = (h+eta_0)^2 + 2 tau x/(rho g); mean of eta = 0. Compare cell centres.
  const a = 2 * tau / (RHO_W * G), xs = [...Array(nx).keys()].map(i => (i + 0.5) * g.dxRow[0]);
  let lo = -1, hi = 1; for (let it = 0; it < 80; it++) { const e0 = 0.5 * (lo + hi), mean = xs.reduce((t, x) => t + Math.sqrt((h + e0) ** 2 + a * x) - h, 0) / nx; if (mean > 0) hi = e0; else lo = e0; }
  const ex = Math.sqrt((h + lo) ** 2 + a * xs[nx - 1]) - Math.sqrt((h + lo) ** 2 + a * xs[0]);
  const lin = tau * L / (RHO_W * G * h);
  check('(b) wind setup end to end within 2 % of the exact answer', Math.abs(rise / ex - 1) < 0.02, `model ${rise.toFixed(4)} m, exact ${ex.toFixed(4)} m (linear tau L/(rho g h) = ${lin.toFixed(4)} m)`);
}
{ // (c) inverse barometer: a steady 50 hPa low over a deep closed channel
  const nx = 400, z = new Float64Array(nx).fill(-4000), dp = 5000, x0 = 200, R = 40;
  const g = makeGrid({ lon0: 0, lat0: -0.0045, nx, ny: 1, dlon, dlat: dlon, z }), s = makeState(g, 0), dt = stableDt(g);
  const pa = Float64Array.from({ length: nx }, (_, i) => PN - dp * Math.exp(-(((i - x0) / R) ** 2)));
  // the low deepens slowly (2 days, smooth ramp) so no free seiche is left in a nearly frictionless deep basin
  const F = { tx: null, ty: null, pa: new Float64Array(nx), etaOpen: null }, ramp = 2 * 86400;
  for (let t = 0; t < 3 * 86400; t += dt) { const w = Math.min(1, t / ramp), a = Math.sin(w * Math.PI / 2) ** 2; for (let i = 0; i < nx; i++) F.pa[i] = PN + a * (pa[i] - PN); step(g, s, dt, F, { n: 0.03 }); }
  const want = (pa[0] - pa[x0]) / (RHO_W * G), got = s.eta[x0] - s.eta[0];
  check('(c) inverse barometer centre minus edge within 2 %', Math.abs(got / want - 1) < 0.02, `model ${got.toFixed(4)} m, exact ${want.toFixed(4)} m`);
}
{ // (d) mass: closed 2-D basin, sloping beach that wets and dries under a swinging wind, Coriolis on
  const nx = 50, ny = 30, z = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = -20 + i * 0.5;
  const g = makeGrid({ lon0: -85, lat0: 29, nx, ny, dlon, dlat: dlon, z }), s = makeState(g, 0), dt = stableDt(g), v0 = volume(g, s);
  const F = { tx: new Float64Array(nx * ny), ty: new Float64Array(nx * ny), pa: null, etaOpen: null };
  let wetted = 0;
  for (let k = 0; k < 6 * 3600 / dt; k++) {
    const a = k * dt / 7200; F.tx.fill(2 * Math.cos(a)); F.ty.fill(2 * Math.sin(a)); step(g, s, dt, F, {});
  }
  for (let k = 0; k < nx * ny; k++) if (g.z[k] > 0 && s.etaMax[k] > g.z[k]) wetted++;
  const rel = Math.abs(volume(g, s) - v0) / v0;
  check('(d) closed basin keeps its volume to 1e-9 while land wets and dries', rel < 1e-9 && wetted > 0, `relative change ${rel.toExponential(2)}, ${wetted} land cells wetted`);
}
{ // vortex pieces: Holland gradient wind peaks near Rmax at the intended speed; the radius fit inverts the profile
  const dp = 9400, vgm = 76, B = hollandB(vgm, dp), f = 7e-5, rm = 20e3;
  let best = 0, rb = 0; for (let r = 2e3; r < 2e5; r += 100) { const v = gradientWind(r, rm, B, dp, f); if (v > best) { best = v; rb = r; } }
  check('Holland: peak gradient wind within 3 % of Vgm, at Rmax within 5 %', Math.abs(best / vgm - 1) < 0.03 && Math.abs(rb / rm - 1) < 0.05, `B ${B.toFixed(2)}, peak ${best.toFixed(1)} m/s at ${(rb / 1e3).toFixed(1)} km`);
  const r34 = 150e3, v34 = 0.9 * gradientWind(r34, rm, B, dp, f), fit = fitRmax(r34, v34, B, dp, f);
  check('Rmax fit recovers the radius that made the isotach', Math.abs(fit / rm - 1) < 0.01, `${(fit / 1e3).toFixed(2)} km vs 20 km`);
  const txt = 'AL992099,            TEST,      2,\n20991010, 1200,  , HU, 29.0N,  86.3W, 125,  934,  150,   80,   40,   90,   80,   40,   20,   40,   40,   20,   10,   20, -999\n20991010, 1730, L, HU, 30.0N,  85.5W, 140,  919,   90,   60,   35,   60,   40,   30,   20,   30,   20,   15,   10,   15,   10\n';
  const T = prepareTrack(parseHurdat2(txt, 'AL992099'));
  check('HURDAT2 parse: west longitude negative, RMW read when given', T[0].lon === -86.3 && T[1].rmw === 10 && T[0].rmw === null && T[1].rmSrc === 'best-track RMW', `${T[0].lon}, rmw ${T[1].rmw}, ${T[0].rmSrc}`);
  const mid = trackAt(T, (T[0].t + T[1].t) / 2);
  check('track interpolates linearly between fixes', Math.abs(mid.lat - 29.5) < 1e-9 && Math.abs(mid.pc - 926.5) < 1e-9);
}
{ // compound ask (5): K1 fed by a regional file equal to a gauge series matches the gauge path bit for bit
  const { CASES, runCase } = await import('../benchmarks/compound/run.mjs');
  const { levelAt } = await import('../src/history.js');
  const { regionalWaterLevel } = await import('../src/waterlevels.js');
  const T0 = Date.parse('2018-10-10T00:00Z'), gauge = { t: [], v: [], station: '0000000', datum: 'NAVD88' };
  for (let m = 0; m <= 240; m += 6) { gauge.t.push(T0 + m * 6e4); gauge.v.push(+(0.3 + 0.6 * Math.sin(Math.PI * m / 480)).toFixed(3)); }
  const file = { source: 'test', model: 'x', track: 'AL992099', grid: 'none', datum: 'NAVD88', t: gauge.t.map(t => new Date(t).toISOString()), v: gauge.v };
  const reg = regionalWaterLevel(JSON.parse(JSON.stringify(file)));
  CASES.K1G = { ...CASES.K1, tide: (t) => levelAt(gauge, T0 + t * 1000) };
  CASES.K1R = { ...CASES.K1, tide: (t) => levelAt(reg, T0 + t * 1000) };
  const a = await runCase('K1G', 'stage'), b = await runCase('K1R', 'stage');
  const same = JSON.stringify(a.series) === JSON.stringify(b.series) && a.peakHead === b.peakHead;
  check('K1 with a regional level file equal to a gauge series matches the gauge path bit for bit', same && JSON.stringify(reg.t) === JSON.stringify(gauge.t) && JSON.stringify(reg.v) === JSON.stringify(gauge.v), `peak head ${a.peakHead} vs ${b.peakHead}, ${a.series.length} samples`);
  delete CASES.K1G; delete CASES.K1R;
}
{ // EXP-2026-415 step 0: the parallel runner gives the serial numbers bit for bit (vortex and hybrid, 1-4 workers)
  const { runStorm, hybridForcing } = await import('../src/regional-surge.js');
  const { runStormParallel } = await import('../src/regional-surge-parallel.js');
  const nx = 90, ny = 70, d = 1 / 24, z = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const sh = i - 0.6 * nx + 4 * Math.sin(j / 7); z[j * nx + i] = sh < 0 ? -Math.min(3000, 20 - 12 * sh) : sh < 6 ? -8 + 2.2 * sh : NaN; }
  const g = makeGrid({ lon0: -86, lat0: 27, nx, ny, dlon: d, dlat: d, z });
  const t0 = Date.parse('2099-09-01T00:00Z'), t1 = t0 + 18 * 3.6e6;
  const T = prepareTrack([0, 6, 12, 18, 24].map((h, k) => ({ t: t0 - 3.6e6 + h * 3.6e6, lat: 27.3 + 0.35 * k, lon: -85.2 + 0.3 * k, vmax: 110 - 5 * k, pc: 950 + 3 * k, rmw: 20, r34: [0, 0, 0, 0], r50: [0, 0, 0, 0], r64: [0, 0, 0, 0] })));
  const bny = 12, bnx = 16, nt = 20, plane = bny * bnx;
  const bg = { t0, dtH: 1, nt, lat0: 26.5, lon0: -86.5, ny: bny, nx: bnx, d: 0.25, u10: new Float32Array(nt * plane), v10: new Float32Array(nt * plane), msl: new Float32Array(nt * plane) };
  for (let q = 0; q < nt * plane; q++) { bg.u10[q] = 6 * Math.sin(q / 17); bg.v10[q] = 8 + 3 * Math.cos(q / 11); bg.msl[q] = 101000 + 300 * Math.sin(q / 29); }
  const dt = stableDt(g), opt = { n: 0.025 };
  const grab = (rows) => (t, st) => rows.push(Float64Array.from(st.eta.subarray(0, nx * ny)));
  const same = (a, b) => a.length === b.length && a.every((v, k) => Object.is(v, b[k]));
  for (const [name, fsp, fn] of [['vortex', { kind: 'vortex' }, undefined], ['hybrid H x1.2 cap 0.003', { kind: 'hybrid', mode: 'H', bg, windScale: 1.2, cdCap: 0.003 }, hybridForcing(g, T, bg, 'H', { windScale: 1.2, cdCap: 0.003 })]]) {
    const rs = [], ser = runStorm(g, T, t0, t1, { dt, sampleS: 3600, onSample: grab(rs), opt, forceFn: fn });
    let ok = true, detail = [];
    for (const W of [1, 3, 4]) {
      const rp = [], par = await runStormParallel(g, T, t0, t1, { dt, sampleS: 3600, onSample: grab(rp), opt, forcing: fsp, workers: W });
      const eq = rs.length === rp.length && rs.every((r, k) => same(r, rp[k])) && same(ser.eta, par.eta) && same(ser.qx, par.qx) && same(ser.qy, par.qy) && same(ser.etaMax, par.etaMax) && same(ser.tMax, par.tMax);
      ok = ok && eq; detail.push(`${W}w ${eq ? 'same' : 'DIFF'}`);
    }
    let mx = 0; for (let k = 0; k < nx * ny; k++) if (g.mask[k] && g.z[k] < -1) mx = Math.max(mx, ser.etaMax[k]);
    check(`parallel runner = serial bit for bit (${name})`, ok && mx > 0.2, `${detail.join(', ')}; sea peak ${mx.toFixed(3)} m, ${rs.length} samples`);
  }
  // EXP-2026-420 arm c: a run resumed from a sample-time state equals the unbroken run bit for bit
  const fsp = { kind: 'hybrid', mode: 'H', bg, windScale: 1.2, cdCap: 0.003 }, snap = (t, st) => ({ t, eta: Float64Array.from(st.eta), qx: Float64Array.from(st.qx), qy: Float64Array.from(st.qy), etaMax: Float64Array.from(st.etaMax), tMax: Float64Array.from(st.tMax) });
  const full = [], cks = [], a = await runStormParallel(g, T, t0, t1, { dt, sampleS: 1800, forceEveryS: 1100, workers: 3, opt, forcing: fsp, onSample: (t, st) => { full.push(Float64Array.from(st.eta.subarray(0, nx * ny))); if (full.length === 15) cks.push(snap(st.t, st)); } });
  const rest = [], b = await runStormParallel(g, T, t0, t1, { dt, sampleS: 1800, forceEveryS: 1100, workers: 3, opt, forcing: fsp, resume: cks[0], onSample: grab(rest) });
  const tail = full.slice(15), eqR = tail.length === rest.length && tail.every((r, k) => same(r, rest[k])) && ['eta', 'qx', 'qy', 'etaMax', 'tMax'].every(k => same(a[k], b[k]));
  check('resumed run = unbroken run bit for bit (hybrid, 3 workers, forcing off the sample grid)', eqR, `resumed at ${(cks[0].t / 3600).toFixed(2)} h, ${rest.length} later samples`);
}
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
