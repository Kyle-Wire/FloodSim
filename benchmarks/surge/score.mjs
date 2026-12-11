// Storm surge fast loop (FASTLOOP.md): score a project's latest finished run at its site's own marks, beside the
// no-model baseline (the tide gauge's peak, data/baseline.json). Writes surge-score.json in the run folder.
//   node benchmarks/surge/score.mjs "<project>"          one project
//   node benchmarks/surge/score.mjs --table [variant…]   every scored project → results/<time>.json and a table
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { projectsDir, latestRun } from '../../tools/suite.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), IN = 0.0254;
const SITES = JSON.parse(fs.readFileSync(path.join(here, 'sites.json'), 'utf8')).sites;
const BASE = new Map(JSON.parse(fs.readFileSync(path.join(here, 'data', 'baseline.json'), 'utf8')).marks.map(m => [m.id, m]));
const med = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
export const stats = (e) => ({ n: e.length, medianAbs: med(e.map(Math.abs)), bias: med(e), within1ft: e.length ? e.filter(x => Math.abs(x) <= 0.3048).length / e.length : null });

/**
 * The mark classes and the dry-mark convention, frozen 11 Dec 2026 before the second storm (STORM2-PLAN.md fix 4):
 *   'deck'           surveyed more than 1 m below the lidar ground (under a deck or bridge, or a bad position): not scored
 *   'cannot be wet'  surveyed at or below the lidar ground: the grid cannot hold water at that level; listed, not scored
 *   'wet-able'       surveyed above the lidar ground (or no ground known): scored
 * A wet-able mark the model leaves dry is scored at the lidar ground (error = ground − surveyed, a lower bound on the
 * miss, flagged bound), never at water standing beside it. → { cls, error, bound }
 */
export function classify({ observed, ground, model, wet }) {
  const g = Number.isFinite(ground) ? ground : null;
  if (g != null && observed < g - 1) return { cls: 'deck', error: null, bound: false };
  if (g != null && observed <= g) return { cls: 'cannot be wet', error: null, bound: false };
  if (wet) return { cls: 'wet-able', error: model - observed, bound: false };
  return { cls: 'wet-able', error: g != null ? g - observed : null, bound: g != null };
}

/** name → lidar ground (m) from a run's calibration.csv (name,lon,lat,kind,observed_m,model_m,error_m,ground_m,…). */
function groundOf(file) {
  if (!fs.existsSync(file)) return new Map();
  const [head, ...rows] = fs.readFileSync(file, 'utf8').trim().split(/\r?\n/), k = head.split(',').indexOf('ground_m'), out = new Map();
  for (const r of rows) { const m = /^"([^"]*)",(.*)$/.exec(r), g = m ? parseFloat(m[2].split(',')[k - 1]) : NaN; if (Number.isFinite(g)) out.set(m[1], g); }
  return out;
}

