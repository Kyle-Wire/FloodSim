// Steady-flow test mode (src/steady.js) and the RT-1 scorer (benchmarks/rating/score.mjs), on synthetic runs whose
// answer is known: a reach that follows an exact rating must score zero error, an offset must land in the registered
// band, and a step that is not steady must not be scored.
// The cases under "Revision 4" are the departures from the README found on 16 Nov 2026 and fixed in that revision
// (benchmarks/rating/REGISTRATION.md).
// Usage: node tests/run-rating-tests.mjs
import { parseSteady, steadyMinutes, stepWindows, steadyFlow, fillToLevel, settleStat, settleBudgetH, settleNext, steadyEntryAt, steadyInflow2 } from '../src/steady.js';
import { score, verdict, curve, referenceScatter, THRESHOLDS } from '../benchmarks/rating/score.mjs';
import { score as scoreRt2 } from '../benchmarks/rating/rt2/score.mjs';
import { corridorRing, selfCrossings } from '../benchmarks/rating/rt2/corridor.mjs';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) fails++; };
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

// ---- FloodSim/EXP-2026-144: corridorRing's fill raster is opt-in; with it the ring takes the reached ground, grown
{
  const secs = Array.from({ length: 21 }, (_, i) => ({ c: { x: i * 50, y: 0 }, L: [i * 50, 60], R: [i * 50, -60] }));
  const area = (r) => Math.abs(r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  const base = corridorRing(secs), same = corridorRing(secs, { fill: null, grow: 0 });
  // a reached floodplain lobe north of the channel at x 300-600, y 60-400 (3 m cells; row 0 north at y1 = 400)
  const g = { x0: 0, y1: 400, dx: 3, nx: 340, ny: 160 }; g.m = new Uint8Array(g.nx * g.ny);
  for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) { const x = (i + 0.5) * 3, y = 400 - (j + 0.5) * 3; if (x >= 300 && x <= 600 && y >= 60 && y <= 400) g.m[j * g.nx + i] = 1; }
  const withFill = corridorRing(secs, { fill: g, grow: 30 }), a0 = area(base), a1 = area(withFill), lobe = (300 + 60) * (340 + 30);
  const inR = (r, x, y) => { let c = false; for (let i = 0, k = r.length - 1; i < r.length; k = i++) { const [xi, yi] = r[i], [xk, yk] = r[k]; if ((yi > y) !== (yk > y) && x < (xk - xi) * (y - yi) / (yk - yi) + xi) c = !c; } return c; };
  check('area fill: unset or null leaves the ring identical', JSON.stringify(base) === JSON.stringify(same));
  check('area fill: the lobe and its 30 m margin join the ring, which stays simple', inR(withFill, 450, 420) && !inR(withFill, 450, 450) && inR(withFill, 280, 300) && !selfCrossings(withFill) && a1 - a0 > 300 * 340 && a1 - a0 < lobe + 2 * 1100 * 30, `added ${Math.round(a1 - a0)} m² (lobe ${300 * 340} plus the 30 m margin round the whole area)`);
}
// ---- src/steady.js
{
  check('parse: empty, blank, not JSON, no steps → null', [null, '', '   ', '{', '{}', '{"steps":[]}', '{"steps":5}'].every(t => parseSteady(t) === null));
  check('parse: a negative flow or a zero hold → null', parseSteady('{"steps":[[-1,60]]}') === null && parseSteady('{"steps":[[1,0]]}') === null && parseSteady('{"steps":[["x",60]]}') === null);
  const s = parseSteady(JSON.stringify({ steps: [['2.5', '90'], [1, 60]], gauge: { site: 'g' } }));
  check('parse: numbers from strings, ramp defaults to 10 min, other fields kept', s.steps[0][0] === 2.5 && s.steps[0][1] === 90 && s.ramp === 10 && s.gauge.site === 'g' && s.fill === undefined);
  check('parse: ramp given, negative ramp clamped to 0', parseSteady('{"steps":[[1,60]],"ramp":4}').ramp === 4 && parseSteady('{"steps":[[1,60]],"ramp":-3}').ramp === 0);
  check('parse: fill kept only when its flow and hours are valid', parseSteady('{"steps":[[1,60]],"fill":{"q":3,"hours":2}}').fill.hours === 2
    && parseSteady('{"steps":[[1,60]],"fill":{"q":3,"hours":0}}').fill === undefined && parseSteady('{"steps":[[1,60]],"fill":{"q":-1,"hours":2}}').fill === undefined);
  // FloodSim/EXP-2026-142: the second inflow is opt-in; absent or malformed means one inflow, as before
  check('inflow2: absent or malformed → null; valid → point and scale', steadyInflow2(parseSteady('{"steps":[[1,60]]}')) === null
    && [{ at: [1] , scale: 1 }, { at: [1, 2], scale: 0 }, { at: [1, 2], scale: -1 }, { at: ['a', 2], scale: 1 }, { at: [1, 2] }].every(j => steadyInflow2(parseSteady(JSON.stringify({ steps: [[1, 60]], inflow2: j }))) === null)
    && JSON.stringify(steadyInflow2(parseSteady('{"steps":[[1,60]],"inflow2":{"at":[-75.6,39.7],"scale":0.85}}'))) === JSON.stringify({ at: [-75.6, 39.7], scale: 0.85 }));
  check('parse: a step that is not a pair, or steps that are not a list of pairs → null, never a throw', ['{"steps":[5]}', '{"steps":[null]}', '{"steps":[[1]]}', '{"steps":[{}]}', '{"steps":"abc"}', '[]', '5', 'null'].every(t => { try { return parseSteady(t) === null; } catch { return false; } }));
}
{
  const s = parseSteady(JSON.stringify({ steps: [[8, 60], [2, 60], [4, 10]], ramp: 10 })), w = stepWindows(s), q = steadyFlow(s);
  check('minutes: the sum of the holds', steadyMinutes(s) === 130);
  check('windows: the first step has no ramp; later holds start after it', w[0].t0 === 0 && w[0].t1 === 3600 && w[1].t0 === 4200 && w[1].t1 === 7200);
  check('windows: the ramp is at most half of a short step', w[2].t0 === 7200 + 300 && w[2].t1 === 7800);
  check('flow: held on each step', q(0) === 8 && q(3599) === 8 && q(4200) === 2 && q(7199) === 2 && q(7500) === 4);
  check('flow: linear across the ramp, down and up', near(q(3900), 5) && near(q(3600), 8) && near(q(7350), 3));
  check('flow: the last step holds after the end', q(7800) === 4 && q(1e9) === 4);
  let ok = true, prev = q(0); for (let t = 1; t <= 7800; t++) { const v = q(t); if (!(v >= 2 && v <= 8) || Math.abs(v - prev) > 6 / 600 + 1e-9) ok = false; prev = v; }
  check('flow: continuous, inside the stepped range, never faster than the ramp', ok);
  // the volume delivered: holds plus trapezoid ramps
  let vol = 0; for (let t = 0; t < 7800; t++) vol += (q(t) + q(t + 1)) / 2;
  check('flow: volume in = holds + ramps', near(vol, 8 * 3600 + 5 * 600 + 2 * 3000 + 3 * 300 + 4 * 300, 1e-6), `${vol.toFixed(1)} m³`);
  const z = steadyFlow(parseSteady('{"steps":[[3,30]],"ramp":0}'));
  check('flow: one step, no ramp', z(0) === 3 && z(1799) === 3 && z(5000) === 3);
}

