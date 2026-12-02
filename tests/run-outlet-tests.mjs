// River outlet tests: the backwater rise matches the gradually-varied-flow solution of a wide channel, and a model cut
// off part way down a river holds the level of the full river when its edge stands at the level carried up from a gauge
// downstream, where a free outfall draws it down.
// Usage: node tests/run-outlet-tests.mjs
import { CPUSolver } from '../src/solver-cpu.js';
import { edgeSection, conveyance, backwater, outletSeries, sideToward, onSide, stepUp, cutSections, sectionHydraulics, pathToEdge, edgeBC, SOLVER_SIDE, MAP_SIDE } from '../src/outlet.js';
import { tidalEdgeCells } from '../src/waterlevels.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) fails++; };

const W = 5, dx = 10, n = 0.03, Q = 200, down = 3; // a 50 m wide channel on a level bed, 200 m³/s, 3 m deep at the gauge
const sec = edgeSection({ z: new Float64Array(W), manning: n }, [0, 1, 2, 3, 4], dx);
{
  check('conveyance of a wide strip: w·d^5/3/n', Math.abs(conveyance(sec, 2) - 50 * 2 ** (5 / 3) / n) < 1e-9);
  check('a dry section conveys nothing', conveyance(sec, -1) === 0);
  // level bed, wide channel, no velocity head: d^13/3 = d0^13/3 + 13/3 (q n)² L
  const L = 800, q = Q / (W * dx), exact = (down ** (13 / 3) + 13 / 3 * (q * n) ** 2 * L) ** (3 / 13), ws = backwater(sec, Q, down, L);
  check('backwater rise matches the gradually-varied-flow solution', Math.abs(ws - exact) < 1e-3, `${ws.toFixed(4)} vs ${exact.toFixed(4)} m`);
  check('no flow or no reach: no rise', backwater(sec, 0, down, L) === down && backwater(sec, Q, down, 0) === down);
  check('a gauge below the bed starts from the bed', backwater(sec, 0, -2, L) > 0);
  const s = outletSeries(sec, [[0, 3], [100, 3.5]], [[0, 0], [100, Q]], L);
  check('outlet series: the gauge level plus the rise at its flow then', s.v[0] === 3 && s.v[1] > 3.5 && s.down[1] === 3.5 && s.q[1] === Q);
}
{
  check('side toward a point south of the grid', sideToward(100, 50, 60, 140) === 'south' && sideToward(100, 50, 160, 30) === 'east' && sideToward(100, 50, -5, 20) === 'west');
  check('edge cells by side', onSide(4 * 10 + 3, 10, 5, 'south') && onSide(3, 10, 5, 'north') && !onSide(3, 10, 5, 'south'));
  // tidal edge cells restricted to one side: water on the south and north edges, only the south one kept
  const nx = 10, ny = 6, z = new Float64Array(nx * ny).fill(5), water = new Uint8Array(nx * ny), mask = new Uint8Array(nx * ny).fill(1);
  for (const k of [5 * nx + 4, 5 * nx + 5, 4, 5]) { z[k] = 0; water[k] = 1; }
  const all = tidalEdgeCells({ nx, ny, z, mask }, mask, water, 2), south = tidalEdgeCells({ nx, ny, z, mask }, mask, water, 2, { side: 'south' });
  check('a river outlet keeps to the side facing its gauge', all.length === 4 && south.length === 2 && south.every(k => ((k / nx) | 0) === ny - 1));
}