export function scoreProject(p) {
  const m = /^Surge (\S+) (\S+)$/.exec(p); if (!m) throw new Error(`"${p}" is not a surge project`);
  const site = SITES.find(s => s.id === m[1]), run = latestRun(p, undefined, true); if (!site || !run) throw new Error(`${p}: ${site ? 'no finished run' : 'site not in sites.json'}`);
  const sm = run.summary, pts = sm.validation?.hwm?.points ?? [], ids = new Set(site.mark_ids), rows = [], ground = groundOf(path.join(projectsDir, p, 'runs', run.dir, 'calibration.csv'));
  for (const q of pts) {
    const id = Number(/^HWM (\d+)$/.exec(q.name)?.[1]); if (!ids.has(id)) continue; const b = BASE.get(id);
    // every Sandy mark is an observed-wet point (build.mjs: flooded true), so call 'right' = the model wet there (over 5 cm) and
    // 'missed' = dry. At a dry mark src/calibrate.js scoreRun reports wse ?? ground, where wse is the highest water within 3 m: that
    // can be water beside the mark, not its ground. The lidar ground comes from the run's calibration.csv instead (until 10 Dec 2026
    // this used the model value as the ground, wrong at dry marks with water beside them). A dry mark is kept apart with how far the
    // observed level sits above that ground (negative: the mark cannot be wet at its observed level).
    const wet = q.call === 'right', dry = q.call === 'missed';
    const k = q.error == null ? { cls: 'not scored', error: null, bound: false } : classify({ observed: q.observed, ground: ground.get(q.name), model: q.model, wet });
    rows.push({ id, observed: q.observed, model: q.model, error: q.error, call: q.call, wet, cls: k.cls, examError: k.error, ...(k.bound ? { bound: true } : {}), ground: ground.get(q.name) ?? null, ...(dry && ground.get(q.name) != null ? { aboveGround: q.observed - ground.get(q.name) } : {}),
      baseApp: b.err_app, baseGuard: b.err, type: b.type, water: b.water });
  }
  const sc = rows.filter(r => r.error != null), tide = sm.tide ?? sm.forcing?.tide ?? null;
  const out = { project: p, site: site.id, variant: m[2], run: run.dir, commit: sm.commit ?? null, role: site.role, water: site.water, expected: site.marks, scored: sc.length,
    notScored: rows.filter(r => r.error == null).map(r => ({ id: r.id, why: r.call })), missing: [...ids].filter(id => !rows.some(r => r.id === id)),
    // summary.json's tide (app/map.js tideRec) carries peak, pts [[s, m]] and edgeCells, not v/edges/guard: read both shapes.
    // The guard's swap is not in tideRec, so a station other than the site's gauge is recorded as the swap.
    tide: tide ? { station: tide.station, name: tide.name ?? null, edgeCells: tide.edgeCells ?? null, edges: tide.edges ?? (tide.edgeCells != null ? tide.edgeCells > 0 : null),
      peak: tide.peak ?? (tide.v?.length ? Math.max(...tide.v) : tide.pts?.length ? Math.max(...tide.pts.map(q => q[1])) : null),
      blend: tide.blend ?? null,
      guard: tide.guard ?? sm.storm?.wl?.guard ?? (site.gauge && String(tide.station) !== String(site.gauge) ? { from: String(site.gauge), to: String(tide.station), why: 'run used another station than the site gauge' } : null) } : null,
    // faults that make a run no test of the model (each printed): no tide on the edge, a mark outside the grid
    faults: [!tide ? 'no water level in the run' : (tide.edges === false || tide.edgeCells === 0) ? 'the tide was not on the edges' : null].filter(Boolean),
    // model: wet marks only (the level comparison); modelAll keeps every scored mark as before, water beside the mark, or its ground, at dry ones
    // exam: the frozen convention (classify above): wet-able marks only, a dry one at the lidar ground
    exam: { ...stats(rows.filter(r => r.examError != null).map(r => r.examError)), bounds: rows.filter(r => r.bound).length, cannotBeWet: rows.filter(r => r.cls === 'cannot be wet').map(r => r.id), deck: rows.filter(r => r.cls === 'deck').map(r => r.id) },
    model: stats(sc.filter(r => r.wet).map(r => r.error)), modelAll: stats(sc.map(r => r.error)), wet: sc.length ? sc.filter(r => r.wet).length / sc.length : null,
    dry: sc.filter(r => !r.wet).map(r => ({ id: r.id, observed: r.observed, ground: r.ground ?? null, aboveGround: r.aboveGround ?? null })),
    // baselines: err_app = peak of the nearest gauge whatever its record (what the app uses); err = nearest complete gauge
    baselineApp: stats(sc.map(r => r.baseApp)), baselineGuard: stats(sc.map(r => r.baseGuard)),
    baselineAppWet: stats(sc.filter(r => r.wet).map(r => r.baseApp)), baselineGuardWet: stats(sc.filter(r => r.wet).map(r => r.baseGuard)), marks: rows };
  fs.writeFileSync(path.join(projectsDir, p, 'runs', run.dir, 'surge-score.json'), JSON.stringify(out, null, 1));
  return out;
}
const f = (v, d = 2) => (v == null ? '–' : (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d)), u = (v) => (v == null ? '–' : `${v.toFixed(2)} m (${(v / IN).toFixed(0)} in)`);
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  if (argv[0] === '--table') {
    const want = argv.slice(1), all = [];
    for (const d of fs.readdirSync(projectsDir).filter(d => /^Surge \S+ \S+$/.test(d) && (!want.length || want.includes(d.split(' ')[2])))) { try { all.push(scoreProject(d)); } catch (e) { console.log(`${d}: ${e.message}`); } }
    console.log('| Site | Water | Variant | Marks | Wet | Wet-mark median miss | Wet-mark bias | Baseline app gauge (wet marks) | Baseline complete gauge (wet marks) | Dry marks: observed vs ground | Tide gauge | Faults |\n|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const s of all) console.log(`| ${s.site} | ${s.water} | ${s.variant} | ${s.scored} of ${s.expected} | ${s.wet == null ? '–' : (100 * s.wet).toFixed(0) + ' %'} | ${u(s.model.medianAbs)} | ${f(s.model.bias)} | ${u(s.baselineAppWet?.medianAbs)} | ${u(s.baselineGuardWet?.medianAbs)} | ${(s.dry ?? []).map(d => `${d.id} ${f(d.aboveGround)} m`).join(', ') || '–'} | ${s.tide?.station ?? '–'}${s.tide?.guard ? ' (guard)' : ''}${s.tide?.blend ? ' (blend)' : ''} ${s.tide?.peak?.toFixed(2) ?? ''} | ${s.faults.join('; ') || '–'} |`);
    console.log('\n| Project | Mark | Observed | Model | Error | Call | Baseline app gauge | Baseline complete gauge |\n|---|---|---|---|---|---|---|---|');
    for (const s of all) for (const r of s.marks) console.log(`| ${s.project} | ${r.id} | ${r.observed?.toFixed(3) ?? '–'} | ${r.model?.toFixed(3) ?? '–'} | ${r.wet ? f(r.error, 3) : r.error == null ? 'not scored' : `dry (obs ${f(r.aboveGround)} m vs ground)`} | ${String(r.call).slice(0, 40)} | ${f(r.baseApp, 3)} | ${f(r.baseGuard, 3)} |`);
    for (const v of [...new Set(all.map(s => s.variant))]) { const e = all.filter(s => s.variant === v && !s.faults.length).flatMap(s => s.marks.filter(r => r.error != null)), w = e.filter(r => r.wet);
      const st = stats(w.map(r => r.error)), b = stats(w.map(r => r.baseApp)), g = stats(w.map(r => r.baseGuard));
      console.log(`\n${v}: ${e.length} scored marks at ${all.filter(s => s.variant === v).length} sites, wet ${e.length ? (100 * w.length / e.length).toFixed(0) : '–'} %; wet marks: median miss ${u(st.medianAbs)}, bias ${f(st.bias)} m, within 1 ft ${st.within1ft == null ? '–' : (100 * st.within1ft).toFixed(0)} %; baseline app gauge ${u(b.medianAbs)}, complete gauge ${u(g.medianAbs)}; dry marks ${e.length - w.length}`); }
    const dir = path.join(here, 'results'); fs.mkdirSync(dir, { recursive: true }); const file = path.join(dir, new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.json'); fs.writeFileSync(file, JSON.stringify(all, null, 1)); console.log(`\nwrote ${file}`);
  } else { const s = scoreProject(argv[0]); console.log(`  ${s.project}: ${s.scored} of ${s.expected} marks, median miss ${u(s.model.medianAbs)}, bias ${f(s.model.bias)} m, wet ${s.wet == null ? '–' : (100 * s.wet).toFixed(0) + ' %'}; wet-mark baselines app gauge ${u(s.baselineAppWet.medianAbs)} / complete gauge ${u(s.baselineGuardWet.medianAbs)}; dry ${(s.dry ?? []).map(d => d.id + ' obs ' + f(d.aboveGround) + ' m vs ground').join(', ') || 'none'}; tide ${s.tide?.station ?? 'none'} peak ${s.tide?.peak?.toFixed(2) ?? '–'} m${s.faults.length ? '; FAULT: ' + s.faults.join('; ') : ''}`); }
}
