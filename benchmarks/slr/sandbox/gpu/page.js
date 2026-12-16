// EXP-2026-614 (experiments/proposed/EXP-2026-614-slr-stage-edge-gpu.md): sea level's walled tide boxes on the GPU,
// stageEdge off and on, against the CPU on the same scene and options. Browser module; driven by ../stage-edge-gpu.mjs.
// Scenes re-written from the EXP-602 lip box (lip.mjs) and the EXP-600 plain (run.mjs, no drains).
import { GPUSolver } from '../../../../src/solver-gpu.js';
import { CPUSolver } from '../../../../src/solver-cpu.js';

const CRESTS = { S: { Lc: 3, n: 0.03 }, L: { Lc: 60, n: 0.035 } };
const out = { rows: [], log: [] }; window.__out = out;
const log = (s) => { out.log.push(s); console.log(s); };

function lip(H, crest) {
  const { Lc, n } = CRESTS[crest], dx = 1, ny = 3, lake = 12, ramp = 1, drop = 4, pool = 10, nx = Math.round((lake + ramp + Lc + drop + pool) / dx);
  const z = new Float64Array(nx * ny), man = new Float64Array(nx * ny), cr = [];
  for (let i = 0; i < nx; i++) { const x = (i + 0.5) * dx; let zz, nn = 0;
    if (x < lake) zz = -0.5; else if (x < lake + ramp) zz = -0.5 + 0.5 * (x - lake) / ramp; else if (x < lake + ramp + Lc) { zz = 0; nn = n; cr.push(i); }
    else if (x < lake + ramp + Lc + drop) zz = -0.5 * (x - lake - ramp - Lc); else zz = -2;
    for (let j = 0; j < ny; j++) { z[j * nx + i] = zz; man[j * nx + i] = nn; } }
  return { opts: { nx, ny, dx, z, manning: man, bc: { west: 'wall', east: 'outflow', south: 'wall', north: 'wall' }, hdry: 1e-5, hfront: 1e-3, dtDry: 2, stageCells: [0, nx, 2 * nx] },
    depth: (x, y, zz) => (x < lake ? H - zz : 0), H, measure: (h, hu) => { let a = 0, m = 0; for (const i of cr) for (let j = 0; j < ny; j++) { a += hu[j * nx + i]; m++; } return a / m; } };
}
function plain() {
  const NX = 60, NY = 40, DX = 2, SAG = [35, 20], k = (i, j) => j * NX + i;
  const z = new Float64Array(NX * NY);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const x = (i + 0.5) * DX, r = Math.hypot(i - SAG[0], j - SAG[1]) * DX; z[k(i, j)] = Math.min(0.60 + 0.015 * (120 - x), 1.10 + 0.04 * r); }
  return { opts: { nx: NX, ny: NY, dx: DX, z, manning: 0.03, bc: { west: 'wall', east: 'wall', south: 'wall', north: 'wall' }, hdry: 1e-5, hfront: 1e-3, dtDry: 2, stageCells: [k(NX - 1, 20)] },
    depth: () => 0, H: 1.5, measure: (h) => { let v = 0; for (let q = 0; q < h.length; q++) v += h[q]; return v * DX * DX; } };
}
function rest() { // lake at rest against a stage edge: walls on three sides, stage on the west column
  const nx = 20, ny = 6, z = new Float64Array(nx * ny).fill(0); const st = []; for (let j = 0; j < ny; j++) st.push(j * nx);
  return { opts: { nx, ny, dx: 1, z, manning: 0.03, bc: {}, hdry: 1e-5, hfront: 1e-3, stageCells: st }, depth: () => 0.1, H: 0.1,
    measure: (h, hu, hv) => { let m = 0; for (let q = 0; q < h.length; q++) if (h[q] > 1e-4) m = Math.max(m, Math.hypot(hu[q], hv[q]) / h[q]); return m; } };
}

