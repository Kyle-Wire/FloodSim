// 1D–2D coupler tests with a stand-in solver and SWMM: which outfalls give their water back to the ground (an outfall
// the data placed inside the area, or one into a mapped stream) and which take it out of the model (the edge, a CSO
// interceptor, an interior pipe end the data does not call an outfall); the water an outfall takes in one interval
// comes back on its cell over the next; the books count what came back, so it is not booked as gone.
// Usage: node tests/run-coupler-tests.mjs
import { outfallCells, returnsHere, inletFlow, DESIGN_DEFAULTS } from '../src/drainage.js';
import { Coupler, startStages } from '../src/coupler.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) fails++; };

// a 20 × 20 solver grid at F = 2 over a 40 × 40 fine grid
const F = 2, nx = 20, ny = 20, W = 40, mask = new Uint8Array(nx * ny).fill(1), sim = { F, nx, ny, mask, z: new Float32Array(nx * ny) };
const node = (name, x, y, o = {}) => ({ name, p: [x, y], ground: 10, invert: 8, depth: 2, outfall: false, ...o });
const nodes = [
  node('J0', 4, 4),
  node('O1', 10, 10, { outfall: true, realOutfall: true, placed: true }),     // an endwall the outfall layer placed: returns
  node('O2', 30, 30, { outfall: true, toStream: true }),                       // synthetic, into a mapped stream: returns
  node('O3', 20, 6, { outfall: true, realOutfall: true }),                     // an interior pipe end, not in the outfall layer, combined sewer: leaves
  node('O4', 0, 20, { outfall: true, edge: true, placed: true }),              // on the model edge: leaves
  node('I5', 10, 10, { outfall: true, interceptor: true, placed: true }),      // a CSO interceptor (to the plant): leaves
];
{
  const sel = nodes.map(returnsHere);
  check('outfalls that return: placed inside the area, or into a stream; not the edge, an unplaced pipe end, an interceptor',
    JSON.stringify(sel) === JSON.stringify([false, true, true, false, false, false]), JSON.stringify(sel));
  const r = outfallCells(nodes, W, sim);
  check('each return on its solver cell (fine cell / F)', r.length === 2 && r[0].cell === 5 * nx + 5 && r[1].cell === 15 * nx + 15 && r[0].at[0] === '10,10', JSON.stringify(r));
  const t = outfallCells(nodes, W, sim, new Set([5 * nx + 5]));
  check('a cell an inlet already uses: the return moves to a free open neighbour', t[0].cell !== 5 * nx + 5 && Math.abs((t[0].cell % nx) - 5) <= 1 && Math.abs(((t[0].cell / nx) | 0) - 5) <= 1, JSON.stringify(t[0]));
}

// the coupler: one inlet at J0 draining to the endwall O1 (returns) and nothing else; SWMM stands in
{
  const net = { nodes, pipes: [], inlets: [{ node: 0, cell: 2 * nx + 2, grates: 1 }], opts: DESIGN_DEFAULTS };
  const Q = { O1: 0.5, O2: 0, O3: 0.2, O4: 0, I5: 0.1 }; // m³/s into each outfall during the stride
  const idx = new Map(nodes.map((n, i) => [n.name, i]));
  const swmm = {
    index: (kind, name) => (kind === 'NODE' ? idx.get(name) ?? -1 : -1),
    setLatFlow() {}, setOutfallStage() {},
    stepTo(t, cb) { for (let k = 0; k < 4; k++) cb(0.5); }, // 2 s in four 0.5 s routing steps
    node: (what, i) => (what === 'INFLOW' ? Q[nodes[i].name] ?? 0 : what === 'HEAD' ? 8 : 0),
    link: () => 0,
  };
  const returns = outfallCells(nodes, W, sim, new Set([2 * nx + 2]));
  const cp = new Coupler({ rainRate: 0 }, net, swmm, new Float32Array(nx * ny).fill(10), { interval: 2, returns });
  check('the coupler owns its inlets then its returns', cp.count === 1 + 2, String(cp.count));
  let q = cp.step(new Float64Array(cp.count), new Float64Array(cp.count), 2, 2);
  check('what flowed into the endwall comes back on its cell next interval (negative: onto the ground)', Math.abs(q[1] + 0.5) < 1e-9 && q[2] === 0, `${q[1]}, ${q[2]}`);
  // the solver then reports what it put back: 1 m³ over the interval (0.5 m³/s × 2 s)
  const vol = new Float64Array(cp.count); vol[1] = -1;
  q = cp.step(vol, new Float64Array(cp.count), 2, 4);
  check('the books count the water the ground received back', Math.abs(cp.totals.outfallReturned - 1) < 1e-9, String(cp.totals.outfallReturned));
  check('outfalls that leave keep their volume booked as gone (interior pipe end, interceptor)', Math.abs(cp.outVol[idx.get('O3')] - 0.8) < 1e-9 && Math.abs(cp.outVol[idx.get('I5')] - 0.4) < 1e-9);
}