// ---- src/steady.js, the steady test's river entry (RT-3)
{
  const map = [{ at: [10, 0], name: 'Mill Creek' }, { at: [400, 0], name: 'Side Branch' }];
  check('steady entry: the mapped entry near the inflow point', steadyEntryAt(map, [30, 2], 50).name === 'Mill Creek');
  const far = steadyEntryAt(map, [200, 1], 50);
  check('steady entry: no mapped entry near it: the inflow point itself, not a far side stream', far.fromStem && far.at[0] === 200 && far.at[1] === 1);
  const none = steadyEntryAt([], [5, 0], 50);
  check('steady entry: no mapped river at all: the inflow point', none.fromStem && none.at[0] === 5);
  check('steady entry: no inflow point given: the first mapped entry, as before', steadyEntryAt(map, null, 50).name === 'Mill Creek' && steadyEntryAt([], null, 50) === null);
}
// ---- src/steady.js, plan A15 settle (CHI FLOOD-WALLS-PLAN): known answers
{
  const s = parseSteady(JSON.stringify({ steps: [[1382, 240]], fill: { q: 1382, hours: 8 }, settle: {} }));
  check('settle: defaults 1 cm/h, 24 h cap, start level on, 5 cm wet floor', s.settle.change === 0.01 && s.settle.capHours === 24 && s.settle.startLevel === true && s.settle.wetMin === 0.05);
  check('settle: budget = cap - fill - steps (24 - 8 - 4 = 12 h)', settleBudgetH(s) === 12);
  check('settle: absent → undefined, no budget; no fill → no budget', parseSteady('{"steps":[[1,60]]}').settle === undefined && settleBudgetH(parseSteady('{"steps":[[1,60]]}')) === 0
    && settleBudgetH(parseSteady('{"steps":[[1,60]],"settle":{}}')) === 0);
  check('settle: cap below fill + steps → no extra hours, never negative', settleBudgetH(parseSteady('{"steps":[[1,600]],"fill":{"q":1,"hours":20},"settle":{"capHours":24}}')) === 0);
  check('settle: startLevel false and a custom limit kept', (() => { const t = parseSteady('{"steps":[[1,60]],"fill":{"q":1,"hours":2},"settle":{"startLevel":false,"change":0.02,"capHours":10}}').settle; return !t.startLevel && t.change === 0.02 && t.capHours === 10; })());
}
{
  // a 6 x 3 bed: a valley at 10 m joined to the outlet column (x = 5), a hollow at 9 m behind a 12 m ridge, a wall cell
  const nx = 6, ny = 3, z = Float64Array.from([
    10, 10, 12, 10, 10, 10,
     9, 10, 12, 10, 11, 10,
    10, 10, 12, 10, 10, NaN]);
  const d = fillToLevel(z, nx, ny, [5, 11], 11.0);
  check('fill: connected low ground filled to the level, depth = level - bed', near(d[3], 1) && near(d[9], 1) && near(d[15], 1) && near(d[5], 1));
  check('fill: ground at or above the level stays dry', d[10] === 0 && d[2] === 0);
  check('fill: a hollow behind a higher ridge is not filled', d[6] === 0 && d[0] === 0);
  check('fill: a no-data cell is never filled', d[17] === 0);
  const m = new Uint8Array(nx * ny).fill(1); m[3] = 0;
  const dm = fillToLevel(z, nx, ny, [5], 11.0, m);
  check('fill: cells outside the mask stay dry, fill goes round them', dm[3] === 0 && near(dm[9], 1));
  check('fill: a seed above the level fills nothing', fillToLevel(z, nx, ny, [2], 11.0).every(v => v === 0));
}
{
  // a basin that relaxes towards its level: level(t) = 2 - a e^(-t/τ), a = 0.5 m, τ = 3 h. The change over hour t-1..t
  // is a e^(-(t-1)/τ)(1 - e^(-1/τ)), under 1 cm once t - 1 > τ ln(a (1 - e^(-1/τ)) / 0.01) = 7.95, so at hour 9
  const a = 0.5, tau = 3, N = 400, lv = (t) => 2.0 - a * Math.exp(-t / tau);
  const s = parseSteady(JSON.stringify({ steps: [[1, 60]], fill: { q: 1, hours: 2 }, settle: { capHours: 24 } }));
  const h = (t) => { const x = new Float32Array(N); for (let k = 0; k < N; k++) x[k] = k < 380 ? lv(t) : 0.01; return x; };
  let hour = 2, extra = 0, out;
  for (;;) { const m = settleStat(h(hour - 1), h(hour)); out = settleNext(s, m, extra); if (out !== 'more') break; hour++; extra++; }
  check('settle: an exponential fill stops at the first hour its change is under 1 cm', out === 'settled' && hour === 9, `hour ${hour}`);
  const st = settleStat(h(1), h(2));
  check('settle: stats over cells wet at both ends only, mean rise positive', st.n === 380 && st.wet1 === 380 && st.rise > 0);
  const slow = parseSteady(JSON.stringify({ steps: [[1, 60]], fill: { q: 1, hours: 2 }, settle: { capHours: 5 } }));
  hour = 2; extra = 0; const far = (t) => { const x = new Float32Array(N); for (let k = 0; k < N; k++) x[k] = 1 + 0.1 * t; return x; };
  for (;;) { out = settleNext(slow, settleStat(far(hour - 1), far(hour)), extra); if (out !== 'more') break; hour++; extra++; }
  check('settle: a river still rising 10 cm/h stops at the cap, unsettled, with fill + steps + extra = cap', out === 'cap' && 2 + extra + 1 === 5, `extra ${extra}`);
  check('settle: falling water counts too (|change|)', settleStat(Float32Array.of(1, 1), Float32Array.of(0.8, 0.8)).p95 > 0.19);
  check('settle: nothing wet at both ends → Infinity, never settled', settleStat(Float32Array.of(0, 1), Float32Array.of(1, 0)).p95 === Infinity);
}