async function gpu(device, sc, T, stageEdge) {
  const g = new GPUSolver(device, { ...sc.opts, ...(sc.extra || {}), stageEdge }); g.setDepth(sc.depth); g.setStage(sc.H);
  const t0 = performance.now(); await g.advance(T); const s = await g.readState(); g.destroy();
  return { v: sc.measure(s.h, s.hu, s.hv), books: s.mass.rel, ms: performance.now() - t0 };
}
function cpu(sc, T) {
  const c = new CPUSolver({ ...sc.opts, ...(sc.extra || {}) }); c.setDepth(sc.depth); c.setStage(sc.H); c.run(T);
  const n = sc.opts.nx * sc.opts.ny, h = new Float64Array(n), hu = new Float64Array(n), hv = new Float64Array(n);
  for (let j = 0; j < sc.opts.ny; j++) for (let i = 0; i < sc.opts.nx; i++) { const q = j * sc.opts.nx + i, m = c.idx(i, j); h[q] = c.h[m]; hu[q] = c.hu[m]; hv[q] = c.hv[m]; }
  return { v: sc.measure(h, hu, hv), books: c.massBalance().rel };
}

(async () => {
  try {
    const params = new URLSearchParams(location.search), T = +(params.get('T') ?? 3600), heads = (params.get('heads') ?? '0.02,0.05,0.1,0.2').split(',').map(Number);
    const adapter = await navigator.gpu?.requestAdapter(); if (!adapter) throw new Error('No WebGPU adapter');
    const info = adapter.info ?? {}; out.adapter = `${info.vendor ?? ''} ${info.architecture ?? ''} ${info.description ?? ''}`.trim(); log('adapter ' + out.adapter);
    const device = await adapter.requestDevice({ requiredLimits: { maxStorageBuffersPerShaderStage: adapter.limits.maxStorageBuffersPerShaderStage } });
    device.addEventListener('uncapturederror', (e) => log('GPU error ' + e.error.message));
    { const sc = rest(), on = await gpu(device, sc, 300, true), off = await gpu(device, sc, 300, false);
      out.rest = { on: on.v, off: off.v }; log(`rest: max|u| on ${on.v.toExponential(2)} off ${off.v.toExponential(2)} m/s`); }
    const cases = [];
    for (const crest of ['S', 'L']) for (const H of heads) cases.push({ name: `lip ${crest} H ${H}`, sc: lip(H, crest), T });
    cases.push({ name: 'plain one-cell tide 1.50 m', sc: plain(), T });
    // reported, not judged (added before the full run): the same with stageHead, the surge option where Core saw stageEdge matter
    for (const H of [0.05, 0.2]) cases.push({ name: `lip S H ${H} + stageHead`, sc: { ...lip(H, 'S'), extra: { stageHead: true } }, T });
    cases.push({ name: 'plain one-cell tide 1.50 m + stageHead', sc: { ...plain(), extra: { stageHead: true } }, T });
    for (const cs of cases) {
      const c = cpu(cs.sc, cs.T), off = await gpu(device, cs.sc, cs.T, false), on = await gpu(device, cs.sc, cs.T, true);
      const r = { name: cs.name, T: cs.T, cpu: c.v, cpuBooks: c.books, off: off.v, on: on.v, offRatio: off.v / c.v, onRatio: on.v / c.v, offBooks: off.books, onBooks: on.books, gpuMs: off.ms + on.ms };
      out.rows.push(r);
      log(`${cs.name}: CPU ${c.v.toPrecision(6)}  GPU off ${off.v.toPrecision(6)} (${r.offRatio.toFixed(4)})  on ${on.v.toPrecision(6)} (${r.onRatio.toFixed(4)})  books off ${off.books.toExponential(1)} on ${on.books.toExponential(1)}  ${(r.gpuMs / 1000).toFixed(0)} s`);
    }
    out.done = true;
  } catch (e) { out.error = String(e.stack || e); log('ERROR ' + out.error); out.done = true; }
})();
