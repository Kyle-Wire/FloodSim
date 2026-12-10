// Active learning for the what-if emulator (item C of the ML ranking, 9 Dec 2026): does picking the next solver run
// where the emulator is least sure beat FloodSim's fixed maximin plan and a random pick, for the same number of runs?
//   node benchmarks/emulator/al/al.mjs <runsDir> <out.json>
// Pool-based and retrospective: the 81 training-plan runs of the backyard study are the pool; the 40 random test runs
// are the exam. Three ways to choose N runs from the pool:
//   plan    the first N points of the 81-point maximin plan (what validate.mjs --ntrain N does)
//   random  N pool points in a seeded random order (3 seeds, median reported)
//   al      8 random pool points, then repeatedly the pool point with the largest predictive variance on the home lot
//           (the same variance src/emulator.js leastSure uses), retraining after every 2 picks (top two by variance, at least 0.3 apart in the unit cube; 3 seeds for the start)
// Score: worst-cell depth miss on the home lot at each test point; median over the 40.
// PASS RULE (one line, written before any score was seen): KEEP if al at 40 runs has median worst-cell miss within
// 10 % of the full 81-run plan, AND al beats random at 24, 32 and 40 runs.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import * as E from '../../../src/emulator.js';
import * as C from '../../../src/cascade.js';
import { SCENE, geometry } from '../backyard.mjs';

const [dir, outPath] = process.argv.slice(2);
const { nx, ny } = SCENE, N = nx * ny, G = geometry();
const f32 = (id, k) => new Float32Array(readFileSync(`${dir}/${id}.${k}.f32`).buffer.slice(0));
const plan = JSON.parse(readFileSync(`${dir}/plan.json`, 'utf8')).filter(p => existsSync(`${dir}/${p.id}.json`));
const load = (p) => { const j = JSON.parse(readFileSync(`${dir}/${p.id}.json`, 'utf8')); return { ...p, ...j, z: f32(p.id, 'z'), maxWse: f32(p.id, 'maxWse'), speed: f32(p.id, 'speed'), dur: f32(p.id, 'dur') }; };
const all = plan.map(load), pool = all.filter(r => r.role === 'train'), test = all.filter(r => r.role === 'test');
const SC = ['wallPeak', 'yardVolPeak', 'lowWetHours', 'nbrWallPeak'];
const mask = E.fieldMask(pool.map(r => r.maxWse), nx, ny, { walls: G.house });
const toRun = (r) => ({ u: r.u, wse: E.fillWse(r.maxWse, r.z, mask, nx, ny), speed: E.maskOf(r.speed, mask), dur: E.maskOf(r.dur, mask), scalars: Object.fromEntries(SC.map(k => [k, r.scalars[k]])) });
const midx = new Int32Array(N).fill(-1); { let m = 0; for (let k = 0; k < N; k++) if (mask[k]) midx[k] = m++; }
const region = []; for (let k = 0; k < N; k++) if (mask[k] && G.lot[k] === SCENE.home) region.push(midx[k]);
const runs = pool.map(toRun), testT = test.map(r => { const zm = E.maskOf(r.z, mask); return { u: r.u, zm, depth: E.depthFrom(E.fillWse(r.maxWse, r.z, mask, nx, ny), zm), scalars: r.scalars }; });

const score = (idx) => {
  const em = E.train(idx.map(i => runs[i])); const w = [];
  for (const t of testT) { const a = C.answer(em, t.u, t.zm); let mx = 0; for (const m of region) { const e = Math.abs(a.depth[m] - t.depth[m]); if ((a.depth[m] > 0.005 || t.depth[m] > 0.005) && e > mx) mx = e; } w.push(mx); }
  w.sort((a, b) => a - b); return { median: w[20], p95: w[37], max: w[39] };
};
const homeVar = (em, u) => { const vs = em.field.gps.map(g => E.gpPredict(g, u).sd ** 2); let v = 0; for (const m of region) for (let k = 0; k < vs.length; k++) v += vs[k] * em.field.basis[k][m] ** 2; return v; };
const shuffle = (seed) => { const r = E.rng(seed), a = pool.map((_, i) => i); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const SIZES = [16, 24, 32, 40], SEEDS = [1, 2, 3];  // trimmed from 5 sizes x 5 seeds for CPU time (before any score)
const med = (v) => { const s = [...v].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const res = { pool: pool.length, test: test.length, sizes: SIZES, plan: {}, random: {}, al: {}, alOrder: {} };
res.full = score(pool.map((_, i) => i));
for (const n of SIZES) res.plan[n] = score([...Array(n).keys()]);
for (const n of SIZES) { const s = SEEDS.map(sd => score(shuffle(sd).slice(0, n))); res.random[n] = { median: med(s.map(x => x.median)), runs: s }; }
const alRuns = {};
for (const sd of SEEDS) {
  const chosen = shuffle(100 + sd).slice(0, 8);
  while (chosen.length < Math.max(...SIZES)) {
    const em = E.train(chosen.map(i => runs[i]));
    const cand = runs.map((r, i) => [i, chosen.includes(i) ? -1 : homeVar(em, r.u)]).filter(c => c[1] >= 0).sort((a, b) => b[1] - a[1]);
    const dist = (a, b) => Math.sqrt(runs[a].u.reduce((s, v, k) => s + (v - runs[b].u[k]) ** 2, 0));
    const picks = [cand[0][0]]; for (const [i] of cand) { if (picks.length >= 2) break; if (picks.every(p => dist(p, i) >= 0.3)) picks.push(i); }
    for (const p of picks) { chosen.push(p); if (SIZES.includes(chosen.length)) { (alRuns[chosen.length] ??= []).push(score(chosen.slice())); } }
  }
  res.alOrder[sd] = chosen;
  console.log('al seed', sd, 'done');
}
for (const n of SIZES) res.al[n] = { median: med(alRuns[n].map(x => x.median)), runs: alRuns[n] };
const keep = res.al[40].median <= 1.1 * res.full.median && [24, 32, 40].every(n => res.al[n].median < res.random[n].median);
res.rule = 'KEEP if al@40 median within 10 % of full-81 plan AND al beats random at 24, 32, 40'; res.verdict = keep ? 'KEEP' : 'DROP';
writeFileSync(outPath, JSON.stringify(res, null, 1));
console.log(JSON.stringify({ full: res.full.median, plan: Object.fromEntries(SIZES.map(n => [n, res.plan[n].median])), random: Object.fromEntries(SIZES.map(n => [n, res.random[n].median])), al: Object.fromEntries(SIZES.map(n => [n, res.al[n].median])), verdict: res.verdict }, null, 1));
