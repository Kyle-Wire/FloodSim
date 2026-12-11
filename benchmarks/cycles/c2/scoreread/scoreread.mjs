// P10 step 4: rescore saved fast-loop runs with benchmarks/rating/rt2/score.mjs (the scorer that wrote every
// rt2-score.json) three ways: default (must reproduce the filed rt2-score.json exactly), inclusive step bound alone
// (SCORE_INCLUSIVE), and SCORE_READ=station (level at the snapped-stem point nearest the gauge, plus the inclusive bound).
// Station points: ../ratingslope/ratingslope.json (station_xy). Errors: rating/rt2/verdict.mjs siteError (mean e, high band).
//   node benchmarks/cycles/c2/scoreread/scoreread.mjs  -> scoreread.json, scoreread.csv; SPARC Live Flood--c2-scoreread.log
import fs from 'node:fs'; import path from 'node:path'; import { homedir } from 'node:os'; import { fileURLToPath } from 'node:url';
import { score } from '../../../rating/rt2/score.mjs'; import { siteError } from '../../../rating/rt2/verdict.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), P = path.join(homedir(), 'Documents', 'FloodSim Projects');
const LOG = 'C:/Users/kylew/sparc-live/logs/Flood--c2-scoreread.log';
const say = (m) => { const l = `${new Date().toISOString().slice(0, 19)}Z  ${m}`; console.log(l); fs.appendFileSync(LOG, l + '\n'); };
const fast = JSON.parse(fs.readFileSync(path.join(here, '..', 'fast', 'results', '20261209_035239', 'fast.json'), 'utf8')).sites;
const RS = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(here, '..', 'ratingslope', 'ratingslope.json'), 'utf8')).map(o => [o.site, o]));
const rd = (v, d = 3) => (Number.isFinite(v) ? +v.toFixed(d) : null);
const newest = (proj) => { const d = path.join(P, proj, 'runs'); if (!fs.existsSync(d)) return null; return fs.readdirSync(d).filter(x => /^2/.test(x) && fs.existsSync(path.join(d, x, 'rt2-score.json'))).sort().at(-1) ?? null; };
const out = []; say(`c2 scoreread (P10 step 4): 10 DEV gauges, G3 + G36-K1 + G36S where saved, CPU only, pid ${process.pid}`);
let k = 0;
for (const s of fast) {
  k++; const t0 = Date.now(); const st = RS[s.id]?.station_xy;
  for (const [v, runName] of [['G3', s.G3run], ['G36-K1', null], ['G36S', null]]) {
    const proj = `C2 ${s.id} ${v}`, run = runName ?? newest(proj); if (!run || !fs.existsSync(path.join(P, proj, 'runs', run))) continue;
    const dir = path.join(P, proj, 'runs', run), rd_ = (f, d) => (fs.existsSync(path.join(dir, f)) ? JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) : d);
    const rt1 = JSON.parse(fs.readFileSync(path.join(P, proj, 'rt1.json'), 'utf8')), R = { gaugeCells: rd_('gauge_cells.json'), lines: rd_('lines.json', []), summary: rd_('summary.json', {}) };
    const filed = rd_('rt2-score.json');
    const def = { run, project: proj, ...score(rt1, R, { read: 'window50', inclusive: false }) };
    // the four G36-K1 projects were filed under the folder name "C2 <id> G36" before the K1 rename: compare all but that label
    const projLabel = filed.project, same = JSON.stringify({ ...def, project: projLabel }) === JSON.stringify(filed);
    const inc = score(rt1, R, { read: 'window50', inclusive: true }), sta = score(rt1, R, { read: 'station', station: st, inclusive: true }), s20 = score(rt1, R, { read: 'station', station: st, stationM: 20, inclusive: true });
    const E = (sc) => siteError(sc), kept = (sc) => sc.measurements.filter(m => m.band === 'high' && Number.isFinite(m.e)).map(m => m.q);
    const r = { site: s.id, state: s.state, variant: v, run, filedError: siteError(filed).error, defaultReproduces: same,
      defaultError: E(def).error, defaultScored: E(def).scored, defaultKept: kept(def), inclusiveError: E(inc).error, inclusiveKept: kept(inc),
      stationError: E(sta).error, stationScored: E(sta).scored, stationWhy: E(sta).scored ? null : E(sta).why, stationKept: kept(sta),
      stationReads: sta.levels.map(l => `${rd(l.qIn, 2)}:${l.read}${l.read === 'station' ? '' : '(no wet station cell)'}`), stationCells: sta.levels[0]?.stationCells,
      levelsDefault: def.levels.map(l => rd(l.z)), levelsStation: sta.levels.map(l => rd(l.z)), stationSteady: sta.steady, stationSetup: sta.setup,
      clamped: sta.measurements.filter(m => m.clampedTo).map(m => `${m.q}->${m.clampedTo}`) };
    r.filedProjectLabel = projLabel; r.station20Error = E(s20).error; r.station20Reads = s20.levels.map(l => l.read === 'station' ? 'S' : 'W').join('');
    r.stationReadsShort = sta.levels.map(l => l.read === 'station' ? 'S' : 'W').join('');
    r.change = r.stationError == null || r.defaultError == null ? null : rd(r.stationError - r.defaultError); out.push(r);
    say(`  ${s.id} ${v} ${run}: default ${r.defaultError} (filed ${r.filedError}, ${same ? 'reproduced exactly' : 'DIFFERS'}), inclusive ${r.inclusiveError} (n ${r.inclusiveKept.length}), station ${r.stationError} (n ${r.stationKept.length}), station20 ${r.station20Error} [${r.station20Reads}] reads ${r.stationReads.join(' ')}`);
  }
  say(`[${k}/10] ${s.id} ${s.state} done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
fs.writeFileSync(path.join(here, 'scoreread.json'), JSON.stringify(out, null, 1));
const C = ['site', 'state', 'variant', 'run', 'filedError', 'defaultReproduces', 'defaultError', 'inclusiveError', 'stationError', 'change', 'stationReadsShort', 'station20Error', 'station20Reads', 'defaultKept', 'inclusiveKept', 'stationKept', 'stationReads', 'stationCells', 'clamped', 'stationSteady', 'stationWhy', 'levelsDefault', 'levelsStation'];
const cell = (v) => v == null ? '' : Array.isArray(v) ? `"${v.join(' ')}"` : typeof v === 'string' && /[, ]/.test(v) ? `"${v}"` : String(v);
fs.writeFileSync(path.join(here, 'scoreread.csv'), [C.join(','), ...out.map(r => C.map(c => cell(r[c])).join(','))].join('\n') + '\n');
say(`default rescoring reproduces the filed rt2-score.json exactly at ${out.filter(r => r.defaultReproduces).length} of ${out.length} runs`);
say('ALL_DONE'); say('rc=0');