/** A channel nx cells long running east, inflow Q into its first column, its east edge a water level or a free outfall; steady level per column. */
function channel(nx, edge, T = 4000) {
  const ny = W, z = new Float64Array(nx * ny), east = Array.from({ length: ny }, (_, j) => j * nx + nx - 1);
  const s = new CPUSolver({ nx, ny, dx, z, manning: n, bc: { west: 'wall', south: 'wall', north: 'wall', east: 'outflow' }, stageCells: edge != null ? east : undefined });
  if (edge != null) s.setStage(edge);
  s.setDepth(() => edge ?? down);
  let t0 = 0;
  s.run(T, (sv) => { const a = Q * (sv.t - t0) / (dx * dx * ny); t0 = sv.t; for (let j = 0; j < ny; j++) sv.h[sv.idx(0, j)] += a; });
  const ws = (i) => { let v = 0; for (let j = 0; j < ny; j++) v += s.h[s.idx(i, j)] + s.z[s.idx(i, j)]; return v / ny; };
  let out = 0; for (let j = 0; j < ny; j++) { const c = s.idx(nx - 1, j); out += s.hu[c] * dx; }
  return { ws, out };
}
{
  // the full river: 1,600 m with its gauge (a level of 3 m) at the east end; the model: the upper 800 m
  const full = channel(160, down), L = 800, edge = backwater(sec, Q, down, L);
  const cut = channel(80, edge), free = channel(80, null);
  check('the full river is steady at the inflow', Math.abs(full.out - Q) / Q < 0.02, `${full.out.toFixed(1)} m³/s out`);
  check('backwater stage at the cut matches the full river there', Math.abs(edge - full.ws(80)) < 0.03, `${edge.toFixed(3)} vs ${full.ws(80).toFixed(3)} m`);
  check('with the outlet the cut model holds the river’s level upstream', Math.abs(cut.ws(20) - full.ws(20)) < 0.03, `${cut.ws(20).toFixed(3)} vs ${full.ws(20).toFixed(3)} m`);
  check('a free outfall draws the same river down', full.ws(20) - free.ws(20) > 0.5, `${free.ws(20).toFixed(3)} vs ${full.ws(20).toFixed(3)} m`);
}

{
  // CHI wall-check plan A19: a box cut across a wide floodplain. A channel runs east down the middle, floodplain 2 m above
  // its bed on both sides, the east edge held at 3 m (1 m over the floodplain). Known answer: a steady river upstream of a
  // held level sits at or above it everywhere. With the box's north and south sides free outfalls, the floodplain drains
  // off them and the water there falls below the held level; with them closed (app/map.js sideBC), it does not.
  const nx = 60, ny = 21, z = new Float64Array(nx * ny), lvl = 3;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = j >= 8 && j <= 12 ? 0 : 2;
  const east = Array.from({ length: ny }, (_, j) => j * nx + nx - 1), chan = [8, 9, 10, 11, 12];
  const box = (side) => {
    const s = new CPUSolver({ nx, ny, dx, z, manning: n, bc: { west: 'wall', east: 'outflow', north: side, south: side }, stageCells: east });
    s.setStage(lvl); s.setDepth((x, y) => Math.max(0, lvl - z[Math.min(ny - 1, Math.floor(y / dx)) * nx + Math.min(nx - 1, Math.floor(x / dx))]));
    let t0 = 0;
    s.run(6000, (sv) => { const a = Q * (sv.t - t0) / (dx * dx * chan.length); t0 = sv.t; for (const j of chan) sv.h[sv.idx(0, j)] += a; });
    let lo = Infinity; for (let j = 0; j < ny; j++) for (let i = 0; i < nx - 1; i++) { const k = s.idx(i, j); if (s.h[k] > 0.01) lo = Math.min(lo, s.h[k] + s.z[k]); }
    return { lo, side: s.h[s.idx(30, 0)] + s.z[s.idx(30, 0)] };
  };
  const walls = box('wall'), free = box('outflow');
  check('A19: sides closed, the floodplain stays at or above the held level', walls.lo >= lvl - 0.01, `lowest ${walls.lo.toFixed(3)} m vs ${lvl} m`);
  check('A19: sides free, the floodplain drains off them below the held level', free.side < lvl - 0.1, `at the side ${free.side.toFixed(3)} m vs ${lvl} m`);
}
{
  // plan A22: the same box with no held level, the east edge a free outfall. Closing only the north and south sides keeps
  // the river leaving by the east; the floodplain then stands higher at the sides than with every edge free, and the
  // box reaches a steady state (stored volume flat, so the whole inflow leaves by the east edge).
  const nx = 60, ny = 21, z = new Float64Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z[j * nx + i] = (j >= 8 && j <= 12 ? 0 : 2) + 0.0005 * (nx - i) * dx;
  const chan = [8, 9, 10, 11, 12];
  const box = (side) => {
    const s = new CPUSolver({ nx, ny, dx, z, manning: n, bc: { west: 'wall', east: 'outflow', north: side, south: side } });
    let t0 = 0; const vol = () => { let v = 0; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v += s.h[s.idx(i, j)] * dx * dx; return v; };
    const feed = (sv) => { const a = 2 * Q * (sv.t - t0) / (dx * dx * chan.length); t0 = sv.t; for (const j of chan) sv.h[sv.idx(0, j)] += a; };
    s.run(16000, feed); const v1 = vol(); s.run(20000, feed); const v2 = vol();
    return { side: s.h[s.idx(30, 1)] + s.z[s.idx(30, 1)], dStore: (v2 - v1) / 4000 };
  };
  const shut = box('wall'), open = box('outflow');
  check('A22: sides closed, east free: the floodplain at the side stands higher than with free sides', shut.side > open.side + 0.1, `${shut.side.toFixed(3)} vs ${open.side.toFixed(3)} m`);
  check('A22: sides closed, east free: steady, storage change under 1 % of the inflow, so it all leaves by the east', Math.abs(shut.dStore) < 0.01 * 2 * Q, `${shut.dStore.toFixed(2)} m³/s into storage of ${2 * Q}`);
}

