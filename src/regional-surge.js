// Regional storm-surge solve (storm surge thread, cycle 2, EXP-2026-411/412).
//
// Provenance: written fresh for FloodSim, 12 Dec 2026. A coarse (~1 km) depth-averaged shallow-water solve on a
// regular longitude/latitude grid over the continental shelf, driven by a parametric hurricane's wind and pressure.
// Its water level at the coast becomes the 1 m box's edge level (coast block, tCoastSrc 'regional'), so our own model
// sets the sea level for a storm instead of the nearest tide gauge.
//
// Numerics: the local inertial form (Bates, Horritt & Fewtrell 2010, the LISFLOOD-FP "ACC" scheme) extended with
// Coriolis, surface wind stress and the atmospheric pressure gradient: discharge per unit width q on cell faces,
// semi-implicit Manning friction, water level at cell centres, flux-form continuity (exact mass to rounding), wet/dry
// by face depth, and an outflow limiter that keeps every cell's depth >= 0. Momentum advection is left out (as in the
// local inertial form). Open sides: Flather radiation towards the inverse-barometer level.
//
// Parametric vortex: Holland (1980) pressure and gradient-wind profiles; the surface-wind recipe is the one frozen in
// experiments/proposed/EXP-2026-412 (boundary-layer factor 0.9, inflow 20 deg, translation 0.6 x Vt rotated 20 deg
// to the left of motion after Lin & Chavas 2012, 1-min to 10-min factor 0.893, Garratt 1977 drag capped at 0.0025).

export const G = 9.81, RHO_W = 1025, RHO_A = 1.15, R_EARTH = 6371e3, OMEGA = 7.2921e-5, PN = 101300;
const KT = 0.514444, NM = 1852, D2R = Math.PI / 180;

// ---------- grid ----------
// z: bed elevation (m, positive up, NAVD88); NaN or >= wall = land wall (never wets).
export function makeGrid({ lon0, lat0, nx, ny, dlon, dlat, z, wall = 50 }) {
  const n = nx * ny, zz = new Float64Array(n), mask = new Uint8Array(n);
  for (let k = 0; k < n; k++) { const v = z[k]; mask[k] = Number.isFinite(v) && v < wall ? 1 : 0; zz[k] = mask[k] ? v : wall; }
  const dy = R_EARTH * dlat * D2R, dxRow = new Float64Array(ny), dxEdge = new Float64Array(ny + 1), f = new Float64Array(ny), lat = new Float64Array(ny);
  for (let j = 0; j < ny; j++) { lat[j] = lat0 + (j + 0.5) * dlat; dxRow[j] = R_EARTH * Math.cos(lat[j] * D2R) * dlon * D2R; f[j] = 2 * OMEGA * Math.sin(lat[j] * D2R); }
  for (let j = 0; j <= ny; j++) dxEdge[j] = R_EARTH * Math.cos((lat0 + j * dlat) * D2R) * dlon * D2R;
  const lon = new Float64Array(nx); for (let i = 0; i < nx; i++) lon[i] = lon0 + (i + 0.5) * dlon;
  return { lon0, lat0, nx, ny, dlon, dlat, z: zz, mask, dy, dxRow, dxEdge, f, lat, lon };
}

// ---------- state ----------
export function makeState(g, eta0 = 0) {
  const n = g.nx * g.ny, eta = new Float64Array(n);
  for (let k = 0; k < n; k++) eta[k] = g.mask[k] ? Math.max(eta0, g.z[k]) : g.z[k];
  return { eta, qx: new Float64Array((g.nx + 1) * g.ny), qy: new Float64Array(g.nx * (g.ny + 1)), t: 0,
    etaMax: Float64Array.from(eta), tMax: new Float64Array(n).fill(NaN) };
}

export function volume(g, s) {
  let v = 0;
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) { const k = j * g.nx + i; if (g.mask[k]) v += (s.eta[k] - g.z[k]) * g.dxRow[j] * g.dy; }
  return v;
}

