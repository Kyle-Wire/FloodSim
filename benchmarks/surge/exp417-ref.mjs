// EXP-2026-417 A1, CPU reference: the first 3 simulated hours of the Westport edge rise, GPU (stageEdge off or on) and
// CPUSolver (fp64) on the SAME build. No model code is changed: the page's GPUSolver class is wrapped at run time.
//   gpu step (inside a GPU queue claim):  node benchmarks/surge/exp417-ref.mjs gpu "<project>" <out.json>
//     opens a copy of the project, lets the app build it and start its run; the wrapper captures the solver's inputs when
//     the starting water is set (bed, n, mask, infiltration, Green-Ampt, rain multiplier, held cells, edges, start depth),
//     logs every frame's forcing (stage, rain rate, interval), reads the depth at every held cell (and the next 2 cells
//     inward) every 600 s, and halts the run at 10800 s.
//   cpu step (no GPU):  node benchmarks/surge/exp417-ref.mjs cpu <gpu-out.json> <cpu-out.json>
//     builds CPUSolver from the captured inputs and replays the same forcing frame by frame, sampled at the same times.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openBrowser, freePort, waitForOutput, killTree, sleep } from '../../tools/headless.mjs';
import { projectsDir } from '../../tools/suite.mjs';
import { expandJobs } from '../../src/batch.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const [mode, a1, a2] = process.argv.slice(2);
const T_END = 10800, EVERY = 600;
const stamp = () => new Date().toISOString().slice(0, 19) + 'Z';

// in-page wrapper (a string: evaluated in the page after load, before the build reaches the solver)
const probeFor = () => `(async () => {
  const { GPUSolver: G } = await import('/src/solver-gpu.js');
  const R = window.__ref417 = { log: [], samples: [], cap: null, done: false, err: null };
  const GH = 2;
  const sd = G.prototype.setDepth;
  G.prototype.setDepth = function (fn) {
    sd.call(this, fn);
    if (R.cap || !this.STGh?.some(v => v)) return;
    const nx = this.nx, ny = this.ny, n = nx * ny, z = new Array(n), man = new Array(n), mask = new Array(n), infil = new Array(n), rf = new Array(n), h0 = new Array(n), psiD = new Array(n), fmax = new Array(n), perv = new Array(n), sink = new Array(n);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = this.idx(i, j), k = j * nx + i;
      z[k] = this.zh[c] + this.zref; man[k] = this.Sh[c * 4 + 1]; mask[k] = this.Sh[c * 4 + 2]; infil[k] = this.Sh[c * 4 + 3]; rf[k] = this.RFh[c];
      h0[k] = this.Uh[c * 4]; psiD[k] = this.GAPh[c * 4]; fmax[k] = this.GAPh[c * 4 + 1]; perv[k] = this.GAPh[c * 4 + 2]; sink[k] = this.sinkC[c];
    }
    const st = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      if (i && j && i < nx - 1 && j < ny - 1) continue;
      if ((i === 0 && this.STGh[this.idx(-1, j)]) || (i === nx - 1 && this.STGh[this.idx(nx, j)]) || (j === 0 && this.STGh[this.idx(i, -1)]) || (j === ny - 1 && this.STGh[this.idx(i, ny)])) st.push(j * nx + i);
    }
    R.cap = { nx, ny, dx: this.dx, z, manning: man, mask, infil, rainField: rf, h0, ga: this.hasGA ? { psiD, fmax, perv } : null, sink: sink.some(v => v) ? sink : null,
      stageCells: st, bc: this.bc, hdry: this.hdry, hfront: this.hfront, dtDry: this.dtDry, cfl: this.cfl, secondOrder: this.secondOrder, stageHead: this.stageHead, stageEdge: this.stageEdge,
      implicitFriction: this.implicitFriction, stepFlux: this.stepFlux, stepEnergy: this.stepEnergy, hasGI: this.hasGI, nInlets: this.nInlets ?? 0, nLoss: this.nLoss, nWall: this.nWall, initialVol: this.vol.initial };
    console.log('[ref417] captured: ' + st.length + ' held cells, stageEdge ' + this.stageEdge + ', stageHead ' + this.stageHead);
  };
  const probe = (s, st) => { const nx = s.nx, ny = s.ny, out = [];
    for (const k of R.cap.stageCells) { const i = k % nx, j = (k / nx) | 0, di = i === 0 ? 1 : i === nx - 1 ? -1 : 0, dj = j === 0 ? 1 : j === ny - 1 ? -1 : 0;
      out.push([0, 1, 2].map(m => { const ii = i + m * di, jj = j + m * dj; return st.h[jj * nx + ii]; })); }
    return out; };
  let next = 0;
  const fr = G.prototype.frame;
  G.prototype.frame = async function (tEnd, K, readOut) {
    if (!R.cap) return fr.call(this, tEnd, K, readOut);
    if (R.done) return new Promise(() => {});
    if (next === 0 && this.t === 0) { const st = await this.readState(); R.samples.push({ t: 0, h: probe(this, st), stage: this.stage, mass: st.mass }); next = EVERY; }
    R.log.push([this.t, tEnd, this.stage, this.rainRate]);
    const out = await fr.call(this, tEnd, K, readOut);
    R.log[R.log.length - 1].push(this.t);
    if (this.t >= next - 1e-3) { const st = await this.readState(); R.samples.push({ t: this.t, h: probe(this, st), stage: this.stage, mass: st.mass }); next += EVERY; }
    if (this.t >= T_END - 1e-3) { R.done = true; console.log('[ref417] halted at t=' + this.t); }
    return out;
  };
  console.log('[ref417] wrapper installed');
})()`.replace(/EVERY/g, String(EVERY)).replace(/T_END/g, String(T_END));

