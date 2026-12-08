// Checks for the rehearsal scorer (A4): F4 readings on a planted series, and a section gauge reaching RT-2's scorer.
import { f4Readings, sectionAsCell } from './score.mjs';
import { score } from '../../../rating/rt2/score.mjs';
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${d}`); };
const rt1 = { site: { id: 'test' }, config: 'x', steps: [[100, 600], [50, 600]], ramp: 10, measurements: [] };
// level: each step relaxes to its own level with tau 40 min; gauge line passes the inflow after 2 h of each step
const lvl = (t) => (t < 36000 ? 3 - 0.4 * Math.exp(-t / 2400) : 2.5 + 0.5 * Math.exp(-(t - 36000) / 2400));
const samples = []; let v = 0; for (let t = 0; t <= 72000; t += 60) { const q = t < 36000 ? 100 * (1 - Math.exp(-t / 1800)) : 50 + 50 * Math.exp(-(t - 36000) / 1800); v += q * 60; samples.push([t, v]); }
const r = f4Readings(rt1, lvl, { name: 'gauge', samples });
check('F4 fires inside each step, within 5 mm of the end level', r.every(x => x.fired === 'fit' && Math.abs(x.level - x.holdLevel) < 0.005), JSON.stringify(r.map(x => [x.fired, x.t, +x.level.toFixed(4)])));
const flat = f4Readings(rt1, (t) => 2 + t * 1e-5, { name: 'gauge', samples }); // never settles
check('F4 falls back to the hold when the fit never fires', flat.every(x => x.fired === 'hold'));
// a section-read gauge: one level per minute reaches the scorer as a cell at the gauge
const t0 = Date.UTC(2000, 0, 1), ts = [], lev = []; for (let t = 0; t <= 72000; t += 60) { ts.push(t0 + t * 1000); lev.push(+lvl(t).toFixed(3)); }
const gc = sectionAsCell({ gauges: [{ site: 'x', cells: [], t: ts, wse: [], section: { level: lev, spread: lev.map(() => 0.1) } }] });
const out = score(rt1, { gaugeCells: gc, lines: [{ name: 'gauge', samples }], summary: {} });
check('F6 section level reaches RT-2 scorer (step levels = the section level at each hold end)', out.levels?.length === 2 && Math.abs(out.levels[0].z - lvl(36000)) < 0.002 && Math.abs(out.levels[1].z - lvl(72000)) < 0.002, JSON.stringify(out.levels?.map(l => l.z)));
// the section cell keeps the point cells' lowest bed (reference fields), and the CLI runs when called by path
const gb = sectionAsCell({ gauges: [{ cells: [{ distM: 3, bed: 10.2 }, { distM: 40, bed: 9.8 }, { distM: 80, bed: 1 }], t: [], wse: [], section: { level: [], spread: [] } }] });
check('F6 section cell carries the lowest bed within 50 m', gb.gauges[0].cells[0].bed === 9.8, String(gb.gauges[0].cells[0].bed));
console.log(fails ? `${fails} FAILED` : 'all rehearsal scorer checks passed'); process.exit(fails ? 1 : 0);