export function stableDt(g, cfl = 0.7, hFloor = 1) {
  let hmax = hFloor; for (let k = 0; k < g.z.length; k++) if (g.mask[k]) hmax = Math.max(hmax, -g.z[k] + 3);
  let dxmin = Infinity; for (let j = 0; j < g.ny; j++) dxmin = Math.min(dxmin, g.dxRow[j], g.dy);
  return cfl * dxmin / Math.sqrt(G * hmax);
}

// ---------- one time step ----------
// forcing: { tx, ty (N/m2 at cells), pa (Pa at cells), etaOpen (m at cells, open-side level) } or null.
// opt: { n: Manning, hmin: face depth below which a face is dry, open: { W, E, S, N } booleans }
export function step(g, s, dt, forcing, opt = {}) {
  stepX(g, s, dt, forcing, opt, 0, g.ny);
  stepY(g, s, dt, forcing, opt, 0, g.ny);
  stepLimit(g, s, dt, forcing, opt, 0, g.ny);
  stepContinuity(g, s, dt, 0, g.ny);
  s.t += dt;
}

// The step in four phases over rows [j0, j1). Run in this order with every row finished before the next phase starts,
// they give the same numbers whatever the bands (each face is written by one band; the limiter scales a face only from
// its donor cell, and the receiver reads only its own outflows). runStormParallel relies on this.
export function stepX(g, s, dt, forcing, opt, j0, j1) {
  const { nx, z, mask, dxRow, f } = g, { eta, qx, qy } = s;
  const n2 = (opt.n ?? 0.022) ** 2, hmin = opt.hmin ?? 0.01;
  const tx = forcing?.tx, pa = forcing?.pa;
  // x faces: face (i, j) sits between cells i-1 and i, i = 0..nx
  for (let j = j0; j < j1; j++) {
    const row = j * nx, fr = f[j];
    for (let i = 1; i < nx; i++) {
      const kL = row + i - 1, kR = kL + 1, fi = j * (nx + 1) + i;
      if (!mask[kL] || !mask[kR]) { qx[fi] = 0; continue; }
      const h = Math.max(eta[kL], eta[kR]) - Math.max(z[kL], z[kR]);
      if (h <= hmin) { qx[fi] = 0; continue; }
      const dx = 0.5 * (dxRow[j] + dxRow[j]);
      // Coriolis: mean qy at the four surrounding y faces
      const qyb = 0.25 * (qy[j * nx + i - 1] + qy[j * nx + i] + qy[(j + 1) * nx + i - 1] + qy[(j + 1) * nx + i]);
      let acc = -G * h * (eta[kR] - eta[kL]) / dx + fr * qyb;
      if (pa) acc -= h * (pa[kR] - pa[kL]) / (RHO_W * dx);
      if (tx) acc += 0.5 * (tx[kL] + tx[kR]) / RHO_W;
      const q0 = qx[fi];
      qx[fi] = (q0 + dt * acc) / (1 + dt * G * n2 * Math.abs(q0) / (h * h * Math.cbrt(h)));
    }
  }
}

export function stepY(g, s, dt, forcing, opt, j0, j1) {
  const { nx, z, mask, dy, f } = g, { eta, qx, qy } = s;
  const n2 = (opt.n ?? 0.022) ** 2, hmin = opt.hmin ?? 0.01;
  const ty = forcing?.ty, pa = forcing?.pa;
  // y faces: face (i, j) sits between rows j-1 and j, j = 1..ny-1 (face j belongs to the band holding row j)
  for (let j = Math.max(1, j0); j < j1; j++) {
    const fr = 0.5 * (f[j - 1] + f[j]);
    for (let i = 0; i < nx; i++) {
      const kS = (j - 1) * nx + i, kN = kS + nx, fi = j * nx + i;
      if (!mask[kS] || !mask[kN]) { qy[fi] = 0; continue; }
      const h = Math.max(eta[kS], eta[kN]) - Math.max(z[kS], z[kN]);
      if (h <= hmin) { qy[fi] = 0; continue; }
      const qxb = 0.25 * (qx[(j - 1) * (nx + 1) + i] + qx[(j - 1) * (nx + 1) + i + 1] + qx[j * (nx + 1) + i] + qx[j * (nx + 1) + i + 1]);
      let acc = -G * h * (eta[kN] - eta[kS]) / dy - fr * qxb;
      if (pa) acc -= h * (pa[kN] - pa[kS]) / (RHO_W * dy);
      if (ty) acc += 0.5 * (ty[kS] + ty[kN]) / RHO_W;
      const q0 = qy[fi];
      qy[fi] = (q0 + dt * acc) / (1 + dt * G * n2 * Math.abs(q0) / (h * h * Math.cbrt(h)));
    }
  }
}