async function readCapture(page) {
  // read the capture from the Node side in slices (no single large DevTools message)
  const R = await page.evaluate('(({ cap, ...r }) => r)(window.__ref417)'), keys = await page.evaluate('Object.keys(window.__ref417.cap)');
  R.cap = {};
  for (const k of keys) {
    const len = await page.evaluate(`(v => Array.isArray(v) ? v.length : -1)(window.__ref417.cap[${JSON.stringify(k)}])`);
    if (k === 'ga') { R.cap.ga = (await page.evaluate('!!window.__ref417.cap.ga')) ? {} : null; continue; }
    if (len < 0) { R.cap[k] = await page.evaluate(`window.__ref417.cap[${JSON.stringify(k)}]`); continue; }
    const v = []; for (let i = 0; i < len; i += 50000) v.push(...await page.evaluate(`window.__ref417.cap[${JSON.stringify(k)}].slice(${i}, ${i + 50000})`));
    R.cap[k] = v;
  }
  if (R.cap.ga) for (const g of ['psiD', 'fmax', 'perv']) { const v = []; const len = await page.evaluate(`window.__ref417.cap.ga.${g}.length`); for (let i = 0; i < len; i += 50000) v.push(...await page.evaluate(`window.__ref417.cap.ga.${g}.slice(${i}, ${i + 50000})`)); R.cap.ga[g] = v; }
  return R;
}