{
  // Meramec finding (CHI walls-meramec-diagnosis): the grid's row 0 is the map's north, but the solvers call the ghost rows
  // before it "south", so "closedOut" with outSide south opened the map's north edge. A plane tilted down toward each map
  // side in turn, fed along the opposite side: with that side as the outfall the water must run off it (steady storage,
  // shallow at the outfall); on the swapped mapping it would pond against a wall.
  const N = 24, d = 10, q = 20, slope = 0.005;
  const opp = { north: 'south', south: 'north', west: 'east', east: 'west' };
  const along = (side, i, j) => side === 'north' ? N - 1 - j : side === 'south' ? j : side === 'west' ? N - 1 - i : i; // distance toward that map side
  for (const side of ['north', 'south', 'west', 'east']) {
    const z = new Float64Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) z[j * N + i] = 5 - slope * d * along(side, i, j);
    const { bc, out } = edgeBC('closedOut', side, false);
    const s = new CPUSolver({ nx: N, ny: N, dx: d, z, manning: 0.03, bc });
    const src = []; for (let k = 0; k < N; k++) { const [i, j] = opp[side] === 'north' ? [k, 0] : opp[side] === 'south' ? [k, N - 1] : opp[side] === 'west' ? [0, k] : [N - 1, k]; src.push([i, j]); }
    let t0 = 0; const feed = (sv) => { const a = q * (sv.t - t0) / (d * d * src.length); t0 = sv.t; for (const [i, j] of src) sv.h[sv.idx(i, j)] += a; };
    const vol = () => { let v = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) v += s.h[s.idx(i, j)] * d * d; return v; };
    s.run(6000, feed); const v1 = vol(); s.run(8000, feed); const dS = (vol() - v1) / 2000;
    let hOut = 0; for (let k = 0; k < N; k++) { const [i, j] = side === 'north' ? [k, 0] : side === 'south' ? [k, N - 1] : side === 'west' ? [0, k] : [N - 1, k]; hOut = Math.max(hOut, s.h[s.idx(i, j)]); }
    check(`closedOut, map ${side} edge open: the water runs off it (steady, shallow there)`, out === side && Math.abs(dS) < 0.02 * q && hOut < 0.5, `storage change ${dS.toFixed(3)} of ${q} m³/s, depth at the edge ${hOut.toFixed(3)} m, solver side ${SOLVER_SIDE[side]}`);
  }
  check('map and solver side names are each other\'s inverse', ['north', 'south', 'west', 'east'].every(k => MAP_SIDE[SOLVER_SIDE[k]] === k));
}

{
  // F-edge: a free outfall edge whose flow moves away from it must not feed the box. Fed along its only outfall (west)
  // edge, with the ground falling east to a wall, the box stores exactly what it is fed (before the fix: 1.09 to 1.22 x).
  const N = 24, d = 10, q = 20;
  for (const slope of [0.005, 0]) {
    const z = new Float64Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) z[j * N + i] = 5 - slope * d * i;
    const s = new CPUSolver({ nx: N, ny: N, dx: d, z, manning: 0.03, bc: { west: 'outflow', east: 'wall', north: 'wall', south: 'wall' } });
    let t0 = 0, fed = 0; const feed = (sv) => { const a = q * (sv.t - t0) / (d * d * N); fed += q * (sv.t - t0); t0 = sv.t; for (let j = 0; j < N; j++) sv.h[sv.idx(0, j)] += a; };
    s.run(4000, feed); let v = 0; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) v += s.h[s.idx(i, j)] * d * d;
    check(`free outfall edge, flow moving away from it (slope ${slope}): stores what it is fed`, Math.abs(v / fed - 1) < 1e-3, `stored ${(v / fed).toFixed(4)} x fed`);
  }
}