export function stepLimit(g, s, dt, forcing, opt, j0, j1) {
  const { nx, ny, z, mask, dy, dxRow, dxEdge } = g, { eta, qx, qy } = s;
  const hmin = opt.hmin ?? 0.01, open = opt.open ?? {};
  const etaO = forcing?.etaOpen;
  // open sides: Flather towards the inverse-barometer level (outward discharge = sqrt(g h) (eta - etaExt) h / h)
  const fl = (k) => { const h = eta[k] - z[k]; return h > hmin ? Math.sqrt(G * h) * (eta[k] - (etaO ? etaO[k] : 0)) : 0; };
  for (let j = j0; j < j1; j++) {
    const kW = j * nx, kE = j * nx + nx - 1;
    qx[j * (nx + 1)] = open.W && mask[kW] ? -fl(kW) : 0;
    qx[j * (nx + 1) + nx] = open.E && mask[kE] ? fl(kE) : 0;
  }
  if (j0 === 0) for (let i = 0; i < nx; i++) { const kS = i; qy[i] = open.S && mask[kS] ? -fl(kS) : 0; }
  if (j1 === ny) for (let i = 0; i < nx; i++) { const kN = (ny - 1) * nx + i; qy[ny * nx + i] = open.N && mask[kN] ? fl(kN) : 0; }
  // outflow limiter: no cell gives more water than it holds
  for (let j = j0; j < j1; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i; if (!mask[k]) continue;
      const fw = j * (nx + 1) + i, fe = fw + 1, fs = j * nx + i, fn = (j + 1) * nx + i;
      const out = (Math.max(0, -qx[fw]) + Math.max(0, qx[fe])) * dy + Math.max(0, -qy[fs]) * dxEdge[j] + Math.max(0, qy[fn]) * dxEdge[j + 1];
      const have = (eta[k] - z[k]) * dxRow[j] * dy;
      if (out * dt > have && out > 0) {
        const r = Math.max(0, have) / (out * dt);
        if (qx[fw] < 0) qx[fw] *= r; if (qx[fe] > 0) qx[fe] *= r; if (qy[fs] < 0) qy[fs] *= r; if (qy[fn] > 0) qy[fn] *= r;
      }
    }
  }
}

// continuity (s.t is the time at the start of this step)
export function stepContinuity(g, s, dt, j0, j1) {
  const { nx, z, mask, dy, dxRow, dxEdge } = g, { eta, qx, qy } = s;
  for (let j = j0; j < j1; j++) {
    const A = dxRow[j] * dy;
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i; if (!mask[k]) continue;
      const fw = j * (nx + 1) + i;
      const div = (qx[fw + 1] - qx[fw]) * dy + qy[(j + 1) * nx + i] * dxEdge[j + 1] - qy[j * nx + i] * dxEdge[j];
      let e = eta[k] - dt * div / A;
      if (e < z[k]) e = z[k];
      eta[k] = e;
      if (e - z[k] > 0.05 && e > s.etaMax[k]) { s.etaMax[k] = e; s.tMax[k] = s.t + dt; }
    }
  }
}