{ // an inlet with a crest above its cell (a gully lip, a kerb inlet): water only above the crest, on the head over it
  const o = DESIGN_DEFAULTS, c = 0.05;
  check('a crest: no inflow while the water is below it, free or submerged', inletFlow(0.04, 0, -5, 1, o, c) === 0 && inletFlow(0.04, 0, 0.02, 1, o, c) === 0);
  check('a crest: free inflow on the head over the crest', Math.abs(inletFlow(0.25, 0, -5, 1, o, c) - inletFlow(0.2, 0, -5, 1, o)) < 1e-12 && inletFlow(0.25, 0, -5, 1, o, c) > 0);
  check('a crest: submerged inflow on the head difference above the crest', Math.abs(inletFlow(0.25, 0, 0.1, 1, o, c) - inletFlow(0.2, 0.05, 0.1, 1, o)) < 1e-12);
  check('no crest: the same as before', inletFlow(0.1, 2, 1, 1, o) === inletFlow(0.1, 2, 1, 1, o, 0) && inletFlow(0, 2, 1, 1, o) === 0 && inletFlow(0.1, 2, 2.05, 1, o) > 0);
}

{ // two-way exchange at a surcharged manhole (benchmarks/FINDINGS.md F14): a manhole of 1.2 m² over a pipe that carries
  // K √(head above the outlet), under 0.2 m of street water. The rate must settle at what the pipe carries with the
  // manhole at the street's level; the orifice law of the moment (follow: false) swings instead
  const K = 0.05, A = 1.2, eta = 10.2, run = (follow) => {
    const net = { nodes: [node('J0', 4, 4), node('O1', 10, 10, { outfall: true })], pipes: [], inlets: [{ node: 0, cell: 0, grates: 1 }], opts: DESIGN_DEFAULTS };
    let H = 9, lat = 0; const Qp = () => K * Math.sqrt(Math.max(0, H - 8));
    const swmm = { index: (k, name) => (k === 'NODE' ? (name === 'J0' ? 0 : 1) : -1), setLatFlow(i, q) { if (i === 0) lat = q; }, setOutfallStage() {},
      stepTo(t, cb) { for (let k = 0; k < 4; k++) { H += (lat - Qp()) * 0.5 / A; cb(0.5); } }, node: (what, i) => (i !== 0 ? 0 : what === 'HEAD' ? H : what === 'INFLOW' ? Math.max(0, lat) + 1 : what === 'LATFLOW' ? lat : 0), link: () => 0 };
    const cp = new Coupler({ rainRate: 0 }, net, swmm, new Float32Array(4).fill(10), { interval: 2, twoWay: true, follow });
    let q = 0; const rates = [];
    for (let n = 1; n <= 300; n++) { q = cp.step(Float64Array.of(q * 2), Float64Array.of(0.2), 2, 2 * n)[0]; rates.push(q); }
    const last = rates.slice(-50);
    return { q: last.at(-1), H, spread: Math.max(...last) - Math.min(...last) };
  };
  const f = run(true), e = run(false), loss = (f.q / (DESIGN_DEFAULTS.Co * DESIGN_DEFAULTS.inletArea)) ** 2 / (2 * 9.81); // the grate's own head loss at the settled rate
  check('two-way exchange follows the street: the rate settles at what the pipe carries, the manhole at the street level less the grate\'s loss', Math.abs(f.q / (K * Math.sqrt(f.H - 8)) - 1) < 1e-3 && f.spread < 1e-4 && Math.abs(eta - loss - f.H) < 1e-3, `rate ${f.q.toFixed(5)}, head ${f.H.toFixed(4)} (street ${eta}, grate loss ${loss.toFixed(4)}), spread ${f.spread.toExponential(1)}`);
  check('the orifice law of the moment (follow: false) swings on the same manhole', e.spread > 0.01, `spread ${e.spread.toFixed(4)} m³/s`);
}