// ---- benchmarks/rating/score.mjs
const T0 = Date.UTC(2000, 0, 1), FT = 0.3048, CFS = 0.028316846592;
const rating = (q) => 100 + 0.6 * Math.log(q);          // the reach's true level (m) at flow q: straight on log Q, so the scorer's interpolation is exact
const power = (q) => 100 + 0.8 * q ** 0.4;              // a power-law rating, as real reaches are nearer to
const STEPS = [[40, 120], [20, 120], [10, 120], [5, 120], [2.5, 120], [1.25, 120], [0.6, 120]];
/** A filed run of a reach that follows `level(q)` exactly, sampled each simulated minute. `opt.mutate(k, t, row)` edits a sample. */
function synthRun({ level = rating, steps = STEPS, dt = 60, gaugeShare = 1, outletShare = 0.5, cells = [5, 20, 45, 80], mutate } = {}) {
  const s = parseSteady(JSON.stringify({ steps, ramp: 10 })), q = steadyFlow(s), T = steadyMinutes(s) * 60;
  const t = [], wse = [], series = []; let vol = 0;
  for (let k = 0; k * dt <= T; k++) {
    const tt = k * dt; if (k) for (let u = tt - dt; u < tt; u++) vol += (q(u) + q(u + 1)) / 2 * gaugeShare;
    let row = cells.map(() => level(q(tt))); if (mutate) row = mutate(k, tt, row) ?? row;
    t.push(T0 + tt * 1000); wse.push(row); series.push([tt, vol, vol, 0]);
  }
  return { gaugeCells: { gauges: [{ cells: cells.map(distM => ({ distM })), t, wse }] }, lines: [{ name: 'gauge section', series }, { name: 'outlet section', series: series.map(([a, v]) => [a, v * outletShare, v * outletShare, 0]) }], summary: {} };
}
/** The project's rt1.json: measurements on the true rating, datum 90 m, Q2 = 40 m³/s, Q_mean = 2 m³/s. */
function synthRt1({ qs = [38, 30, 24, 21, 15, 9, 6, 3, 2.2, 1.5, 0.9, 0.7], steps = STEPS, rated = 'Good', datumAcyM = 0 } = {}) {
  return { site: { id: 'TEST' }, config: 'A', steps, datum: 90, datumAcyM, q2Cfs: 40 / CFS, qMean: 2,
    measurements: qs.map((q, i) => ({ time: `2020-01-${String(i + 1).padStart(2, '0')}`, q, gh: rating(q) - 90, rated })) };
}
{
  check('verdict: fewer than 3 errors is Insufficient', verdict([]).verdict === 'Insufficient' && verdict([0, 0]).verdict === 'Insufficient');
  check('verdict: the registered thresholds', THRESHOLDS.bias[0] === 0.15 && THRESHOLDS.bias[1] === 0.30 && THRESHOLDS.rmse[0] === 0.20 && THRESHOLDS.rmse[1] === 0.30);
  check('verdict: Passed at the edge, Qualified past it, Failed beyond', verdict([0.149, 0.149, 0.149]).verdict === 'Passed' && verdict([0.151, 0.151, 0.151]).verdict === 'Qualified'
    && verdict([0.299, 0.299, 0.299]).verdict === 'Qualified' && verdict([0.31, 0.31, 0.31]).verdict === 'Failed' && verdict([-0.31, -0.31, -0.31]).verdict === 'Failed');
  check('verdict: RMSE can fail a row whose bias is zero', verdict([0.35, -0.35, 0.35, -0.35]).verdict === 'Failed' && verdict([0.25, -0.25, 0.25, -0.25]).verdict === 'Qualified');
}
{
  const out = score(synthRt1(), synthRun());
  check('exact reach: every step steady', out.steady === 'all steps steady' && out.levels.every(l => l.steady && l.driftMm === 0), out.steady);
  check('exact reach: the step levels are the rating', out.levels.every(l => near(l.z, rating(l.q), 1e-9)));
  check('exact reach: gauge-section flow is the inflow', out.levels.every(l => Math.abs(l.qGauge / l.q - 1) < 1e-3));
  const worst = Math.max(...out.measurements.map(m => Math.abs(m.e)));
  check('exact reach: no error at any measurement, high and mid rows Passed at zero', worst < 1e-3 && out.rows.high.verdict === 'Passed' && out.rows.mid.verdict === 'Passed' && out.rows.high.biasM === 0 && out.rows.mid.rmseM === 0, `worst ${(worst * 1000).toFixed(1)} mm`);
  check('bands: high from Q2/2, mid from Q_mean, low below (reported, not scored)', out.measurements.filter(m => m.band === 'high').length === 4 && out.measurements.filter(m => m.band === 'mid').length === 5
    && out.measurements.filter(m => m.band === 'low').length === 3 && out.rows.low.scored === false);
  check('observed level = gage height + datum', out.measurements.every((m, i) => near(m.obs, +rating(synthRt1().measurements[i].q).toFixed(3), 1e-9)));
  check('rating shape: the model and the measured points give the same slope on the same reach', out.shape.model != null && Math.abs(out.shape.model - out.shape.measured) < 0.05, `${out.shape.model} vs ${out.shape.measured}`);
}
{
  const rt1 = synthRt1(), U = score(rt1, synthRun()).measurements.map(m => m.U);
  const at = (off) => score(rt1, synthRun({ level: q => rating(q) + off }));
  const hi = at(0.25), lo = at(-0.25), far = at(0.6);
  check('offset +0.25 m: Qualified, bias = offset less U_obs', hi.rows.high.verdict === 'Qualified' && hi.rows.mid.verdict === 'Qualified' && hi.rows.high.biasM > 0.15 && hi.rows.high.biasM < 0.25, `high bias ${hi.rows.high.biasM}`);
  check('offset −0.25 m: the same size, negative', near(lo.rows.high.biasM, -hi.rows.high.biasM, 0.002) && lo.rows.mid.verdict === 'Qualified');
  check('offset +0.6 m: Failed', far.rows.high.verdict === 'Failed' && far.rows.mid.verdict === 'Failed');
  const small = score(rt1, synthRun({ level: q => rating(q) + Math.min(...U) / 2 }));
  check('errors inside U_obs count as zero', small.measurements.every(m => m.eNet === 0) && small.rows.high.biasM === 0);
  check('U_obs: at least the gage-height term, larger with a worse measurement rating', U.every(u => u >= +(0.01 * FT).toFixed(3))
    && score(synthRt1({ rated: 'Fair' }), synthRun()).measurements[0].U > score(synthRt1({ rated: 'Excellent' }), synthRun()).measurements[0].U);
  check('U_obs: the datum accuracy is folded in', score(synthRt1({ datumAcyM: 0.1 }), synthRun()).measurements.every(m => m.U >= 0.1));
}
{
  // the 10 m³/s step still rising 0.5 mm a minute through its hold
  const w = stepWindows(parseSteady(JSON.stringify({ steps: STEPS, ramp: 10 })))[2];
  const out = score(synthRt1(), synthRun({ mutate: (k, t, row) => (t > w.t0 && t <= w.t1 ? row.map(v => v + (t - w.t1) / 60 * 0.0005) : row) }));
  const step = out.levels[2], hit = out.measurements.filter(m => m.q > 5 && m.q < 20);
  check('a drifting step is not steady', step.steady === false && step.steadyLevel === false && step.driftMm >= 1, `drift ${step.driftMm} mm`);
  check('measurements bracketed by it are not scored, and say why', hit.length === 3 && hit.every(m => m.model == null && m.eNet == null && /steady/.test(m.why)));
  check('the others are still scored', out.measurements.filter(m => m.q >= 20).every(m => m.eNet === 0) && out.rows.high.verdict === 'Passed');
}
{
  // 7 % of the flow passing round the gauge section (the Boulder Creek runs of 16 Nov)
  const out = score(synthRt1(), synthRun({ gaugeShare: 0.93 }));
  check('gauge section short of the inflow by 7 %: no step steady, both rows Insufficient', out.levels.every(l => !l.steady && l.steadyLevel && !l.steadyFlow) && out.rows.high.verdict === 'Insufficient' && out.rows.mid.verdict === 'Insufficient');
  const none = score(synthRt1(), { ...synthRun(), lines: [] });
  check('no gauge section recorded: not steady', none.levels.every(l => !l.steady));
}
{
  // EXP-2026-709: outlet short of the inflow (river EXP-114, PA 01452000: 30 % out of the box sides) is flagged per step
  const full = score(synthRt1(), synthRun({ outletShare: 1 })), lose = score(synthRt1(), synthRun({ outletShare: 0.7 }));
  check('side loss: an outlet passing the inflow flags nothing', full.sideLoss.steps.length === 0 && full.levels.every(l => near(l.outletShare, 1, 2e-3)));
  check('side loss: 30 % lost flags every steady step at share 0.7', lose.sideLoss.steps.length === STEPS.length && lose.sideLoss.steps.every(s => near(s.outletShare, 0.7, 2e-3)), JSON.stringify(lose.sideLoss.steps[0]));
  check('side loss: a flag only (steady and the rows unchanged)', lose.steady === full.steady && JSON.stringify(lose.rows) === JSON.stringify(full.rows));
  // Core cycle 5 (river's report): rt2/score.mjs (used by rt3/p2.mjs) reports outletShare too, and nothing else changes
  const r2f = scoreRt2(synthRt1(), synthRun({ outletShare: 1 })), r2l = scoreRt2(synthRt1(), synthRun({ outletShare: 0.7 }));
  check('rt2: outletShare filled (1.0 and 0.7)', r2f.levels.every(l => near(l.outletShare, 1, 2e-3)) && r2l.levels.every(l => near(l.outletShare, 0.7, 2e-3)), JSON.stringify(r2l.levels[0]));
  check('rt2: outletShare is a reported field only (steady flags and rows unchanged)', JSON.stringify(r2l.levels.map(l => [l.steadyLevel, l.steadyFlow])) === JSON.stringify(r2f.levels.map(l => [l.steadyLevel, l.steadyFlow])) && JSON.stringify(r2l.rows) === JSON.stringify(r2f.rows));
  check('side loss: no outlet section says so', /no outlet/.test(score(synthRt1(), { ...synthRun(), lines: synthRun().lines.slice(0, 1) }).sideLoss.why));
}
{
  // a dry gauge (the Pennsauken A run of 16 Nov: a road embankment in the terrain dams the creek above the gauge)
  const out = score(synthRt1(), synthRun({ gaugeShare: 0, mutate: (k, t, row) => row.map(() => null) }));
  check('dry gauge: no level, no step steady, nothing scored', out.levels.every(l => !l.steady && l.wetCells === 0) && out.rows.high.verdict === 'Insufficient' && out.measurements.every(m => m.eNet == null));
  check('measurements outside the stepped range are not scored', score(synthRt1({ qs: [60, 50, 45, 0.3, 0.2, 0.1] }), synthRun()).measurements.every(m => m.eNet == null && /outside/.test(m.why)));
  const far = score(synthRt1(), synthRun({ mutate: (k, t, row) => row.map((v, m) => (m === 3 ? v + 5 : v)) }));
  check('cells beyond 50 m of the gauge are not read', far.gaugeCellsWithin50m === 3 && far.rows.high.biasM === 0);
}

