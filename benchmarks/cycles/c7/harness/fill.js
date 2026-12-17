// River cycle c7 (EXP-2026-126 / -128): a synthetic steady-flow fill on the GPU solver, run in a browser page (cloud:
// Chromium + SwiftShader WebGPU). No data: a 2 m channel and floodplain, constant inflow over the west entry cells through
// InflowLinks + LinkHub (2 s exchanges, as app/map.js warmUp), the east channel end held at a stage. Exports the cases
// the two experiments need; harness.html loads it and run.mjs drives it.
import { GPUSolver } from '../../../../src/solver-gpu.js';
import { LinkHub } from '../../../../src/links.js';
import { InflowLinks } from '../../../../src/inflow.js';
import * as CK from '../../../../src/checkpoint.js';
import { fillBatchK } from '../../../../src/steady.js';

export function grid({ nx = 300, ny = 120, dx = 2 } = {}) {
  const z = new Float32Array(nx * ny), n = new Float32Array(nx * ny), j0 = (ny >> 1) - 5, j1 = j0 + 9; // channel: 10 cells (20 m)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, down = 0.001 * (nx - i) * dx, ch = j >= j0 && j <= j1;
    z[k] = 10 + down + (ch ? -3 : 0.002 * Math.abs(j - (ny >> 1)) * dx); n[k] = ch ? 0.035 : 0.06;
  }
  const entry = [], stage = [];
  for (let j = j0; j <= j1; j++) { entry.push(j * nx + 1); stage.push(j * nx + nx - 1); }
  return { nx, ny, dx, z, n, entry, stage, j0, j1, stageLevel: 10 + 0.001 * dx + -3 + 2.0 };
}

export async function device() { const a = await navigator.gpu.requestAdapter(); return a.requestDevice({ requiredLimits: { maxStorageBuffersPerShaderStage: a.limits.maxStorageBuffersPerShaderStage } }); }

export function build(dev, G, q = 25) {
  const s = new GPUSolver(dev, { nx: G.nx, ny: G.ny, dx: G.dx, z: G.z, manning: G.n, inlets: G.entry, stageCells: G.stage,
    bc: { west: 'wall', east: 'outflow', south: 'wall', north: 'wall' }, hdry: 1e-5, hfront: 1e-3, dtDry: 2 });
  s.setStage(G.stageLevel);
  const lvl = G.stageLevel; s.setDepth((x, y) => { const i = Math.min(G.nx - 1, Math.floor(x / G.dx)), j = Math.min(G.ny - 1, Math.floor(y / G.dx)); return Math.max(0, lvl - G.z[j * G.nx + i]); });
  const links = new InflowLinks([{ cells: G.entry, flow: () => q }]), hub = new LinkHub(s, [links], 2);
  return { s, links, hub };
}

/** Advance as warmUp's to(): 2 s at a time with an exchange each; sized = the fill switch (fillBatchK), else K = 64. */
export async function fillTo(r, T1, sized) {
  const { s, hub } = r; const c = r.count ??= { dispatched: 0, advances: 0 };
  if (!s._counted) { const enc = s.encodeSteps.bind(s); s.encodeSteps = (pass, K) => { c.dispatched += K; return enc(pass, K); }; s._counted = true; }
  while (s.t < T1 - 1e-6) {
    const tgt = Math.min(T1, hub.tNext), K = sized ? fillBatchK(tgt - s.t, s.dtAvg) : 64;
    await s.advance(tgt, K); c.advances++;
    if (s.t >= hub.tNext - 1e-6) await hub.exchange();
  }
  return { ...c };
}

const SKIP_BUF = new Set(['DT']); // DT holds [last dt, t, -, steps]: compared separately (t), steps differs by design
export async function snap(s) { return CK.gpuSnapshot(s); }
export function diff(a, b, skip = SKIP_BUF) {
  const out = {};
  for (const k of Object.keys(a)) { if (skip.has(k)) continue; const x = a[k], y = b[k]; let d = 0; if (!y || x.length !== y.length) { out[k] = 'size'; continue; } for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) d++; if (d) out[k] = d; }
  return out;
}
export { CK };
