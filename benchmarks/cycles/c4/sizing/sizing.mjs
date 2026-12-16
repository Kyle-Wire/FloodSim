// EXP-2026-115 (T1, CPU, no model run, nothing scored): the RT-3 plan (build.mjs planSite, as --plan) for each of the 14 DEV
// gauges with an unqualified peak >= 2 x Q2, sized with RT_SIZE_LEVEL (set by the caller, e.g. peak+1.0) and stepped at those
// peaks' flows (highest first, at the site's own hold), against the filed RT-3 run: est_gpu_h = old wall x (new cells / old
// cells) x (new totalH / old totalH). old wall: the RT-3 P3 run log, "opening" to "filed" of the run it filed.
//   RT_SIZE_LEVEL=peak+1.0 node benchmarks/cycles/c4/sizing/sizing.mjs [--log <live log>]
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { SITES, planSite, withSteps, sectionFault, peakLevel } from '../../../rating/rt3/build.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), argv = process.argv.slice(2), li = argv.indexOf('--log'), live = li >= 0 ? argv[li + 1] : null;
const projects = process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects'), RT3LOG = 'C:/Users/kylew/sparc-live/logs/rt3';
const IDS = '010965852 01115276 01452000 01672500 03202750 03307000 03565500 05063398 05382325 05454000 06836500 06923250 09258050 10265150'.split(' ');
const say = (s) => { console.log(s); if (live) fs.appendFileSync(live, `${new Date().toISOString().slice(0, 19)}Z  ${s}\n`); };
const peaks = JSON.parse(fs.readFileSync(path.join(here, '..', 'peaks', 'peaks.json'), 'utf8')), plus = Number(/^peak\+(.*)$/.exec(process.env.RT_SIZE_LEVEL ?? '')?.[1]);
if (!Number.isFinite(plus)) throw new Error('set RT_SIZE_LEVEL=peak+X');
const secs = (t) => { const m = /(\d+):(\d+):(\d+)\s*(AM|PM)/.exec(t); return m ? ((+m[1] % 12) + (m[4] === 'PM' ? 12 : 0)) * 3600 + +m[2] * 60 + +m[3] : NaN; };
function oldWall(id) {
  const f = path.join(RT3LOG, `${id}.p3.log`); if (!fs.existsSync(f)) return { wallS: null, why: 'no RT-3 P3 log' };
  const L = fs.readFileSync(f, 'utf8').split(/\r?\n/), k = L.findLastIndex(l => / A: filed 2/.test(l)); if (k < 0) return { wallS: null, why: 'no filed line' };
  const o = L.slice(0, k).findLastIndex(l => / A: opening$/.test(l)); let w = secs(L[k]) - secs(L[o]); if (w < 0) w += 86400;
  return { wallS: w, run: L[k].split('filed ')[1].trim(), source: `rt3/${id}.p3.log` };
}
const out = { experiment: 'EXP-2026-115', sizeLevel: process.env.RT_SIZE_LEVEL, made: new Date().toISOString(), limitCells: 20e6, sites: [] };
let k = 0;
for (const id of IDS) {
  k++; say(`job ${k} of ${IDS.length}: ${id}`);
  const P = peaks[id].peaks.filter(p => p.qual_00060 == null && p.qual_00065 == null && p.q_over_q2 >= 2 && Number.isFinite(p.stage_navd88) && p.q_m3s > 0);
  const qs = [...new Set(P.map(p => +p.q_m3s.toFixed(1)))].sort((a, b) => b - a), site = SITES.find(s => s.id === id);
  const oldRt1 = JSON.parse(fs.readFileSync(path.join(projects, `RT-3 ${id} A`, 'rt1.json'), 'utf8')), ow = oldWall(id);
  const old = { boxCells: Math.round(oldRt1.boxCells), totalH: +oldRt1.totalH.toFixed(3), hTop: +oldRt1.hTop.toFixed(3), maxHalfWidthM: oldRt1.maxHalfWidthM, edgeLow: oldRt1.edgeLow?.length ?? null, gpuWallS: ow.wallS, wallSource: ow.source ?? ow.why, run: ow.run ?? null };
  const e = { id, name: oldRt1.name, peaks: P.map(p => ({ time: p.time, q_m3s: +p.q_m3s.toFixed(2), stage_navd88: p.stage_navd88, q_over_q2: p.q_over_q2 })), sizeLevelM: +peakLevel(id, plus).toFixed(3), old };
  try {
    const pl = withSteps(await planSite(site), qs), bad = sectionFault(pl);
    Object.assign(e, { boxCells: Math.round(pl.boxCells), fitsLimit: pl.boxCells <= 20e6, maxHalfWidthM: pl.maxHalfWidthM, edgeLow: pl.edgeLow.length, edgeLowDeepestM: pl.edgeLow.length ? +Math.max(...pl.edgeLow.map(x => x.level - x.ground)).toFixed(2) : 0,
      widened: pl.widened, corridorM2: Math.round(pl.corridorM2), totalH: +pl.totalH.toFixed(3), holdMin: pl.holdMin, steps: pl.steps, fill: pl.fill, upM: pl.upM, downM: Math.round(pl.downM),
      invalid: [pl.noEntry && 'stem does not cross the app side', pl.crossBack && 'crosses back over the cut', pl.ringCross && `ring crosses itself ${pl.ringCross} times`, bad].filter(Boolean) });
    e.cellsRatio = +(e.boxCells / old.boxCells).toFixed(2); e.hoursRatio = +(e.totalH / old.totalH).toFixed(2);
    e.est_gpu_h = old.gpuWallS ? +(old.gpuWallS / 3600 * e.cellsRatio * e.hoursRatio).toFixed(2) : null;
    say(`${id}: ${(e.boxCells / 1e6).toFixed(1)} M cells (was ${(old.boxCells / 1e6).toFixed(1)} M, x${e.cellsRatio})${e.fitsLimit ? '' : ' OVER 20 M'}; widest half ${e.maxHalfWidthM} m; edgeLow ${e.edgeLow}; widened ${e.widened}; corridor ${(e.corridorM2 / 1e6).toFixed(2)} km2; ${e.steps.length} steps ${qs.join('/')} m3/s, ${e.totalH} h (x${e.hoursRatio}); est ${e.est_gpu_h ?? '?'} GPU h${e.invalid.length ? '; INVALID: ' + e.invalid.join('; ') : ''}`);
  } catch (err) { e.buildError = String(err.message ?? err); say(`${id}: BUILD FAILED: ${e.buildError}`); }
  out.sites.push(e);
  fs.writeFileSync(path.join(here, 'sizing.json'), JSON.stringify(out, null, 1));
}
const ok = out.sites.filter(s => s.fitsLimit && s.edgeLow === 0 && !s.invalid?.length);
out.summary = { fitUnder20MWithEdgeLowEmpty: ok.length, ids: ok.map(s => s.id), est_gpu_h_total_all: +out.sites.reduce((a, s) => a + (s.est_gpu_h ?? 0), 0).toFixed(2), est_gpu_h_total_fit: +ok.reduce((a, s) => a + (s.est_gpu_h ?? 0), 0).toFixed(2) };
fs.writeFileSync(path.join(here, 'sizing.json'), JSON.stringify(out, null, 1));
fs.writeFileSync(path.join(here, 'sizing.md'), `# EXP-2026-115 sizing (${out.sizeLevel}; plan only, not scored)\n\n` + out.sites.map(s => s.buildError ? `- ${s.id}: build failed: ${s.buildError}` :
  `- ${s.id} ${s.name}: ${(s.boxCells / 1e6).toFixed(1)} M cells (RT-3 ${(s.old.boxCells / 1e6).toFixed(1)} M)${s.fitsLimit ? '' : ' **over 20 M**'}; widest half ${s.maxHalfWidthM} m; edgeLow ${s.edgeLow}; widened ${s.widened}; corridor ${(s.corridorM2 / 1e6).toFixed(2)} km²; steps ${s.steps.map(q => q[0]).join(', ')} m³/s; ${s.totalH} h simulated (RT-3 ${s.old.totalH} h); RT-3 wall ${s.old.gpuWallS ?? '?'} s; est ${s.est_gpu_h ?? '?'} GPU h${s.invalid.length ? '; invalid: ' + s.invalid.join('; ') : ''}`).join('\n') +
  `\n\n${ok.length} of ${out.sites.length} fit under 20 M cells with edgeLow empty. Estimated GPU: ${out.summary.est_gpu_h_total_fit} h for those, ${out.summary.est_gpu_h_total_all} h for all that built.\n`);
say(`${ok.length} of ${out.sites.length} fit under 20 M cells with edgeLow empty; est GPU ${out.summary.est_gpu_h_total_fit} h (fit), ${out.summary.est_gpu_h_total_all} h (all)`);
