// Regional storm-surge solve on several CPU cores (storm surge thread, cycle 3, EXP-2026-415 step 0).
//
// Provenance: written fresh for FloodSim, 16 Dec 2026. Same numbers as runStorm in regional-surge.js, to the last bit:
// the grid is cut into row bands, one worker thread per band, and the four phases of a step (x faces, y faces, open
// sides + outflow limiter, continuity) are separated by barriers. Each face is written by exactly one band and the
// limiter only scales a face from its donor cell, so the order of bands cannot change any value (see stepX..). The
// time loop (forcing every forceEveryS, samples every sampleS, dt = min(dt, dur - t)) is the one in runStorm, run
// identically in every worker.
//
// forcing spec (plain data, since functions cannot cross threads):
//   { kind: 'vortex', cdCap }                                   vortexForcing (EXP-412 recipe)
//   { kind: 'hybrid', mode: 'E'|'V'|'H', bg, r1, r2, windScale, cdCap, blendDx, landZ0 }   hybridForcing (EXP-414 recipe; landZ0 EXP-422)
//
// Resume (EXP-2026-420 arm c, 17 Dec 2026): `resume = { t, eta, qx, qy, etaMax, tMax }` restarts from a state that
// onSample saw at sample time t (seconds from t0). Every party walks the same schedule and skips each event before t,
// and the sample at t itself (already seen); the forcing is rebuilt once from the last forcing time before t (forcing
// is a pure function of time). The result equals an unbroken run to the last bit (tests/run-regional-surge-tests.mjs).
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { makeState, stableDt, stepX, stepY, stepLimit, stepContinuity, vortexForcing, hybridForcing } from './regional-surge.js';
import { availableParallelism } from 'node:os';

const shared = (Ctor, src) => { const a = new Ctor(new SharedArrayBuffer(src.length * Ctor.BYTES_PER_ELEMENT)); a.set(src); return a; };

// barrier for `n` parties on slots [base, base+1] of an Int32Array (count, generation)
function barrier(B, base, n) {
  const gen = Atomics.load(B, base + 1);
  if (Atomics.add(B, base, 1) === n - 1) { Atomics.store(B, base, 0); Atomics.add(B, base + 1, 1); Atomics.notify(B, base + 1); return; }
  for (let spin = 0; spin < 2000; spin++) if (Atomics.load(B, base + 1) !== gen) return;
  while (Atomics.load(B, base + 1) === gen) Atomics.wait(B, base + 1, gen, 50);
}

// the schedule every party follows: yields { kind: 'force'|'sample'|'step', t, dt }
function* schedule(dur, dt, forceEveryS, sampleS, wantSamples) {
  let t = 0, nextF = 0, nextS = 0;
  while (t < dur - 1e-9) {
    if (t >= nextF) { yield { kind: 'force', t }; nextF += forceEveryS; }
    if (wantSamples && t >= nextS) { yield { kind: 'sample', t }; nextS += sampleS; }
    const d = Math.min(dt, dur - t);
    yield { kind: 'step', t, dt: d };
    t += d;
  }
  if (wantSamples) yield { kind: 'sample', t };
}

