// Cycle 1 rehearsal scorer (REHEARSAL.md, A4). Wraps RT-2's scorer (benchmarks/rating/rt2/score.mjs, unchanged) and adds:
//  - F6: a section-read gauge (gauge_cells.json `section`) is handed to the scorer as one cell at the gauge.
//  - F4 (A3): per step, the first reading where steadyCheck (src/steady.js) calls the reach steady, from readings every
//    5 min of the gauge level and the gauge line's flow; if it never fires inside the step, the hold's end is used (as
//    RT-3). Both the F4 level and the hold level are kept, with which one fired.
// Tool fields only by default; levels against measurements are compared only with --levels (DEV events only).
//   node benchmarks/cycles/c1/rehearse/score.mjs <run dir> <rt1.json> [--f4] [--levels]
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { score } from '../../../rating/rt2/score.mjs';
import { steadyCheck, stepWindows } from '../../../../src/steady.js';

/** Lowest bed of the point-read cells within 50 m (RT-2's window), so the scorer's reference fields still fill. */
const sectionBed = (g) => { const b = (g.cells ?? []).filter(c => c.distM <= 50).map(c => c.bed ?? c.lidar).filter(Number.isFinite); return b.length ? Math.min(...b) : null; };

/** gauge_cells.json with a section reading → the same file with one cell (distM 0) carrying the section level. */
export function sectionAsCell(gc) {
  if (!gc?.gauges?.length) return gc;
  return { ...gc, gauges: gc.gauges.map(g => (g.section ? { ...g, cells: [{ distM: 0, section: true, bed: sectionBed(g) }], wse: g.section.level.map(v => [v]) } : g)) };
}

/** Flow through a control line over [a, b] s, from its cumulative samples [[t, volume], …] (as rt2/score.mjs lineFlow). */
function lineFlow(line, a, b) {
  const s = line.samples ?? line.series ?? [];
  const at = (t) => { let p = s[0]; for (const q of s) { if (q[0] > t) break; p = q; } return p; };
  const pa = at(a), pb = at(b); return pa && pb && pb[0] > pa[0] ? Math.abs((pb[1] - pa[1]) / (pb[0] - pa[0])) : NaN;
}

/**
 * F4 per step. levelAt(t) → gauge level (m) at model time t (s); gaugeLine: the run's gauge control line.
 * → [{ q, fired: 'fit' | 'hold', t, level, holdLevel, etaInf, balance }]
 */
export function f4Readings(rt1, levelAt, gaugeLine, every = 300) {
  return stepWindows({ steps: rt1.steps, ramp: Number.isFinite(Number(rt1.ramp)) ? Number(rt1.ramp) : 10 }).map(w => {
    const series = []; let hit = null;
    for (let t = w.t0 + every; t <= w.t1 + 1e-6; t += every) {
      const eta = levelAt(t), qg = gaugeLine ? lineFlow(gaugeLine, t - every, t) : NaN;
      if (!Number.isFinite(eta)) continue;
      series.push({ t: t - w.t0, eta, qin: w.q, qg });
      const c = steadyCheck(series); if (c.steady && !hit) hit = { t, level: eta, etaInf: c.etaInf, balance: c.balance };
    }
    const holdLevel = levelAt(w.t1);
    return { q: w.q, fired: hit ? 'fit' : 'hold', t: hit ? hit.t : w.t1, level: hit ? hit.level : holdLevel, holdLevel, etaInf: hit?.etaInf ?? null, balance: hit?.balance ?? null };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { // Windows-safe (file:///C:/...)
  const [dir, rt1File] = process.argv.slice(2), f4 = process.argv.includes('--f4'), withLevels = process.argv.includes('--levels');
  const rt1 = JSON.parse(fs.readFileSync(rt1File, 'utf8')), read = (f, d) => (fs.existsSync(path.join(dir, f)) ? JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) : d);
  const gaugeCells = sectionAsCell(read('gauge_cells.json')), lines = read('lines.json', []);
  if (!gaugeCells) { console.log(JSON.stringify({ dir, toolFault: 'no gauge_cells.json' })); process.exit(2); }
  const rt1Use = withLevels ? rt1 : { ...rt1, measurements: [] };
  let out; try { out = score(rt1Use, { gaugeCells, lines, summary: read('summary.json', {}) }); } catch (e) { out = { toolFault: String(e.message) }; }
  if (f4) {
    const g = gaugeCells.gauges[0], t0 = Date.UTC(2000, 0, 1), ts = g.t.map(t => (t - t0) / 1000);
    const lv = ts.map((_, k) => { const v = (g.wse[k] ?? []).filter(x => x != null).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : NaN; });
    const levelAt = (t) => { let k = -1; for (let q = 0; q < ts.length; q++) { if (ts[q] > t + 1e-6) break; k = q; } return k >= 0 ? lv[k] : NaN; };
    out.f4 = f4Readings(rt1, levelAt, lines.find(l => /gauge/i.test(l.name ?? '')));
    if (!withLevels) for (const r of out.f4) { r.level = r.holdLevel = r.etaInf = null; } // tool fields only
  }
  console.log(JSON.stringify({ dir, ...out }, null, 1));
}