async function gpu(project, outFile) {
  const src = path.join(projectsDir, project), copy = `${project} ref3h`, dst = path.join(projectsDir, copy);
  fs.mkdirSync(dst, { recursive: true });
  const pj = JSON.parse(fs.readFileSync(path.join(src, 'project.json'), 'utf8')); pj.name = copy;
  fs.writeFileSync(path.join(dst, 'project.json'), JSON.stringify(pj, null, 1));
  fs.writeFileSync(path.join(dst, 'batch.json'), JSON.stringify({ version: 1, created: new Date().toISOString(), base: pj.inputs, code: 'exp417-ref', jobs: expandJobs({ storms: [{ label: 'Surge', stormSrc: 'current', inputs: {} }] }) }, null, 1));
  fs.rmSync(path.join(dst, 'runs', '_checkpoint'), { recursive: true, force: true });
  const port = await freePort();
  const server = spawn(process.execPath, [path.join(root, 'server', 'server.mjs')], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  await waitForOutput(server, b => b.includes('FloodSim at'), 15e3, 'server');
  const page = await openBrowser({ onConsole: (l, t) => { if (/\[ref417\]|\[batch\]/.test(l) || t === 'error' || t === 'exception') console.log(`${stamp()}  ${l}`); } });
  let rc = 1;
  try {
    await page.navigate(`http://localhost:${port}/app/map.html?project=${encodeURIComponent(copy)}&batch=run`);
    await page.evaluate(probeFor());
    const t0 = Date.now();
    const deadline = t0 + 30 * 60e3;
    for (;;) {
      await sleep(5000);
      if (page.crashed()) throw new Error(page.crashed());
      const s = await page.evaluate('({ done: window.__ref417?.done === true, b: window.__batchDone ?? null })');
      if (s.done) break;
      if (s.b && !s.b.ok) throw new Error('app: ' + s.b.error);
      if (s.b?.ok) throw new Error('the run finished before 3 h were probed');
      if (Date.now() > deadline) throw new Error('no 3 h probe within 30 min wall');
    }
    const R = await readCapture(page);
    fs.writeFileSync(outFile, JSON.stringify({ project, made: stamp(), wallS: (Date.now() - t0) / 1000, ...R }));
    console.log(`${stamp()}  wrote ${outFile}: ${R.cap.stageCells.length} held cells, ${R.samples.length} samples, ${R.log.length} frames`);
    rc = 0;
  } finally { await page.close().catch(() => {}); killTree(server); }
  process.exit(rc);
}

async function cpu(gpuFile, outFile) {
  const { CPUSolver } = await import('../../src/solver-cpu.js');
  const R = JSON.parse(fs.readFileSync(gpuFile, 'utf8')), C = R.cap, n = C.nx * C.ny;
  const F = (a) => a && Float64Array.from(a);
  const s = new CPUSolver({ nx: C.nx, ny: C.ny, dx: C.dx, z: F(C.z), manning: F(C.manning), mask: Uint8Array.from(C.mask), bc: C.bc, hdry: C.hdry, hfront: C.hfront, dtDry: C.dtDry,
    cfl: C.cfl, secondOrder: C.secondOrder, stageCells: C.stageCells, stageHead: C.stageHead, implicitFriction: C.implicitFriction, stepFlux: C.stepFlux, stepEnergy: C.stepEnergy,
    ga: C.ga ? { psiD: F(C.ga.psiD), fmax: F(C.ga.fmax), perv: F(C.ga.perv) } : undefined });
  const pad = (k) => s.idx(k % C.nx, (k / C.nx) | 0);
  s.rainField = new Float64Array(s.NX * s.NY);
  for (let k = 0; k < n; k++) { const c = pad(k); s.infil[c] = C.infil[k]; s.rainField[c] = C.rainField[k]; }
  s.setDepth((x, y) => C.h0[Math.min(C.ny - 1, Math.floor(y / C.dx)) * C.nx + Math.min(C.nx - 1, Math.floor(x / C.dx))]);
  const probe = () => C.stageCells.map(k => { const i = k % C.nx, j = (k / C.nx) | 0, di = i === 0 ? 1 : i === C.nx - 1 ? -1 : 0, dj = j === 0 ? 1 : j === C.ny - 1 ? -1 : 0;
    return [0, 1, 2].map(m => s.h[pad((j + m * dj) * C.nx + i + m * di)]); });
  const samples = [{ t: 0, h: probe() }], times = new Set(R.samples.map(x => +x.t.toFixed(3)));
  const w0 = Date.now(); let lastSay = w0;
  for (const [t0, tEnd, stage, rain, t1] of R.log) {
    const to = t1 ?? tEnd; if (!(to > s.t + 1e-9)) continue;
    s.setStage(stage); s.rainRate = rain; s.run(to);
    if ([...times].some(t => Math.abs(t - s.t) < 1e-3) && Math.abs(samples.at(-1).t - s.t) > 1e-3) {
      samples.push({ t: s.t, h: probe() }); // written after every sample, so a stopped run keeps what it has
      fs.writeFileSync(outFile + '.part', JSON.stringify({ from: gpuFile, made: stamp(), partial: true, wallS: (Date.now() - w0) / 1000, steps: s.steps, stageCells: C.stageCells, samples })); fs.renameSync(outFile + '.part', outFile);
      console.log(`${stamp()}  cpu sample t=${s.t.toFixed(0)} s written (${samples.length} of ${times.size})`);
    }
    if (Date.now() - lastSay > 300e3) { lastSay = Date.now(); console.log(`${stamp()}  cpu t=${s.t.toFixed(0)} s of ${T_END}, ${s.steps} steps, ${((Date.now() - w0) / 60e3).toFixed(1)} min wall`); }
  }
  fs.writeFileSync(outFile, JSON.stringify({ from: gpuFile, made: stamp(), wallS: (Date.now() - w0) / 1000, steps: s.steps, mass: s.massBalance?.(), stageCells: C.stageCells, samples }));
  console.log(`${stamp()}  wrote ${outFile}: ${samples.length} samples, ${s.steps} steps, ${((Date.now() - w0) / 60e3).toFixed(1)} min`);
}

if (mode === 'selftest') { // the slice reader on a tiny capture in a software browser (no GPU): node exp417-ref.mjs selftest
  const page = await openBrowser({ flags: ['--disable-gpu'] }); let ok = false;
  try {
    await page.evaluate(`window.__ref417 = { log: [[0, 10, 1.5, 0, 10]], samples: [{ t: 0, h: [[1, 2, 3]] }], done: true, cap: { nx: 3, ny: 2, z: Array.from({ length: 120007 }, (_, k) => k * 0.5), mask: [1, 1, 0], stageCells: [0, 5], bc: { west: 'outflow' }, ga: { psiD: Array.from({ length: 50001 }, (_, k) => k), fmax: [1, 2], perv: [0.5] }, stageEdge: false } }`);
    const R = await readCapture(page), C = R.cap;
    ok = C.z.length === 120007 && C.z[120006] === 60003 && C.z[50000] === 25000 && C.ga.psiD.length === 50001 && C.ga.psiD[50000] === 50000 && C.ga.fmax[1] === 2 && C.stageCells[1] === 5 && C.bc.west === 'outflow' && C.stageEdge === false && R.samples[0].h[0][2] === 3 && !('cap' in R && R.cap.cap);
    console.log(`selftest ${ok ? 'PASS' : 'FAIL'}: z ${C.z.length}, psiD ${C.ga.psiD.length}, keys ${Object.keys(C).join(',')}`);
  } finally { await page.close(); }
  process.exit(ok ? 0 : 1);
} else if (mode === 'gpu') await gpu(a1, a2);
else if (mode === 'cpu') await cpu(a1, a2);
else { console.error('usage: exp417-ref.mjs gpu "<project>" <out.json> | cpu <gpu.json> <cpu.json>'); process.exit(1); }