{
  // the reach from cross-sections: on a sloping prismatic channel, normal depth stays normal depth up the reach
  const S0 = 0.001, yn = (Q / (W * dx) * n / Math.sqrt(S0)) ** 0.6, wall = (x) => S0 * x + 100;
  const secs = [];
  for (let x = 0; x <= 2000; x += 100) { const s = [-1e-3, 0, 25, 50, 50.001], b = S0 * x; secs.push({ x, s, z: [wall(x), b, b, b, wall(x)], n: s.map(() => n) }); }
  const r = stepUp(secs, Q, yn);
  check('standard step: normal depth holds on a slope', Math.abs(r.ws - 2 - yn) < 0.01 && r.critical === 0, `${(r.ws - 2).toFixed(3)} vs ${yn.toFixed(3)} m`);
  // on a level bed, its rise is close to the backwater step's (which leaves out the velocity head)
  const flat = secs.map(sx => ({ ...sx, z: [100, 0, 0, 0, 100], x: sx.x * 0.4 })), bw = backwater(sec, Q, down, 800);
  check('standard step on a level bed: close to the prismatic backwater', Math.abs(stepUp(flat, Q, down).ws - bw) < 0.05, `${stepUp(flat, Q, down).ws.toFixed(3)} vs ${bw.toFixed(3)} m`);
  // a reach twice as wide below the edge: the wide channel's GVF rise over 800 m (no velocity head: ~1 cm), then it drops into the
  // narrow edge section by the gain in velocity head plus 0.1 of it lost
  const wide = secs.map(sx => ({ ...sx, s: [-1e-3, 0, 50, 100, 100.001], z: [100, 0, 0, 0, 100], x: sx.x * 0.4 }));
  wide.push({ x: 800, s: [-1e-3, 0, 25, 50, 50.001], z: [100, 0, 0, 0, 100], n: wide[0].n });
  const yw = (down ** (13 / 3) + 13 / 3 * (Q / 100 * n) ** 2 * 800) ** (3 / 13), vh = (v) => v * v / 19.62;
  let yE = yw; for (let it = 0; it < 50; it++) yE = yw + vh(Q / (100 * yw)) - vh(Q / (50 * yE)) - 0.1 * (vh(Q / (50 * yE)) - vh(Q / (100 * yw)));
  const rw = stepUp(wide, Q, down).ws;
  check('a reach wider than the edge: its own rise, then the drop into the edge', Math.abs(rw - yE) < 0.03 && rw < bw - 0.2, `${rw.toFixed(3)} vs ${yE.toFixed(3)} m by hand, ${bw.toFixed(3)} m prismatic`);
  // a section too tight for the flow takes its critical depth
  const tight = [{ x: 0, s: [-1e-3, 0, 50, 50.001], z: [100, 0, 0, 100], n: [n, n, n, n] }, { x: 10, s: [-1e-3, 0, 2, 2.001], z: [100, 0, 0, 100], n: [n, n, n, n] }];
  const t = stepUp(tight, Q, 0.5), yc = ((Q / 2) ** 2 / 9.81) ** (1 / 3);
  check('a choke takes its critical depth', t.critical === 1 && Math.abs(t.ws - yc) < 0.02, `${t.ws.toFixed(3)} vs yc ${yc.toFixed(3)} m`);
  // sections from a ground model: a valley with flat water 40 m wide gets its parabolic channel, conveyance from the panels
  const ground = (x, y) => (Math.abs(y) <= 20 ? 5 : 5.5 + 0.05 * (Math.abs(y) - 20));
  const cs = cutSections([[0, 0], [1000, 0]], ground, { spacing: 250, half: 200, step: 2, dc: 3 });
  const mid = cs[0], centre = mid.z[mid.s.indexOf(0)];
  check('cut sections: one per 250 m, the water 40 m wide, carved 3 m at the centre', cs.length === 5 && Math.abs(mid.width - 40) < 2.1 && Math.abs(centre - 2) < 1e-6, `${cs.length} sections, ${mid.width} m, centre ${centre}`);
  const h = sectionHydraulics(mid, 5);
  check('cut sections: the carved area is the parabola\'s, 2/3 · 40 · 3', Math.abs(h.A - 80) / 80 < 0.03 && Math.abs(h.T - 40) < 2.1, `${h.A.toFixed(1)} m², top ${h.T.toFixed(1)} m`);
  // a second valley beyond a dry ridge: counted by default, left out when only connected water conveys (edge sandbox B9)
  const rid = { x: 0, s: [-60, -50, -10, 10, 50, 60, 100, 110], z: [10, 6, 0, 0, 6, 10, 1, 10], n: [0.06, 0.06, 0.035, 0.035, 0.06, 0.06, 0.06, 0.06] };
  const all = sectionHydraulics(rid, 3), con = sectionHydraulics(rid, 3, { connected: true }), alone = sectionHydraulics({ ...rid, s: rid.s.slice(0, 6), z: rid.z.slice(0, 6), n: rid.n.slice(0, 6) }, 3);
  check('connected water only: the pond beyond the ridge conveys nothing', con.A > 0 && Math.abs(con.A - alone.A) < 1e-9 && Math.abs(con.K - alone.K) < 1e-9 && all.A > con.A + 5, `all ${all.A.toFixed(1)} m², connected ${con.A.toFixed(1)} m², river alone ${alone.A.toFixed(1)} m²`);
  check('connected is off unless asked (existing results unchanged)', sectionHydraulics(rid, 3).A === all.A && sectionHydraulics({ ...rid, connected: true }, 3).A === con.A);
  // edge sandbox B13 (2 Dec 2026, CHI E6): a low-roughness patch far from the river must not become the channel
  {
    const bedB = (y) => { const a = Math.abs(y); return a <= 20 ? 0 : a <= 330 ? 3 + 0.001 * (a - 20) : a <= 400 ? 8 : a <= 900 ? 2 : 10; };
    const secs = cutSections([[0, 0], [3000, 0]], (x, y) => 100 + x / 2000 + bedB(y), { spacing: 200, half: 919, step: 4, dc: 0, n: { chan: 0.035, bank: 0.06 } });
    const patch = secs.map(q => ({ ...q, n: q.n.map((v, j) => (q.s[j] >= 600 && q.s[j] < 640 ? 0.030 : v)) }));
    const top = (ss) => stepUp(ss.map(q => ({ ...q, connected: true })), 600, 104.335).ws - 101.5;
    const a = top(secs), b = top(patch);
    check('B13: a barren patch beyond the ridge does not become the channel', Math.abs(a - b) < 1e-3 && Math.abs(a - 4.356) < 0.01, `no patch ${a.toFixed(3)} m, patch ${b.toFixed(3)} m (B9 connected 4.356 m)`);
  }
  // edge sandbox B11 (2 Dec 2026, CHI E5): a pit beyond the ridge lower than the river bed must not move the connected profile
  {
    const mk = (x, bed, pit) => { const s = [], z = [], n = []; for (let o = -600; o <= 300; o += 4) { const a = Math.abs(o); s.push(o); z.push(o < -320 ? pit : a <= 20 ? bed : bed + Math.min(6, (a - 20) / 50)); n.push(a <= 20 ? 0.035 : 0.06); } return { x, s, z, n }; };
    const reach = (pit, con) => Array.from({ length: 16 }, (_, i) => ({ ...mk(i * 200, 98 + i * 0.1, pit), connected: con }));
    const filled = stepUp(reach(110, false), 200, 100.5).ws;
    const got = [110, 99, 90].map(p => stepUp(reach(p, true), 200, 100.5).ws);
    check('B11: a pit lower than the river bed beyond a ridge does not move the connected profile', got.every(v => Math.abs(v - filled) < 1e-3), `pits 110/99/90 m: ${got.map(v => v.toFixed(3)).join(', ')} m; pit filled ${filled.toFixed(3)} m`);
  }
  const p = pathToEdge([[0, 0], [100, 0], [300, 0]], (x) => x >= 150);
  check('the path stops where it enters the model', Math.abs(p.length - 150) < 1e-6 && p.line.length === 3);
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