// ---- Revision 4
{
  const W = stepWindows(parseSteady(JSON.stringify({ steps: STEPS, ramp: 10 })));
  // README: "gauge level changes < 1 mm over 10 min": the range of the readings, not the two end readings
  const osc = score(synthRt1(), synthRun({ mutate: (k, t, row) => { const w = W.find(x => t > x.t1 - 600 && t <= x.t1); return w ? row.map(v => v + 0.05 * Math.sin(Math.PI * (t - (w.t1 - 600)) / 300)) : row; } }));
  check('steady: a level swinging ±5 cm inside the last 10 min is not steady, though its end readings agree', osc.levels.every(l => !l.steady && !l.steadyLevel && l.driftMm > 90) && osc.rows.high.verdict === 'Insufficient', `drift ${osc.levels[0].driftMm} mm`);
  const sparse = score(synthRt1(), synthRun({ dt: 1200 }));
  check('steady: too few readings in the window is not steady, even on an exact reach', sparse.levels.every(l => !l.steady && l.samples < 5 && l.driftMm === null));
  const gap = score(synthRt1(), synthRun({ mutate: (k, t, row) => (t === W[1].t1 - 300 ? row.map(() => null) : row) }));
  check('steady: a reading with no water inside the window is not steady', gap.levels[1].steady === false && gap.levels[0].steady === true);
  check('steady: a rise just under 1 mm passes, just over fails', score(synthRt1(), synthRun({ mutate: (k, t, row) => row.map(v => v + t * 0.0009 / 600) })).levels.every(l => l.steady)
    && score(synthRt1(), synthRun({ mutate: (k, t, row) => row.map(v => v + t * 0.0012 / 600) })).levels.every(l => !l.steady));
}
{
  // the level is the median of the wet cells: where few are left it can jump to a pool above the channel (Plum Creek A)
  const W = stepWindows(parseSteady(JSON.stringify({ steps: STEPS, ramp: 10 })));
  const out = score(synthRt1(), synthRun({ mutate: (k, t, row) => (t > W[6].t0 ? row.map(v => v + 0.6) : row) }));
  check('a step whose level is above a higher flow\'s has no usable level', out.levels[6].rising === false && !out.levels[6].steady && out.levels.slice(0, 6).every(l => l.rising && l.steady));
  check('the rating shape starts from the lowest usable step, not from it', out.shape.h0.model.q === STEPS[5][0] && out.shape.model != null);
  check('measurements beside it are not scored; the rest are', out.measurements.filter(m => m.q < STEPS[5][0]).every(m => m.eNet == null) && out.rows.high.verdict === 'Passed' && out.rows.mid.verdict === 'Passed');
}
{
  const a = score(synthRt1(), synthRun()), b = score(synthRt1(), synthRun({ level: q => rating(q) + (q < 1 ? 0.2 : 0.05) }));
  check('rating shape: the measured slope does not move when only the model does', a.shape.measured === b.shape.measured && a.shape.h0.measured.z === b.shape.h0.measured.z && a.shape.model !== b.shape.model, `${a.shape.measured}`);
  check('rating shape: each base is reported', near(a.shape.h0.model.z, +rating(0.6).toFixed(3), 1e-9) && a.shape.h0.model.q === 0.6 && a.shape.h0.measured.q === 0.7);
}
{
  check('setup: an exact reach is ok', score(synthRt1(), synthRun()).setup === 'ok' && score(synthRt1(), synthRun()).revision === 4);
  check('setup: a dry gauge at the top step is invalid (Pennsauken A)', /^invalid: no water/.test(score(synthRt1(), synthRun({ gaugeShare: 0, mutate: (k, t, row) => row.map(() => null) })).setup));
  check('setup: most of the top flow missing the gauge section is invalid', /^invalid: the gauge section passes 30 %/.test(score(synthRt1(), synthRun({ gaugeShare: 0.3 })).setup));
  check('setup: no gauge section is invalid', /^invalid: no gauge section/.test(score(synthRt1(), { ...synthRun(), lines: [] }).setup));
  check('setup: 7 % missing is a steady failure, not an invalid setup', score(synthRt1(), synthRun({ gaugeShare: 0.93 })).setup === 'ok');
}
{
  // README: "One extra mid-level run checks the interpolation (diagnostic)." No project has that level. The scorer's
  // straight line on log Q reads a curved rating high; the smooth curve through the same steps says by about how much.
  const rt1 = { ...synthRt1(), measurements: synthRt1().measurements.map(m => ({ ...m, gh: power(m.q) - 90 })) };
  const pw = score(rt1, synthRun({ level: power })), ms = pw.measurements.filter(m => m.e != null);
  const worst = Math.max(...ms.map(m => m.e));
  check('interpolation: on a power-law rating the straight line reads high everywhere', ms.every(m => m.e >= 0) && worst > 0.02 && worst < 0.04, `up to ${(worst * 1000).toFixed(0)} mm with steps a factor of 2 apart`);
  check('interpolation: the diagnostic finds that gap to within 1 cm at every measurement', ms.every(m => Math.abs(m.interpM - m.e) < 0.01), `largest miss ${(Math.max(...ms.map(m => Math.abs(m.interpM - m.e))) * 1000).toFixed(0)} mm`);
  check('interpolation: reported on each row, and no verdict uses it', pw.rows.high.interpM > 0 && pw.rows.mid.interpM > 0 && near(pw.rows.high.biasM, ms.filter(m => m.band === 'high').reduce((a, m) => a + m.eNet, 0) / 4, 0.002));
  check('interpolation: none on a rating that is straight on log Q', score(synthRt1(), synthRun()).measurements.every(m => m.interpM == null || Math.abs(m.interpM) < 1e-3));
  const c = curve(STEPS.map(([q]) => ({ q, z: power(q) })));
  let mono = true; for (let q = 0.6, prev = -Infinity; q <= 40; q *= 1.01) { const v = c(q); if (!(v >= prev)) mono = false; prev = v; }
  check('curve: through every step, rising between them, nothing outside them', STEPS.every(([q]) => near(c(q), power(q), 1e-9)) && mono && Number.isNaN(c(41)) && Number.isNaN(c(0.5)) && Number.isNaN(curve([{ q: 1, z: 1 }])(1)));
}