export async function runStormParallel(g, T, t0, t1, { dt = stableDt(g), forceEveryS = 60, sampleS = 600, onSample, onProgress, opt = {}, eta0 = 0, forcing = { kind: 'vortex' }, workers = Math.min(availableParallelism(), 8), resume = null } = {}) {
  const n = g.nx * g.ny, s0 = makeState(g, eta0);
  if (resume) for (const k of ['eta', 'qx', 'qy', 'etaMax', 'tMax']) s0[k].set(resume[k]);
  const tR = resume ? resume.t : -1;
  const S = { eta: shared(Float64Array, s0.eta), qx: shared(Float64Array, s0.qx), qy: shared(Float64Array, s0.qy), etaMax: shared(Float64Array, s0.etaMax), tMax: shared(Float64Array, s0.tMax) };
  const F = { tx: shared(Float64Array, new Float64Array(n)), ty: shared(Float64Array, new Float64Array(n)), pa: shared(Float64Array, new Float64Array(n)), etaOpen: shared(Float64Array, new Float64Array(n)) };
  const gridS = { ...g, z: shared(Float64Array, g.z), mask: shared(Uint8Array, g.mask) };
  const fs = { ...forcing };
  if (fs.landZ0) fs.landZ0 = shared(Float32Array, fs.landZ0);
  if (fs.bg) fs.bg = { ...fs.bg, u10: shared(Float32Array, fs.bg.u10), v10: shared(Float32Array, fs.bg.v10), msl: shared(Float32Array, fs.bg.msl) };
  const B = new Int32Array(new SharedArrayBuffer(16));
  const W = Math.max(1, Math.min(workers, g.ny)), bands = [];
  for (let w = 0; w < W; w++) bands.push([Math.round(w * g.ny / W), Math.round((w + 1) * g.ny / W)]);
  const o = { open: { W: true, E: true, S: true, N: true }, ...opt };
  const dur = (t1 - t0) / 1000, wantSamples = !!onSample;
  const ws = bands.map(([j0, j1], w) => new Worker(new URL(import.meta.url), { workerData: { g: gridS, T, t0, dur, dt, forceEveryS, sampleS, wantSamples, opt: o, S, F, fs, B, W, j0, j1, w, tR } }));
  const done = Promise.all(ws.map(wk => new Promise((res, rej) => { wk.on('error', rej); wk.on('exit', c => (c ? rej(new Error(`worker exit ${c}`)) : res())); })));
  const view = { eta: S.eta, qx: S.qx, qy: S.qy, etaMax: S.etaMax, tMax: S.tMax, t: 0 };
  // main joins the workers only at samples (barrier slot 2, W + 1 parties): read, then release
  let nS = 0, nSteps = 0;
  if (wantSamples) {
    for (const ev of schedule(dur, dt, forceEveryS, sampleS, true)) {
      if (ev.kind === 'step') { nSteps++; continue; }
      if (ev.kind !== 'sample' || ev.t <= tR) continue;
      barrier(B, 2, W + 1);
      view.t = ev.t; onSample(t0 + ev.t * 1000, view);
      if (onProgress && (++nS % 20 === 0)) onProgress(ev.t / dur);
      barrier(B, 2, W + 1);
    }
  }
  await done;
  view.t = dur;
  return view;
}

if (!isMainThread) {
  const { g, T, t0, dur, dt, forceEveryS, sampleS, wantSamples, opt, S, F, fs, B, W, j0, j1, tR } = workerData;
  const s = { eta: S.eta, qx: S.qx, qy: S.qy, etaMax: S.etaMax, tMax: S.tMax, t: 0 };
  let force;
  if (fs.kind === 'hybrid') { const bg = fs.bg, h = hybridForcing(g, T, bg, fs.mode, { r1: fs.r1 ?? 3, r2: fs.r2 ?? 10, windScale: fs.windScale ?? 1, cdCap: fs.cdCap ?? 0.0025, blendDx: fs.blendDx ?? 0, landZ0: fs.landZ0 ?? null, landZ0Part: fs.landZ0Part ?? 'all' }); force = (t) => h(t, F, j0, j1); }
  else force = (t) => vortexForcing(g, T, t, F, j0, j1, fs.cdCap ?? 0.0025);
  let lastF = null, rebuilt = tR < 0;
  for (const ev of schedule(dur, dt, forceEveryS, sampleS, wantSamples)) {
    if (ev.t < tR || (ev.kind === 'sample' && ev.t <= tR)) { if (ev.kind === 'force') lastF = ev.t; continue; }
    if (!rebuilt) { rebuilt = true; if (ev.kind !== 'force' && lastF !== null) force(t0 + lastF * 1000); }
    if (ev.kind === 'force') { force(t0 + ev.t * 1000); continue; }   // own rows only; the x phase reads own rows only
    if (ev.kind === 'sample') { barrier(B, 2, W + 1); barrier(B, 2, W + 1); continue; }
    s.t = ev.t;
    stepX(g, s, ev.dt, F, opt, j0, j1); barrier(B, 0, W);
    stepY(g, s, ev.dt, F, opt, j0, j1); barrier(B, 0, W);
    stepLimit(g, s, ev.dt, F, opt, j0, j1); barrier(B, 0, W);
    stepContinuity(g, s, ev.dt, j0, j1); barrier(B, 0, W);
  }
  parentPort.close();
}
