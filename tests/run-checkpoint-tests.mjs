// Run checkpoint tests (src/checkpoint.js): object state captured and put back by path (typed arrays in place, shared
// arrays stay shared, series that grew), packing round trip, and a SWMM engine stopped half way, copied into a fresh
// engine and run on: the two finish identically, to the last bit.
//   node tests/run-checkpoint-tests.mjs
import { readFileSync } from 'node:fs';
import { captureState, applyState, pack, unpack, stateParts, partsState, swmmSnapshot, swmmRestore } from '../src/checkpoint.js';
import { loadSWMM, SWMM } from '../src/swmm.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) fails++; };

{ // a run-like object: a clock, books, a shared typed array, a growing series, a Map of totals, a function and a skip
  const shared = new Float32Array([1, 2, 3]);
  const mk = () => { const a = new Float32Array(3); return { t: 0, books: { rain: 0, out: NaN }, hmax: a, view: { hmax: a }, series: [[0, 0]], totals: new Map([['in', { v: 0 }]]), fn: () => 1, solver: { device: {} } }; };
  const live = mk(); live.t = 3600; live.books.rain = 12.5; live.books.out = Infinity; live.hmax.set(shared); live.series.push([60, 1.5], [120, 2]); live.totals.get('in').v = 7;
  const st = captureState(live, { skip: new Set(['solver']) });
  const parts = await unpack(await pack({ meta: { at: 1 }, ...stateParts('run', st) }));
  const back = partsState('run', parts), fresh = mk(), keepArr = fresh.hmax, n = applyState(fresh, back.tree, back.blobs);
  check('state: clock, books (with ±∞ / NaN), series that grew, Map totals', fresh.t === 3600 && fresh.books.rain === 12.5 && fresh.books.out === Infinity && fresh.series.length === 3 && fresh.series[2][1] === 2 && fresh.totals.get('in').v === 7, `${n} values`);
  check('state: typed arrays filled in place, so arrays shared between objects stay shared', fresh.hmax === keepArr && fresh.view.hmax === fresh.hmax && fresh.hmax[2] === 3);
  check('state: functions and skipped keys untouched', typeof fresh.fn === 'function' && fresh.solver.device && parts.meta.at === 1);
}

{ // a solver as the root: its class name is one that is skipped inside a state, but its own fields are the state
  class GPUSolver { constructor() { this.t = 0; this.vol = { rain: 0, initial: 0 }; this.acc = null; this.device = { gpu: 1 }; } }
  const live = new GPUSolver(); live.t = 2418; live.vol.rain = 3404.2; live.acc = { inf: 1.5, out: 2, clip: 0 };
  const st = captureState(live, { skip: new Set(['device']) }), parts = await unpack(await pack(stateParts('solver', st)));
  const back = partsState('solver', parts), fresh = new GPUSolver(); applyState(fresh, back.tree, back.blobs);
  check('state: a solver root keeps its clock, volumes and accumulators', fresh.t === 2418 && fresh.vol.rain === 3404.2 && fresh.acc?.inf === 1.5 && fresh.device.gpu === 1);
}

{ // SWMM: stop half way, copy into a fresh engine, run both on
  const inp = readFileSync(new URL('./fixtures/eastwick-synthetic.inp', import.meta.url), 'utf8');
  const section = (s) => inp.split(`[${s}]`)[1].split(/\n\[/)[0].split('\n').filter(l => l.trim() && !l.startsWith(';')).map(l => l.split(/\s+/)[0]);
  const juncs = section('JUNCTIONS');
  const drive = (e, t0, t1) => { // 20 L/s into every junction for the first 30 min, varying; heads after each 2 s
    const ji = juncs.map(n => e.index('NODE', n)), heads = [];
    for (let t = t0; t < t1; t += 2) { const q = t < 1800 ? 0.02 * (1 + 0.5 * Math.sin(t / 300)) : 0; for (const i of ji) e.setLatFlow(i, q); e.stride(2); heads.push(...ji.map(i => e.node('HEAD', i))); }
    return heads;
  };
  const A = await loadSWMM(); A.open(inp); drive(A, 0, 1200);
  const snap = swmmSnapshot(A), packed = await pack({ mem: snap.memory, swmm: { streams: snap.streams, t: snap.t }, ...Object.fromEntries(Object.entries(snap.files).map(([f, b]) => ['file:' + f, b])) });
  const ha = drive(A, 1200, 3600);
  const P = await unpack(packed), snap2 = { memory: P.mem, streams: P.swmm.streams, t: P.swmm.t, files: Object.fromEntries(Object.keys(P).filter(k => k.startsWith('file:')).map(k => [k.slice(5), P[k]])) };
  const B = await loadSWMM(); B.open(inp); swmmRestore(B, snap2);
  const hb = drive(B, 1200, 3600);
  let same = ha.length === hb.length; for (let i = 0; same && i < ha.length; i++) if (!Object.is(ha[i], hb[i])) same = false;
  check('SWMM: a run copied half way into a fresh engine runs on identically', same && B.t === A.t, `${ha.length.toLocaleString()} heads, t ${A.t} s, ${(packed.length / 1e6).toFixed(1)} MB packed of ${(snap.memory.length / 1e6).toFixed(1)} MB`);
  const ea = SWMM.continuity(A.finish()), eb = SWMM.continuity(B.finish());
  check('SWMM: both close with the same continuity', JSON.stringify(ea) === JSON.stringify(eb), JSON.stringify(ea)?.slice(0, 80));
}

{ // river cycle c7, EXP-2026-128: a run prepared to resume without its fill (run.warm null) gets the fill's end state and record
  // back from the checkpoint's run part alone, before anything else is applied (app/map.js resumeCheckpoint)
  const live = { t: 68800, warm: { hours: 22, h: new Float32Array([0, 1.25, 2.5]), hu: new Float32Array([0, 0.5, 1]), hv: new Float32Array(3), volumeIn: 1.2e6,
    settle: { settled: false, fillH: 20, extraH: 2, history: [{ hour: 21, p95ChangeM: 0.012 }, { hour: 22, p95ChangeM: 0.011 }] } }, gauges: new Float32Array([7, 8]) };
  const parts = await unpack(await pack(stateParts('run', captureState(live)))), rv = partsState('run', parts);
  const fresh = { t: 0, warm: null, gauges: new Float32Array(2) };
  applyState(fresh, { warm: rv.tree.warm }, rv.blobs);
  const w = fresh.warm;
  check('resume: the fill record and end state come back from the run part alone (warm was null)', w && w.hours === 22 && w.h instanceof Float32Array && w.h[2] === 2.5 && w.hu[1] === 0.5 && w.settle.history[1].hour === 22 && w.settle.settled === false && fresh.t === 0 && fresh.gauges[0] === 0);
  applyState(fresh, rv.tree, rv.blobs);
  check('resume: the rest of the run part then applies on top as before', fresh.t === 68800 && fresh.gauges[1] === 8 && fresh.warm.h[1] === 1.25);
}

console.log(fails ? `\n${fails} FAILED` : '\nall checkpoint tests passed');
process.exit(fails ? 1 : 0);
