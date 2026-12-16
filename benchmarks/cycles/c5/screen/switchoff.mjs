// EXP-2026-119 switch-off check (CPU, plan only): with RT_PEAKREF unset, rt3/build.mjs planSite gives the same plan as the build.mjs of
// EXP-2026-117 (commit 5769bd4) for Sicklerville 01410784, compared as the whole JSON of the plan. The old build.mjs is taken with
// git show into rt3/ under a temporary name (so its relative paths resolve), imported, and removed. Q2 row supplied in memory as EXP-117.
//   node benchmarks/cycles/c5/screen/switchoff.mjs   -> prints "identical" or the first differing key; exit 1 if different
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
if (process.env.RT_PEAKREF || process.env.RT_STEPS || process.env.RT_SIZE_LEVEL) throw new Error('unset RT_PEAKREF, RT_STEPS and RT_SIZE_LEVEL');
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(here, '..', '..', '..', '..'), RT3 = path.join(ROOT, 'benchmarks', 'rating', 'rt3');
const ID = '01410784', OLD = '5769bd4', old = path.join(RT3, `.build-${OLD}-switchoff.mjs`);
const e117 = JSON.parse(execFileSync('git', ['show', `${OLD}:benchmarks/cycles/c5/screen/screen.json`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 2 ** 28 })).sites.find(s => s.id === ID);
const row = { id: 'USGS-' + ID, name: e117.name, state: 'New Jersey', areaMi2: e117.meta.areaMi2, q2: e117.screen.q2Cfs, from: 'EXP-2026-119 switch-off (in memory)' };
const CAND = path.join(RT3, 'candidates.json'), realRead = fs.readFileSync;
fs.readFileSync = function (f, ...rest) { const out = realRead.call(fs, f, ...rest); if (typeof f === 'string' && path.resolve(f) === CAND) { const d = JSON.parse(out); d.rows = [...d.rows, row]; return JSON.stringify(d); } return out; };
fs.writeFileSync(old, execFileSync('git', ['show', `${OLD}:benchmarks/rating/rt3/build.mjs`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 2 ** 28 }));
let res;
try {
  const site = { id: ID, region: 'New Jersey', up: e117.structures.up, curve: 'USA', role: 'site' };
  const a = await (await import(pathToFileURL(old).href)).planSite(site), b = await (await import(pathToFileURL(path.join(RT3, 'build.mjs')).href)).planSite(site);
  const ja = JSON.stringify(a), jb = JSON.stringify(b);
  const diff = ja === jb ? null : Object.keys({ ...a, ...b }).find(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  res = { id: ID, old: OLD, identical: ja === jb, bytes: ja.length, firstDiff: diff, boxCellsVsEXP117: Math.round(b.boxCells) === e117.p1.boxCells, totalHVsEXP117: +b.totalH.toFixed(2) === e117.p1.totalH };
} finally { fs.rmSync(old, { force: true }); }
fs.writeFileSync(path.join(here, 'switchoff.json'), JSON.stringify({ experiment: 'FloodSim/EXP-2026-119', made: new Date().toISOString(), ...res }, null, 1));
console.log(res.identical ? `identical: ${res.bytes} bytes of plan JSON, old build ${OLD} vs RT_PEAKREF unset; EXP-117 cells/hours match: ${res.boxCellsVsEXP117}/${res.totalHVsEXP117}` : `DIFFERENT at key ${res.firstDiff}`);
process.exit(res.identical && res.boxCellsVsEXP117 && res.totalHVsEXP117 ? 0 : 1);