{ // tailwater 'local' (benchmarks/compound, FINDINGS F30–F31): an outfall with a return cell sees that cell's water, and
  // water running up its pipe is taken from the cell. SWMM stands in: the pipe runs backward at 0.3 m³/s while the
  // outfall's INFLOW reads +0.3, as SWMM reports it
  const nodesL = [node('J0', 4, 4), node('O2', 30, 30, { outfall: true, toStream: true, invert: 8 })], run = (tailwater, depth, extra = {}, gated = false) => {
    const net = { nodes: gated ? nodesL.map(n => (n.outfall ? { ...n, gated: true } : n)) : nodesL, pipes: [{ name: 'C0', from: 0, to: 1 }], inlets: [{ node: 0, cell: 2 * nx + 2, grates: 1 }], opts: DESIGN_DEFAULTS }, set = [];
    const swmm = { index: (kind, name) => (kind === 'NODE' ? nodesL.findIndex(n => n.name === name) : 0), setLatFlow() {}, setOutfallStage(i, z) { set.push(z); },
      stepTo(t, cb) { for (let k = 0; k < 4; k++) cb(0.5); }, node: (what, i) => (what === 'INFLOW' && i === 1 ? 0.3 : what === 'HEAD' ? 8 : 0), link: (what) => (what === 'FLOW' ? -0.3 : 0) };
    const zs = new Float32Array(nx * ny).fill(10), returns = outfallCells(nodesL, W, sim, new Set([2 * nx + 2]));
    const cp = new Coupler({ rainRate: 0 }, net, swmm, zs, { interval: 2, returns, ...(tailwater ? { tailwater } : {}), ...extra });
    const h = new Float64Array(cp.count); h[1] = depth;
    const q = cp.step(new Float64Array(cp.count), h, 2, 2), vol = new Float64Array(cp.count); vol[1] = q[1] * 2; cp.step(vol, h, 2, 4);
    return { q: q[1], set, totals: cp.totals };
  };
  const off = run(null, 1.5), on = run('local', 1.5), dry = run('local', 0);
  const net = run(null, 1.5, { stageReturns: 'net' });
  const rampd = run('local', 1.5, { stageRamp: 8 }), rampG = run('local', 1.5, { stageRamp: 8 }, true);
  check("stageRamp: the level an outfall sees rises from its invert (8 m) to its cell's water (11.5 m) over the ramp (benchmarks/compound K12)", Math.abs(rampd.set[0] - (8 + 3.5 * 2 / 8)) < 1e-6 && Math.abs(rampd.set[1] - (8 + 3.5 * 4 / 8)) < 1e-6, JSON.stringify(rampd.set));
  check('stageRamp: a gated outfall is not ramped (it would drain against a low level)', rampG.set.every(z => Math.abs(z - 11.5) < 1e-6), JSON.stringify(rampG.set));
  check("tailwater 'stage' (default): no stage without an external level, and the backward pipe's volume is put ON the cell (F30, kept as it was)", off.set.length === 0 && Math.abs(off.q + 0.3) < 1e-6 && !('outfallDrawn' in off.totals), `${off.q}`);
  check("tailwater 'local': the outfall sees its cell's water (bed 10 + 1.5 m)", on.set.length > 0 && on.set.every(z => Math.abs(z - 11.5) < 1e-6), JSON.stringify(on.set));
  check("tailwater 'local': water running up the pipe is taken from the cell and booked", Math.abs(on.q - 0.3) < 1e-6 && Math.abs(on.totals.outfallDrawn - 0.6) < 1e-6 && on.totals.outfallReturned === 0, `${on.q}, drawn ${on.totals.outfallDrawn}`);
  check("tailwater 'local': a dry cell leaves the outfall at its invert (a free fall)", dry.set.every(z => z === 8), JSON.stringify(dry.set));
  check("stageReturns 'net' (EXP-2026-704): backflow up the pipe is not put on the cell, it is booked as water the stage pushed in (0.3 m³/s over two 2 s intervals)", Math.abs(net.q) < 1e-12 && Math.abs(net.totals.stageBackflow - 1.2) < 1e-6 && !('outfallDrawn' in net.totals) && Math.abs(net.totals.stageBackflowGross - 1.2) < 1e-6 && Math.abs(net.totals.stageNetted) < 1e-9, `${net.q}, stage ${net.totals.stageBackflow}, gross ${net.totals.stageBackflowGross}, netted ${net.totals.stageNetted}`);
  check("stageReturns: off by default ('gross' keeps F30 as it was; no stageBackflow key)", !('stageBackflow' in off.totals));
  let threw = false; try { new Coupler({ rainRate: 0 }, { nodes: nodesL, pipes: [], inlets: [], opts: DESIGN_DEFAULTS }, { index: () => 0 }, new Float32Array(4), { tailwater: 'tide' }); } catch { threw = true; }
  check('an unknown tailwater rule is refused', threw);
}

