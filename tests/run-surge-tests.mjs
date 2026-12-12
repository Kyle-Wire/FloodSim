// Storm surge replay tests (benchmarks/surge/FASTLOOP.md): the gauge record guard on NOAA's own Sandy records.
// Sandy Hook (8531680) stopped reporting at 23:36 UTC on 29 Oct 2012, on the rising limb; The Battery (8518750) read
// through the peak (3.44 m NAVD88 at 01:24 UTC on 30 Oct).
//   node tests/run-surge-tests.mjs
import { readFileSync } from 'node:fs';
import { replayInflow, dailyFlows } from '../src/inflow.js';
import { edgeGaps } from '../src/waterlevels.js';
import { classify } from '../benchmarks/surge/score.mjs';
import { throughFlow, closedBasin } from '../benchmarks/surge/stage-head-sandbox.mjs';
import { recordFault, blendWaterLevels, liftWaterLevel, tideGaugesNear, levelAt } from '../src/history.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) fails++; };
const fx = JSON.parse(readFileSync(new URL('./fixtures/coops-sandy-2012.json', import.meta.url), 'utf8')).stations;
const wl = (id) => ({ t: fx[id].t.map(s => Date.parse(s.replace(' ', 'T') + 'Z')), v: fx[id].v });
const w0 = Date.parse('2012-10-28T00:00Z'), w1 = Date.parse('2012-10-30T23:59Z');