// ---------- parametric hurricane ----------
// Best track: [{ t (ms UTC), lat, lon, vmax (kt, 1-min 10 m), pc (hPa), rmw (nm or null), r34/r50/r64: [NE,SE,SW,NW] nm }]
export function hollandB(vgm, dp) { return Math.min(2.5, Math.max(1, RHO_A * Math.E * vgm * vgm / dp)); }
export function gradientWind(r, rm, B, dp, f) {
  const a = Math.pow(rm / r, B);
  return Math.sqrt(a * B * dp / RHO_A * Math.exp(-a) + (r * f / 2) ** 2) - r * Math.abs(f) / 2;
}
// Rmax (m) such that the symmetric surface wind 0.9 Vg(r_iso) equals the isotach speed; null if no root.
export function fitRmax(rIso, vIso, B, dp, f) {
  const fn = (rm) => 0.9 * gradientWind(rIso, rm, B, dp, f) - vIso;
  let lo = 3e3, hi = rIso * 0.98;
  if (fn(lo) > 0 || fn(hi) < 0) { if (fn(hi) < 0) return null; return lo; }
  for (let it = 0; it < 60; it++) { const m = 0.5 * (lo + hi); if (fn(m) < 0) lo = m; else hi = m; }
  return 0.5 * (lo + hi);
}
const meanRad = (a) => { const v = (a ?? []).filter(x => x > 0); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0; };

// Translation velocity (m/s, east and north) at each fix from its neighbours.
export function prepareTrack(track) {
  const T = track.map(p => ({ ...p }));
  for (let k = 0; k < T.length; k++) {
    const a = T[Math.max(0, k - 1)], b = T[Math.min(T.length - 1, k + 1)], dt = (b.t - a.t) / 1000;
    const ue = dt > 0 ? (b.lon - a.lon) * D2R * R_EARTH * Math.cos(0.5 * (a.lat + b.lat) * D2R) / dt : 0;
    const vn = dt > 0 ? (b.lat - a.lat) * D2R * R_EARTH / dt : 0;
    const p = T[k]; p.ue = ue; p.vn = vn; p.vt = Math.hypot(ue, vn);
    p.dp = Math.max(100, PN - p.pc * 100);
    const vs = Math.max(10, p.vmax * KT - 0.6 * p.vt), vgm = vs / 0.9;
    p.B = hollandB(vgm, p.dp);
    const f = 2 * OMEGA * Math.sin(p.lat * D2R);
    let rm = p.rmw > 0 ? p.rmw * NM : null, src = rm ? 'best-track RMW' : null;
    for (const [key, kt] of [['r64', 64], ['r50', 50], ['r34', 34]]) {
      if (rm) break;
      const r = meanRad(p[key]); if (r > 0 && p.vmax > kt) { rm = fitRmax(r * NM, kt * KT, p.B, p.dp, f); src = rm ? `fit to mean ${kt}-kt radius` : null; }
    }
    if (!rm) { rm = 46.4e3 * Math.exp(-0.0155 * vgm + 0.0169 * p.lat); src = 'Willoughby-Rahn 2004 (no radii)'; }
    p.rm = rm; p.rmSrc = src;
  }
  return T;
}
export function trackAt(T, t) {
  if (t <= T[0].t) return T[0]; if (t >= T[T.length - 1].t) return T[T.length - 1];
  let k = 0; while (T[k + 1].t < t) k++;
  const a = T[k], b = T[k + 1], w = (t - a.t) / (b.t - a.t), L = (x, y) => x + w * (y - x);
  return { t, lat: L(a.lat, b.lat), lon: L(a.lon, b.lon), dp: L(a.dp, b.dp), B: L(a.B, b.B), rm: L(a.rm, b.rm), ue: L(a.ue, b.ue), vn: L(a.vn, b.vn), vmax: L(a.vmax, b.vmax), pc: L(a.pc, b.pc) };
}
export function garrattCd(w10, cap = 0.0025) { return Math.min(cap, (0.75 + 0.067 * w10) * 1e-3); }