{ // books: backflow per grate. Two grates on two manholes, one pressurised 0.5 m above a dry street, one not: the
  // pressurised one's backVol is the whole of totals.backflow, the other's is 0, and neither took water in
  const net = { nodes: [node('J0', 4, 4), node('J1', 4, 4), node('O1', 10, 10, { outfall: true })], pipes: [], inlets: [{ node: 0, cell: 0, grates: 1 }, { node: 1, cell: 1, grates: 1 }], opts: DESIGN_DEFAULTS };
  const swmm = { index: (k, name) => (k === 'NODE' ? ['J0', 'J1', 'O1'].indexOf(name) : -1), setLatFlow() {}, setOutfallStage() {}, stepTo(t, cb) { cb(2); },
    node: (what, i) => (what === 'HEAD' ? (i === 0 ? 10.5 : 6) : what === 'INFLOW' ? 5 : 0), link: () => 0 };
  const cp = new Coupler({ rainRate: 0 }, net, swmm, new Float32Array(4).fill(10), { interval: 2, twoWay: true, follow: false });
  let q = [0, 0]; for (let n = 1; n <= 10; n++) q = Array.from(cp.step(Float64Array.of(q[0] * 2, q[1] * 2), Float64Array.of(0, 0), 2, 2 * n));
  const I = cp.report().inlets, want = DESIGN_DEFAULTS.Co * DESIGN_DEFAULTS.inletArea * Math.sqrt(2 * 9.81 * 0.5) * 20;
  check('books: backflow per grate adds up to the run total and sits on the pressurised grate only', I[0].backVol > 0 && Math.abs(I[0].backVol / want - 1) < 1e-9 && I[1].backVol === 0 && Math.abs(I[0].backVol + I[1].backVol - cp.totals.backflow) < 1e-9 && I[0].volume === 0 && I[0].retVol === 0,
    `grate 0 ${I[0].backVol.toFixed(3)} m³ (orifice law ${want.toFixed(3)}), grate 1 ${I[1].backVol}, total ${cp.totals.backflow.toFixed(3)}`);
}

{ // Core EXP-2026-713: the outfalls on the external level, at max(stage, invert), for SWMM.open's outfallStages
  const net = { nodes: [{ name: 'J0', invert: 0 }, { name: 'O1', outfall: true, toStream: true, invert: -1 }, { name: 'O2', outfall: true, tideGate: true, invert: 0.8 }, { name: 'O3', outfall: true, invert: -2 }] };
  const st = startStages(net, 0.5);
  check('startStages: stream and tide-gate outfalls only, never below the invert; no stage gives null',
    JSON.stringify(st) === JSON.stringify([['O1', 0.5], ['O2', 0.8]]) && startStages(net, null) === null && startStages(net, NaN) === null, JSON.stringify(st));
}

{ // Core EXP-2026-724: heldStart starts a held gated outfall at its invert while its upstream node starts dry
  const net = { nodes: [{ name: 'J0', invert: 0 }, { name: 'J1', invert: 0 }, { name: 'O1', outfall: true, tideGate: true, gated: true, invert: -1 }, { name: 'O2', outfall: true, toStream: true, gated: true, invert: -1 }, { name: 'O3', outfall: true, toStream: true, invert: -1 }],
    pipes: [{ from: 0, to: 2 }, { from: 1, to: 3 }, { from: 1, to: 4 }] };
  const js = (x) => JSON.stringify(x);
  check('heldStart off: startStages unchanged', js(startStages(net, 0.5)) === js([['O1', 0.5], ['O2', 0.5], ['O3', 0.5]]), js(startStages(net, 0.5)));
  check('heldStart: tide-gated outfall behind a dry node at its invert; a plain gated one only with gateHold; ungated never',
    js(startStages(net, 0.5, { heldStart: true })) === js([['O1', -1], ['O2', 0.5], ['O3', 0.5]]) && js(startStages(net, 0.5, { heldStart: true, gateHold: true })) === js([['O1', -1], ['O2', -1], ['O3', 0.5]]), js(startStages(net, 0.5, { heldStart: true, gateHold: true })));
  check('heldStart: a wet upstream node (hot start, Map or function) keeps the stage',
    js(startStages(net, 0.5, { heldStart: true, startDepth: new Map([['J0', 0.5]]) })) === js([['O1', 0.5], ['O2', 0.5], ['O3', 0.5]]) && js(startStages(net, 0.5, { heldStart: true, gateHold: true, startDepth: (n) => (n === 'J1' ? 0.02 : 0) })) === js([['O1', -1], ['O2', 0.5], ['O3', 0.5]]));
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