{
  const hook = wl('8531680'), bat = wl('8518750');
  const why = recordFault(hook, w0, w1, { stepMin: 30 });
  check('Sandy Hook, Sandy: the record that stops on its highest reading is a fault', /stops at 2012-10-29 23:36 UTC on its highest reading \(3\.1[78] m\)/.test(why ?? ''), why ?? 'no fault');
  check('The Battery, Sandy: a complete record is not a fault', recordFault(bat, w0, w1, { stepMin: 30 }) === null, String(recordFault(bat, w0, w1, { stepMin: 30 })));
  const pk = Math.max(...bat.v), held = levelAt(hook, Date.parse('2012-10-30T01:24Z'));
  check('what the guard is for: holding Sandy Hook\'s last reading sits below The Battery\'s peak', pk - held > 0.2 && Math.abs(pk - 3.44) < 0.02, `Battery ${pk.toFixed(2)} m, Sandy Hook held ${held.toFixed(2)} m`);
  // a gap beside the peak, then readings again
  const cut = { t: bat.t.filter(t => t < Date.parse('2012-10-30T00:30Z') || t > Date.parse('2012-10-30T04:00Z')), v: [] }; cut.v = cut.t.map(t => levelAt(bat, t));
  check('a gap beside the highest reading is a fault', /a gap from/.test(recordFault(cut, w0, w1, { stepMin: 30 }) ?? ''), String(recordFault(cut, w0, w1, { stepMin: 30 })));
  // a gap far from the peak is not
  const far = { t: bat.t.filter(t => t < Date.parse('2012-10-28T06:00Z') || t > Date.parse('2012-10-28T12:00Z')), v: [] }; far.v = far.t.map(t => levelAt(bat, t));
  check('a gap a day before the peak is not a fault', recordFault(far, w0, w1, { stepMin: 30 }) === null);
  const dense = (f) => { const t = [], v = []; for (let ms = w0; ms <= w1; ms += 360e3) { t.push(ms); v.push(f(ms)); } return { t, v }; };
  check('a complete record whose highest reading is its last (a rising tide at the window end) is not a fault', recordFault(dense(ms => (ms - w0) / (w1 - w0)), w0, w1) === null);
  const thin = dense(ms => Math.sin(ms / 7e6)); thin.t = thin.t.slice(0, 200); thin.v = thin.v.slice(0, 200); thin.v[10] = 5;
  check('a record covering under half the window is a fault', /% of the window/.test(recordFault(thin, w0, w1) ?? ''), String(recordFault(thin, w0, w1)));
  check('no readings is a fault', recordFault({ t: [], v: [] }, w0, w1) === 'no readings');
}
{ // nearest-first list
  const stations = [{ id: 'A', name: 'far', lat: 40.7, lng: -74.0 }, { id: 'B', name: 'near', lat: 40.47, lng: -74.01 }, { id: 'C', name: 'out', lat: 35, lng: -75 }];
  const fetcher = async () => ({ json: async () => ({ stations }) });
  const g = await tideGaugesNear(-74.0, 40.5, fetcher, 100);
  check('tide gauges near: nearest first, the distant one left out', g.map(x => x.id).join() === 'B,A', g.map(x => `${x.id} ${x.km.toFixed(0)} km`).join(', '));
}
{ // S2: distance-weighted blend of complete records
  const mk = (peak, datum = 'NAVD88') => { const t = [], v = []; for (let ms = w0; ms <= w1; ms += 360e3) { t.push(ms); v.push(peak * Math.exp(-(((ms - (w0 + w1) / 2) / 2e7) ** 2))); } return { t, v, datum, station: 'S' + peak }; };
  const a = mk(3), b = mk(2);
  check('blend: one record returns itself (off = the nearest gauge, unchanged)', blendWaterLevels([{ wl: a, km: 5 }]) === a);
  const eq = blendWaterLevels([{ wl: a, km: 10 }, { wl: b, km: 10 }]);
  check('blend: two gauges at the same distance give the mean', Math.abs(Math.max(...eq.v) - 2.5) < 1e-3, Math.max(...eq.v).toFixed(3));
  const nr = blendWaterLevels([{ wl: a, km: 2 }, { wl: b, km: 40 }]);
  check('blend: a gauge 20 times closer takes nearly all the weight', Math.max(...nr.v) > 2.99 && nr.blend.gauges[0].weight > 0.99, `${Math.max(...nr.v).toFixed(3)} m, weight ${nr.blend.gauges[0].weight}`);
  check('blend: a gauge beyond the reach is left out', blendWaterLevels([{ wl: a, km: 10 }, { wl: b, km: 90 }]) === a);
  check('blend: a gauge on another datum is left out', blendWaterLevels([{ wl: a, km: 10 }, { wl: mk(2, 'MSL'), km: 12 }]) === a);
  check('blend: the result lies between its members at every time', eq.v.every((x, i) => x <= a.v[i] + 1e-12 && x >= b.v[i] - 1e-12) && eq.t.length === a.t.length);
}
{ // S3: reanalysis lift
  const t = [], v = []; for (let ms = w0; ms <= w1; ms += 360e3) { t.push(ms); v.push(0.6 * Math.sin(ms / 7.1e6) + 2.4 * Math.exp(-(((ms - (w0 + w1) / 2) / 1.5e7) ** 2))); }
  const wl0 = { t, v, datum: 'NAVD88', station: 'X' }, up = liftWaterLevel(wl0, 0.5);
  check('lift: 0 returns the record itself (off = unchanged)', liftWaterLevel(wl0, 0) === wl0);
  check('lift: the peak rises by the whole lift', Math.abs(Math.max(...up.v) - Math.max(...v) - 0.5) < 1e-9, (Math.max(...up.v) - Math.max(...v)).toFixed(3));
  const sorted = [...v].sort((a, b) => a - b), ref = sorted[sorted.length >> 1];
  check('lift: readings at or below the median level are untouched', v.every((x, i) => x > ref || up.v[i] === x));
  check('lift: never lowers a reading for a positive lift and keeps the order of levels', v.every((x, i) => up.v[i] >= x) && up.lift.m === 0.5);
  const dn = liftWaterLevel(wl0, -0.3);
  check('lift: a negative lift lowers the peak by that much', Math.abs(Math.max(...dn.v) - Math.max(...v) + 0.3) < 1e-9);
}
{ // P5: river inflow in a dated replay
  check('replay inflow: off by default (as set)', replayInflow('', true) === '' && replayInflow(undefined, true) === '');
  check('replay inflow: recorded and none apply to a historic storm', replayInflow('recorded', true) === 'recorded' && replayInflow('none', true) === 'none');
  check('replay inflow: a design storm keeps its settings', replayInflow('recorded', false) === '' && replayInflow('none', false) === '');
  check('replay inflow: an unknown value is off', replayInflow('zero', true) === '');
  { // daily-means fallback for recorded replays (EXP-2026-403): parse, noon placement, cfs -> m3/s, the URL asked for
    let url = ''; const fake = async (u) => { url = u; return { ok: true, json: async () => ({ value: { timeSeries: [{ values: [{ value: [
      { dateTime: '2012-10-29T00:00:00.000', value: '54' }, { dateTime: '2012-10-30T00:00:00.000', value: '68' }, { dateTime: '2012-10-31T00:00:00.000', value: '-999999' }] }] }] } }) }; };
    const d = await dailyFlows('01209500', Date.parse('2012-10-29T12:00Z'), Date.parse('2012-10-30T12:00Z'), fake);
    check('daily flows: two valid days, missing value dropped', d.length === 2);
    check('daily flows: placed at noon UTC', d[0].t === Date.parse('2012-10-29T12:00:00Z'));
    check('daily flows: cfs to m3/s', Math.abs(d[1].q - 68 * 0.0283168466) < 1e-6);
    check('daily flows: asks the dv service for mean discharge with a day either side', /\/dv\/\?/.test(url) && /statCd=00003/.test(url) && /startDT=2012-10-28/.test(url) && /endDT=2012-10-31/.test(url));
    let bad = false; try { await dailyFlows('x', 0, 0, async () => ({ ok: false, status: 503 })); } catch { bad = true; }
    check('daily flows: a failed request throws (the caller leaves the entry dry with a warning)', bad);
  }
}
{ // P6: a held water level is still water outside (benchmarks/surge/stage-head-sandbox.mjs; answers fixed there)
  const off = throughFlow(1, false), on = throughFlow(1, true);
  check('stage head: off (default) keeps the old edge: level held, head above the sea (the fault, for the record)', Math.abs(off.edgeLevel - 1) < 0.005 && off.edgeHead > 1.2, `head ${off.edgeHead.toFixed(3)} m, stagnation ${off.stagnation.toFixed(3)} m at stage 1`);
  check('stage head: on, total head just inside the edge equals the still level outside (within 1 cm)', Math.abs(on.edgeHead - 1) < 0.01, on.edgeHead.toFixed(3));
  check('stage head: on, no stagnation point stands above the sea', on.stagnation <= 1.005, on.stagnation.toFixed(3));
  const b = closedBasin(true);
  check('stage head: on, a closed basin still follows a slow tide to its peak (within 1 cm)', Math.abs(b.basinPeak - b.edgePeak) < 0.01, `${b.basinPeak.toFixed(3)} vs ${b.edgePeak}`);
}
{ // scorer classes, frozen before the second storm
  const c = (o) => classify(o);
  check('classes: a wet mark above its ground is scored model minus surveyed', c({ observed: 3.96, ground: 3.54, model: 4.135, wet: true }).cls === 'wet-able' && Math.abs(c({ observed: 3.96, ground: 3.54, model: 4.135, wet: true }).error - 0.175) < 1e-9);
  check('classes: a wet-able mark left dry is scored at the lidar ground, flagged as a bound', (() => { const r = c({ observed: 4.42, ground: 2.6, model: 4.1, wet: false }); return r.cls === 'wet-able' && r.bound && Math.abs(r.error + 1.82) < 1e-9; })());
  check('classes: surveyed at or below the ground cannot be wet and is not scored', c({ observed: 3.962, ground: 4.342, model: 4.134, wet: false }).cls === 'cannot be wet' && c({ observed: 3.962, ground: 4.342, model: 4.134, wet: false }).error === null);
  check('classes: more than 1 m below the ground is a deck mark, out', c({ observed: 4.084, ground: 5.956, model: null, wet: false }).cls === 'deck');
  check('classes: no ground known, a wet mark is still scored and a dry one is not', c({ observed: 3, ground: null, model: 3.2, wet: true }).error > 0 && c({ observed: 3, ground: undefined, model: 3.2, wet: false }).error === null);
}
{ // edge gaps: low edge ground that does not hold the level
  const nx = 12, ny = 8, z = new Float64Array(nx * ny).fill(5), mask = new Uint8Array(nx * ny).fill(1);
  for (let i = 2; i < 5; i++) z[(ny - 1) * nx + i] = -1;   // the held channel on the south edge
  for (let i = 6; i < 9; i++) z[(ny - 1) * nx + i] = 2;    // a low gap beside it
  z[3 * nx] = 2.5;                                          // one low cell on the west edge
  const held = [2, 3, 4].map(i => (ny - 1) * nx + i), g = edgeGaps({ nx, ny, z }, mask, held, 3, 2);
  check('edge gaps: finds the unheld low runs, longest first, with length, lowest ground and side', g.length === 2 && g[0].cells === 3 && g[0].lengthM === 6 && g[0].lowest === 2 && g[0].side === 'south' && g[1].side === 'west', JSON.stringify(g));
  check('edge gaps: none when the level is below all unheld ground', edgeGaps({ nx, ny, z }, mask, held, 1.5, 2).length === 0);
  check('edge gaps: held cells and masked cells are not gaps', (() => { const m2 = Uint8Array.from(mask); m2[3 * nx] = 0; return edgeGaps({ nx, ny, z }, m2, [...held, ...[6, 7, 8].map(i => (ny - 1) * nx + i)], 3, 2).length === 0; })());
}
console.log(fails ? `\n${fails} FAILED` : '\nall surge tests passed');
process.exit(fails ? 1 : 0);