// Wind stress (N/m2), surface pressure (Pa) and inverse-barometer level (m) on every cell at time t.
// j0, j1: rows to fill (default all; the parallel runner gives each worker its band). cdCap: drag cap (EXP-415 b).
export function vortexForcing(g, T, t, out, j0 = 0, j1 = g.ny, cdCap = 0.0025) {
  const p = trackAt(T, t), { nx, ny } = g, inflow = 20 * D2R, ca = Math.cos(inflow), sa = Math.sin(inflow);
  const rot = 20 * D2R, tue = 0.6 * (p.ue * Math.cos(rot) - p.vn * Math.sin(rot)), tvn = 0.6 * (p.ue * Math.sin(rot) + p.vn * Math.cos(rot));
  const clat = Math.cos(p.lat * D2R);
  for (let j = j0; j < j1; j++) {
    const yy = (g.lat[j] - p.lat) * D2R * R_EARTH, f = g.f[j];
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i, xx = (g.lon[i] - p.lon) * D2R * R_EARTH * clat, r = Math.max(1, Math.hypot(xx, yy));
      const P = p.pc * 100 + p.dp * Math.exp(-Math.pow(p.rm / r, p.B));
      out.pa[k] = P; out.etaOpen[k] = (PN - P) / (RHO_W * G);
      const vs = 0.9 * gradientWind(r, p.rm, p.B, p.dp, f);
      // counter-clockwise tangent (-y, x)/r turned 20 deg inward (towards -x/r, -y/r)
      const tx_ = -yy / r, ty_ = xx / r, rx = -xx / r, ry = -yy / r;
      let we = vs * (ca * tx_ + sa * rx) + tue, wn = vs * (ca * ty_ + sa * ry) + tvn;
      we *= 0.893; wn *= 0.893;
      const w = Math.hypot(we, wn), cd = garrattCd(w, cdCap);
      out.tx[k] = RHO_A * cd * w * we; out.ty[k] = RHO_A * cd * w * wn;
      if (out.we) { out.we[k] = we; out.wn[k] = wn; out.r[k] = r; }
    }
  }
  return p;
}

// Run from t0 to t1 (ms). onSample(t, state) every sampleS seconds. Returns the state.
export function runStorm(g, T, t0, t1, { dt = stableDt(g), forceEveryS = 60, sampleS = 600, onSample, onProgress, opt = {}, eta0 = 0, forceFn } = {}) {
  let nStep = 0;
  const s = makeState(g, eta0), n = g.nx * g.ny;
  const F = { tx: new Float64Array(n), ty: new Float64Array(n), pa: new Float64Array(n), etaOpen: new Float64Array(n) };
  const o = { open: { W: true, E: true, S: true, N: true }, ...opt };
  let nextF = 0, nextS = 0;
  s.t = 0; const dur = (t1 - t0) / 1000;
  while (s.t < dur - 1e-9) {
    if (s.t >= nextF) { (forceFn ?? ((t, out) => vortexForcing(g, T, t, out)))(t0 + s.t * 1000, F); nextF += forceEveryS; }
    if (onSample && s.t >= nextS) { onSample(t0 + s.t * 1000, s); nextS += sampleS; }
    step(g, s, Math.min(dt, dur - s.t), F, o);
    if (onProgress && (++nStep % 2000 === 0)) onProgress(s.t / dur);
  }
  if (onSample) onSample(t0 + s.t * 1000, s);
  return s;
}

// HURDAT2 text -> best-track records for one storm id (e.g. 'AL142018').
export function parseHurdat2(text, id) {
  const lines = text.split(/\r?\n/); let k = lines.findIndex(l => l.startsWith(id));
  if (k < 0) throw new Error(`${id} not in HURDAT2`);
  const n = +lines[k].split(',')[2], out = [];
  const ll = (s) => { const v = parseFloat(s); return /[SW]$/.test(s.trim()) ? -v : v; };
  for (let m = 1; m <= n; m++) {
    const c = lines[k + m].split(',').map(x => x.trim());
    const d = c[0], hh = c[1].padStart(4, '0');
    const rad = (a) => [0, 1, 2, 3].map(q => Math.max(0, +c[a + q]));
    out.push({ t: Date.parse(`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T${hh.slice(0, 2)}:${hh.slice(2)}Z`), rec: c[2], status: c[3], lat: ll(c[4]), lon: ll(c[5]),
      vmax: +c[6], pc: +c[7], r34: rad(8), r50: rad(12), r64: rad(16), rmw: c[20] !== undefined && +c[20] > 0 ? +c[20] : null });
  }
  return out;
}