{
  // the reference against itself
  const ms = synthRt1({ qs: [38, 30, 24, 21, 15, 9, 6, 3, 2.2, 1.5, 0.9, 0.7, 0.65, 12, 4.5, 1.1] }).measurements;
  check('reference: points on one rating have no scatter', referenceScatter(ms) < 1e-9 && score(synthRt1(), synthRun()).reference.stable === true);
  // a bed that sits 0.6 m higher on every other visit
  const moved = ms.map((m, i) => ({ ...m, gh: m.gh + (i % 2 ? 0.6 : 0) })), sc = referenceScatter(moved);
  check('reference: a bed 0.6 m higher on every other visit is not stable', sc > 0.25 && sc < 0.45 && score({ ...synthRt1(), measurements: moved }, synthRun()).reference.stable === false, `${sc.toFixed(2)} m`);
  check('reference: too few points to say', Number.isNaN(referenceScatter(ms.slice(0, 7))) && score(synthRt1({ qs: [30, 20, 10] }), synthRun()).reference.stable === null);
  const run = synthRun(); run.gaugeCells.gauges[0].cells.forEach((c, m) => { c.lidar = 99 + m; c.bed = 98.5 + m; });
  const u = score({ ...synthRt1(), measurements: synthRt1().measurements.map((m, i) => (i < 2 ? { ...m, gh: 8 } : m)) }, run).reference;
  check('reference: measured levels under the lowest gauge-cell bed of the model are counted, by band', u.modelBedLowM === 98.5 && u.measuredUnderBed.all === 2 && u.measuredUnderBed.high === 2 && u.measuredUnderBed.mid === 0);
}

console.log(fails ? `\n${fails} FAILED` : '\nall rating tests passed');
process.exit(fails ? 1 : 0);