// ---------- large-scale background (EXP-2026-414) ----------
// bg: { t0 (ms), dtH, nt, lat0, lon0, ny, nx, d, u10, v10, msl: Float32Array [t][lat][lon], lat ascending }.
// ERA5 10 m winds are taken as 10-min winds. Returns a forcing function (t, out) for runStorm.
// mode 'E' background only, 'V' vortex only, 'H' vortex weight w(r) = 1 at r <= r1 * Rmax, 0 at r >= r2 * Rmax.
// blendDx (m) turns on EXP-418's resolution-aware blend (see below).
// windScale multiplies the background (ERA5) 10 m wind only; cdCap is the drag cap (EXP-415 a, b). The returned
// function takes optional rows (j0, j1) so the parallel runner can fill one band per worker. If out carries ue, vn
// and wv arrays it also gets the blended 10 m wind (m/s, east and north) and the vortex weight (EXP-2026-421).
// landZ0 (EXP-2026-422, off by default): Float32Array [12][ny*nx], effective upwind land roughness (m) for wind FROM
// 0, 30, ..., 330 deg (benchmarks/surge/regional/build-land-z0.py). The blended wind is reduced as in ADCIRC (user guide,
// wind stress): f = (z0l/z0m)^0.0706 ln(10/z0l)/ln(10/z0m), z0m = 0.018 Cd |W|^2 / g, f in [0, 1], linear between bins;
// the wind is never increased or turned; stress then comes from the reduced wind. landZ0Part 'all' (EXP-422) reduces
// the blended wind; 'vortex' (EXP-423) reduces only the vortex wind before the blend (ERA5 already carries land).
export function landFactor(z0l, sp, cdCap = 0.0025) {
  const z0m = 0.018 * garrattCd(sp, cdCap) * sp * sp / G;
  if (!(z0l > z0m) || sp <= 0) return 1;
  const f = Math.pow(z0l / z0m, 0.0706) * Math.log(10 / z0l) / Math.log(10 / z0m);
  return Math.min(1, Math.max(0, f));
}
export function hybridForcing(g, T, bg, mode = 'H', { r1 = 3, r2 = 10, windScale = 1, cdCap = 0.0025, blendDx = 0, landZ0 = null, landZ0Part = 'all' } = {}) {
  const n = g.nx * g.ny, i0 = new Int32Array(n), j0 = new Int32Array(n), wx = new Float64Array(n), wy = new Float64Array(n);
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const k = j * g.nx + i, fx = (g.lon[i] - bg.lon0) / bg.d, fy = (g.lat[j] - bg.lat0) / bg.d;
    i0[k] = Math.min(bg.nx - 2, Math.max(0, Math.floor(fx))); j0[k] = Math.min(bg.ny - 2, Math.max(0, Math.floor(fy)));
    wx[k] = Math.min(1, Math.max(0, fx - i0[k])); wy[k] = Math.min(1, Math.max(0, fy - j0[k]));
  }
  const V = { tx: new Float64Array(n), ty: new Float64Array(n), pa: new Float64Array(n), etaOpen: new Float64Array(n), we: new Float64Array(n), wn: new Float64Array(n), r: new Float64Array(n) };
  const tFirst = T[0].t, tLast = T[T.length - 1].t, plane = bg.ny * bg.nx;
  const sample = (arr, ti, k) => { const b = ti * plane + j0[k] * bg.nx + i0[k], a = wx[k], c = wy[k];
    return (1 - c) * ((1 - a) * arr[b] + a * arr[b + 1]) + c * ((1 - a) * arr[b + bg.nx] + a * arr[b + bg.nx + 1]); };
  return (t, out, jA = 0, jB = g.ny) => {
    const hasV = mode !== 'E' && t >= tFirst && t <= tLast;
    let rm = 0;
    if (hasV) { const p = vortexForcing(g, T, t, V, jA, jB, cdCap); rm = p.rm; }
    // EXP-2026-418 rule R: scale the vortex weight by how narrow the core is on the background grid (blendDx, m):
    // s = 1 for Rmax <= blendDx, 0 for Rmax >= 4 blendDx, linear between. blendDx = 0 keeps the EXP-414 blend.
    const sR = blendDx > 0 && hasV ? Math.min(1, Math.max(0, (4 * blendDx - rm) / (3 * blendDx))) : 1;
    const ft = Math.min(bg.nt - 1.000001, Math.max(0, (t - bg.t0) / 3.6e6 / bg.dtH)), ta = Math.floor(ft), tw = ft - ta;
    for (let k = jA * g.nx, kEnd = jB * g.nx; k < kEnd; k++) {
      let w = 0;
      if (hasV) { const rr = V.r[k] / rm; w = mode === 'V' ? 1 : rr <= r1 ? 1 : rr >= r2 ? 0 : (r2 - rr) / (r2 - r1); if (mode === 'H') w *= sR; }
      let ue = 0, vn = 0, P = PN;
      if (mode !== 'V' || !hasV) {
        ue = (1 - tw) * sample(bg.u10, ta, k) + tw * sample(bg.u10, ta + 1, k);
        vn = (1 - tw) * sample(bg.v10, ta, k) + tw * sample(bg.v10, ta + 1, k);
        P = (1 - tw) * sample(bg.msl, ta, k) + tw * sample(bg.msl, ta + 1, k);
        if (windScale !== 1) { ue *= windScale; vn *= windScale; }
      }
      if (mode === 'V' && !hasV) { ue = 0; vn = 0; P = PN; }
      let vwe = hasV ? V.we[k] : 0, vwn = hasV ? V.wn[k] : 0;
      if (landZ0 && landZ0Part === 'vortex' && w > 0) {
        const sv = Math.hypot(vwe, vwn);
        if (sv > 0) {
          const from = (Math.atan2(-vwe, -vwn) * 180 / Math.PI + 360) % 360, fb = from / 30, b0 = Math.floor(fb) % 12, b1 = (b0 + 1) % 12, a = fb - Math.floor(fb);
          const fr = landFactor((1 - a) * landZ0[b0 * n + k] + a * landZ0[b1 * n + k], sv, cdCap); vwe *= fr; vwn *= fr;
        }
      }
      if (w > 0) { ue = w * vwe + (1 - w) * ue; vn = w * vwn + (1 - w) * vn; P = w * V.pa[k] + (1 - w) * P; }
      if (landZ0 && landZ0Part === 'all') {
        const sp0 = Math.hypot(ue, vn);
        if (sp0 > 0) {
          const from = (Math.atan2(-ue, -vn) * 180 / Math.PI + 360) % 360, fb = from / 30, b0 = Math.floor(fb) % 12, b1 = (b0 + 1) % 12, a = fb - Math.floor(fb);
          const fr = landFactor((1 - a) * landZ0[b0 * n + k] + a * landZ0[b1 * n + k], sp0, cdCap);
          ue *= fr; vn *= fr;
        }
      }
      const sp = Math.hypot(ue, vn), cd = garrattCd(sp, cdCap);
      out.tx[k] = RHO_A * cd * sp * ue; out.ty[k] = RHO_A * cd * sp * vn; out.pa[k] = P; out.etaOpen[k] = (PN - P) / (RHO_W * G);
      if (out.ue) { out.ue[k] = ue; out.vn[k] = vn; out.wv[k] = w; } // EXP-2026-421: blended 10 m wind read-out (stress unchanged)
    }
  };
}
