// 1D–2D coupling: GPU surface solver ↔ SWMM pipe network, exchanging at drainage inlets every `interval` seconds.
//
// Each interval [t, t+Δ]:
//   1. the surface solver has already run to t+Δ, applying the inlet rates chosen at t (bounded by available water)
//   2. read the volume each inlet actually exchanged and the current inlet depths
//   3. SWMM receives exactly that volume as lateral inflow (negative = returned to the street) and strides Δ
//   4. new rates for [t+Δ, t+2Δ] from weir / orifice hydraulics on (surface depth, node head), minus any node overflow,
//      which SWMM would otherwise discard, so it goes back onto the street
//   5. outfalls that discharge inside the model (`returns`, src/drainage.js outfallCells: an endwall into a creek)
//      put what flowed into them over the interval back on the ground at their cell over the next one
// Water moved between the models is identical on both sides, so the combined balance is
//   surface stored + network stored = rain − infiltration − surface outflow − pipe outfalls leaving the model
//   (± SWMM continuity error).
//
// Two-way exchange at a surcharged manhole (`follow`, the default with twoWay). A grate's own resistance is a few
// millimetres of head; the pipe below it is the real limit, and a manhole holds almost no water (SWMM's minimum node
// area, 1.2 m²). So a rate set from the head difference of the moment (an orifice law, as before) is stiff: over one
// 2 s interval it moves the manhole's head many times the difference that set it, the head swings past the street's
// level and back, its mean stands above the street, and the pipe is driven harder than the street can drive it
// (benchmarks/FINDINGS.md F14: a pond that should stand at 0.20 m read 0.12 m). Instead the rate for the coming
// interval is what the manhole's pipes carried away over the last one (its lateral inflow less what its own level
// took up) plus half of what would bring its head to the street's level less the grate's own loss, kept between
// what the grate takes freely and what the orifice law returns. At rest that is exactly the pipes' flow with the
// manhole at the street's level. Below a surcharge the sum always exceeds the free rate, so nothing changes there.
// The node area assumed is SWMM's minimum node area (MIN_SURFAREA, which the caller passes): a node is never smaller
// than that. An area taken too small only slows the approach; one taken more than about 1.7 times too large would
// swing, so a caller that sets a smaller MIN_SURFAREA in the .inp must pass it here. (A first version took half the
// minimum for safety; its slower start left the A12-010 books 0.004 points outside their limit.)
import { inletFlow, inletOptions, grateCapture, returnsHere, posKey } from './drainage.js';

const FOLLOW_GAIN = 0.5;   // share of the head gap closed each interval

/** 'local' tailwater: a return cell under this depth (m) is dry ground the outfall falls freely onto. */
const LOCAL_WET = 0.01;

/**
 * Core EXP-2026-713 (option startStage, off by default): the outfalls the coupler puts on the one external level (tide or
 * river outlet: toStream or tideGate), each at max(stage, invert), for SWMM.open(inp, { outfallStages }). SWMM books its
 * starting storage before the first exchange sets these stages; without them the first routing step fills the outfall
 * half of every such conduit unbooked (tidal EXP-305 A3: 1,070 m³, -40.9 % continuity). null when there is no stage.
 */
export function startStages(net, stage, { gatedDry = false, heldStart = false, gateHold = false, startDepth = null } = {}) {
  if (stage == null || !Number.isFinite(stage)) return null;
  // heldStart (Core EXP-2026-724; tidal EXP-2026-317 "G"): an outfall the coupler's held rule covers (tideGate, or any
  // gated one with gateHold, as Coupler.gateUp) starts at its invert when the node upstream of it starts with < 0.01 m,
  // which is what held() gives it at the first exchange. Without it SWMM is handed the stage at open and deletes that
  // start fill when held() drops the outfall (tidal build B: 393-546 m³ behind 32 gates). startDepth: node name -> m
  // (a Map or a function; default 0 = toINP's dry start; pass inpInitDepths(inp) for a hotStage build).
  const depth0 = (name) => { const v = typeof startDepth === 'function' ? startDepth(name) : startDepth?.get?.(name); return Number.isFinite(v) ? v : 0; };
  const heldDry = (n) => {
    if (!heldStart || !(n.tideGate || (gateHold && n.gated))) return false;
    const i = net.nodes.indexOf(n), u = (net.pipes ?? []).find(q => q.to === i)?.from ?? -1;
    return u >= 0 && depth0(net.nodes[u].name) < 0.01;
  };
  // gatedDry (Core EXP-2026-708 A8, off by default): a flap-gated outfall starts at its invert, not at the stage (a shut
  // gate keeps the sea out of the pipe at t = 0). Meant only with the A6 SWMM flap patch; with vendored SWMM 5.2.4 it
  // books worse (tidal A3: -17.4 % vs -2.1 %), because SWMM then fills the gated end from the stage unbooked.
  return net.nodes.filter(n => n.outfall && (n.toStream || n.tideGate)).map(n => [n.name, (gatedDry && n.gated) || heldDry(n) ? n.invert : Math.max(stage, n.invert)]);
}

export class Coupler {
  /**
   * @param solver GPUSolver created with `inlets` = net.inlets.map(i => i.cell) (same order)
   * @param net    network from synthNetwork: nodes, pipes, inlets [{node, cell, grates, crest?}] (crest: the opening above
   *               its cell's bed, m; 0 when not given)
   * @param swmm   SWMM engine already opened with the network's .inp
   * @param zs     solver bed elevations (absolute, m) to read the surface level at each inlet cell
   */
  constructor(solver, net, swmm, zs, { interval = 2, roofArea = null, twoWay = false, returns = [], follow = true, nodeArea = 1.2, tailwater = 'stage', stageRamp = 0, gateHold = false, stageReturns = 'gross', exchangeLog = 0, gateFlow = false } = {}) {
    this.exchangeLog = exchangeLog > 0 ? exchangeLog : 0; // Core EXP-2026-713 A2: every this many s, each node's cumulative lateral volume into SWMM and each outfall's stage (exchangeRecord())
    // stageRamp (s): the level given to an outfall (the edge stage, or with 'local' its return cell's water) rises from
    // the outfall's invert to that level over this long, so empty pipes fill instead of taking the whole head at t = 0
    // (benchmarks/compound K12: 0.42 m overshoot at the manhole without it). 0 = off, as before. Same option and law as
    // the tidal thread's (branch fu9288), extended to 'local'.
    this.stageRamp = stageRamp; this.gateHold = gateHold;
    // gateFlow (Core EXP-2026-708 A9, off by default; needs a SWMM build with the EXP-708 flap patch, which answers
    // NODE_GATEFLOW): a flap-gated outfall passes on its gate discharge, not its INFLOW. Behind a shut gate the patched
    // SWMM keeps the outlet end's water in the pipe, so the pipe's flow into that end is not water leaving (compound K5
    // with the patch: 3.9 % of the rain put on the channel through a shut gate). Under 'local' the same read replaces the
    // signed pipe flow at a gated outfall (a shut flap passes no backflow).
    this.gateFlow = !!gateFlow;
    Object.assign(this, { solver, net, swmm, interval });
    // tailwater (benchmarks/compound, cases K8–K10): what an outfall that discharges inside the model discharges against.
    //   'stage' (default, as before)  the one external level (`this.stage`: the tide or the river outlet), and only at
    //                                 outfalls into a mapped stream; with no external level every outfall is free
    //   'local'                       the water standing on the outfall's own cell (its bed + depth, read with the
    //                                 exchange), so a river in flood, a surge that has come inland or a full pond holds
    //                                 the pipe back exactly as far as it stands above it; and water that runs back up the
    //                                 pipe from there is taken off that cell (booked in totals.outfallDrawn), not made
    if (tailwater !== 'stage' && tailwater !== 'local') throw new Error(`Coupler: tailwater must be 'stage' or 'local', not ${tailwater}`);
    this.tailwater = tailwater;
    // stageReturns, under 'stage' only (compound EXP-2026-506 verifier, 12 Dec 2026; FINDINGS F30):
    //   'gross' (default, as before)  every outfall's INFLOW goes back on its cell, backflow included (F30: tide water
    //                                 running up a pipe is given to SWMM by the imposed stage AND put on the cell)
    //   'net'                         the pipes at each returning outfall are read signed, as 'local' does; only the net
    //                                 outflow goes on the cell, and net backflow is booked as water the external stage
    //                                 pushed in (totals.stageBackflow, an inflow for the combined books), never drawn from
    //                                 the cell, which may be dry
    if (stageReturns !== 'gross' && stageReturns !== 'net') throw new Error(`Coupler: stageReturns must be 'gross' or 'net', not ${stageReturns}`);
    this.stageReturns = tailwater === 'stage' ? stageReturns : 'gross';
    // follow: with twoWay, a manhole's exchange follows the street level (see the top of this file); false = the
    // orifice law on the head difference of the moment, as before. nodeArea: SWMM's MIN_SURFAREA (m²)
    this.follow = twoWay && follow;
    this.nodeArea = nodeArea; // m²: the manhole's own storage, the least a SWMM node has (see the top of this file)
    this.Hprev = new Float64Array(net.nodes.length).fill(NaN);
    // twoWay: inlet manholes pressurise (give them a large surcharge depth in the .inp) and water returns through the
    // inlet on the head difference, as HEC-RAS does, instead of spilling at the rim. Return flow per manhole is capped by
    // what its pipes deliver, so SWMM is never asked for water a nearly empty node does not hold.
    this.twoWay = twoWay;
    this.roofArea = roofArea; // m² of roof whose downspouts feed each node (rain goes straight into the pipes)
    this.roofRain = null;     // per node, × the solver's rain rate: the rain on those roofs over the area mean (radar rain); null = 1
    this.inletNodes = net.inlets.map(g => g.node);
    this.grates = net.inlets.map(g => g.grates);
    this.crest = net.inlets.map(g => g.crest ?? 0);
    // each point's grate hydraulics: the area's setting, or the equivalent of its grates' own kinds (drainage.js inletOptions)
    this.opt = net.inlets.map(g => inletOptions(g.parts, net.opts));
    // F21 (opt capture: 'hec22', default off): each inlet cell's bed slope (x, y), from in-domain neighbours less than
    // 0.3 m away (a kerb face or a wall is not the street's slope), for grateCapture's cross slope
    this.capture = this.opt.some(o => o.capture === 'hec22');
    if (this.capture) {
      const nx = solver.nx, ny = zs.length / nx, dx = solver.dx ?? 1;
      const sl = (k, di, dj) => { const i = k % nx, j = (k / nx) | 0, d = []; for (const s of [-1, 1]) { const ii = i + s * di, jj = j + s * dj; if (ii >= 0 && ii < nx && jj >= 0 && jj < ny) { const dz = zs[jj * nx + ii] - zs[k]; if (Math.abs(dz) < 0.3) d.push(s * dz / dx); } } return d.length ? d.reduce((a, b) => a + b, 0) / d.length : 0; };
      this.bedSlope = net.inlets.map(g => [sl(g.cell, 1, 0), sl(g.cell, 0, 1)]);
      this.dx = dx;
    }
    this.swIdx = net.nodes.map(n => swmm.index('NODE', n.name));
    if (this.swIdx.some(i => i < 0)) throw new Error('SWMM node lookup failed');
    this.lkIdx = net.pipes.map(p => swmm.index('LINK', p.name)); // by name: regulator weirs and outlets follow the conduits in the .inp
    this.outNodes = net.nodes.map((n, i) => (n.outfall ? i : -1)).filter(i => i >= 0);
    this.outVol = new Float64Array(net.nodes.length); // m³ into each outfall, integrated per routing step
    this.zs = net.inlets.map(g => zs[g.cell]);
    this.perNode = net.nodes.map(() => 0); for (const i of this.inletNodes) this.perNode[i]++; // exchange points per manhole
    // exchange points after the inlets: each outfall-return cell and the outfall nodes (by position) that discharge there
    this.returns = returns.map(r => ({ cell: r.cell, nodes: net.nodes.map((n, i) => (returnsHere(n) && r.at.includes(posKey(n)) ? i : -1)).filter(i => i >= 0) }));
    this.retQ = new Float64Array(this.returns.length); // m³/s each return puts back over the coming interval
    this.retZ = returns.map(r => zs[r.cell]);          // bed (m) of each return cell: its water level is retZ + depth
    // 'local': an outfall whose return cell's ground stands above its pipe crown is buried under that cell and cannot feel
    // the water on top of it. Given that level, SWMM fills the pipe below it with water nobody supplied, and where the
    // discharge ponds it goes round and grows (benchmarks/compound K13, FINDINGS F34; a real run handled 11,230 m³
    // against 374 m³). Such outfalls, when they are not on mapped water, keep the 'stage' rule
    this.buried = new Set(); this.returns.forEach((r, k) => { for (const i of r.nodes) { const D = Math.max(0, ...net.pipes.filter(q => q.to === i).map(q => q.D ?? 0)); if (!net.nodes[i].toStream && this.retZ[k] > net.nodes[i].invert + D) this.buried.add(i); } }); // not outfalls on mapped water: there the lidar "ground" is the water surface and a pipe below it is simply submerged
    this.retPipes = this.returns.map(r => net.pipes.map((p, k) => (r.nodes.includes(p.to) ? k + 1 : r.nodes.includes(p.from) ? -(k + 1) : 0)).filter(Boolean)); // ±(pipe + 1): the pipes at its outfalls, + flowing in
    this.q = new Float32Array(this.inletNodes.length + this.returns.length);
    this.ret = new Float64Array(this.inletNodes.length); // overflow (m³/s) netted out of each inlet's rate this interval
    this.tNext = interval;
    this.stage = null; // observed water level (m) applied to outfalls that discharge to a stream
    this.streamOutfalls = net.nodes.map((n, i) => (n.toStream || n.tideGate ? i : -1)).filter(i => i >= 0); // tideGate: off-site outlets of a shoreline network (drainage.js shoreWater)
    this.totals = { toNetwork: 0, toSurface: 0, overflowReturned: 0, overflowLost: 0, roofToSewer: 0, backflow: 0, latOut: 0, extra: 0, outfallReturned: 0, ...(tailwater === 'local' ? { outfallDrawn: 0 } : {}), ...(this.stageReturns === 'net' ? { stageBackflow: 0, stageBackflowGross: 0, stageNetted: 0 } : {}) };
    // diagnostics for 'net' (tidal review of PR 78): return cells with more than one pipe, where opposite flows cancel
    this.multiPipeReturns = this.stageReturns === 'net' ? this.retPipes.filter(p => p.length > 1).length : 0;
    // lateral inflow (m³/s) other link models add at nodes for the coming interval (pond outlets, underdrains); they
    // step before the coupler in the hub, and it is cleared once given to SWMM
    this.extra = new Float64Array(net.nodes.length);
    this.state = { head: new Float64Array(net.nodes.length), flow: new Float64Array(net.pipes.length), depth: new Float64Array(net.pipes.length), surcharged: 0, flooding: 0 };
  }

  get count() { return this.inletNodes.length + this.returns.length; }

  /** Call when the surface solver has reached `this.tNext` (standalone; with other link models use a LinkHub). */
  async exchange() {
    const { vol, h, app } = await this.solver.readInlets();
    this.solver.setInletRates(this.step(vol, h, this.interval, this.tNext, app));
    this.tNext += this.interval;
  }

  /** Measured exchange over the interval ending at tNext → SWMM strides to tNext → rates for the next interval. */
  step(vol, h, interval, tNext, app = null) {
    const { solver, swmm, net } = this, M = this.inletNodes.length;
    // F21: what each grate could take of the water arriving moving (0 without capture or the solver's approach flows)
    const cap = (m) => {
      if (!this.capture || !app || this.opt[m].capture !== 'hec22') return 0;
      const a = app.subarray(4 * m, 4 * m + 4), [gx, gy] = this.bedSlope[m];
      return grateCapture(a, Math.abs(a[3] ? gx : gy), this.dx, this.grates[m], this.opt[m]);
    };
    // SWMM gets exactly what the surface gave up (or received) over the interval, summed over each manhole's grates.
    // Overflow that SWMM discarded last interval was handed to the street by netting it out of this rate; it is credited
    // back so SWMM is not charged twice (it already booked it as flooding).
    const lat = new Float64Array(net.nodes.length);
    for (let r = 0; r < this.returns.length; r++) this.totals.outfallReturned += Math.max(0, -vol[M + r]); // what the ground received
    if (this.tailwater === 'local') for (let r = 0; r < this.returns.length; r++) this.totals.outfallDrawn += Math.max(0, vol[M + r]); // what ran back up the pipes from the ground
    // a window rerun: inlets outside the window replay what the existing run exchanged (prescribe: Map inlet → (t0, t1) ⇒ m³)
    if (this.prescribe) for (const [m, f] of this.prescribe) vol[m] = f(tNext - interval, tNext);
    for (let m = 0; m < M; m++) {
      const v = vol[m]; if (v > 0) this.totals.toNetwork += v; else this.totals.toSurface -= v;
      lat[this.inletNodes[m]] += v / interval + this.ret[m];
      this.totals.overflowReturned += this.ret[m] * interval;
    }
    if (this.roofArea) { // roof rain over the interval (rain is constant within an exchange interval: blocks align with it)
      const r = solver.rainRate;
      for (let i = 0; i < lat.length; i++) if (this.roofArea[i]) { const q = r * (this.roofRain ? this.roofRain[i] : 1) * this.roofArea[i]; lat[i] += q; this.totals.roofToSewer += q * interval; }
    }
    // SWMM books a negative lateral flow (water back up through an inlet) as external outflow; keep the total so the
    // combined balance can take it out of SWMM's outflow (it is on the street, not gone through an outfall)
    for (let i = 0; i < lat.length; i++) if (this.extra[i]) { lat[i] += this.extra[i]; this.totals.extra += this.extra[i] * interval; (this.extraNodes ??= new Set()).add(i); }
    this.extra.fill(0);
    for (let i = 0; i < lat.length; i++) if (lat[i] < 0 && (this.perNode[i] || this.roofArea?.[i])) this.totals.latOut += -lat[i] * interval;
    for (let i = 0; i < lat.length; i++) if (this.perNode[i] || this.roofArea?.[i] || this.extraNodes?.has(i)) swmm.setLatFlow(this.swIdx[i], lat[i]);
    const w = this.stageRamp > 0 ? Math.min(1, tNext / this.stageRamp) : 1, ramp = (L, inv, gated) => (w < 1 && L > inv && !gated ? inv + w * (L - inv) : L); // a gated outfall takes no backflow, so it has no start-up fill to soften, and a ramp would let it drain against a low level (compound K5)
    // a gated outlet is given the water level only while the node upstream of it holds water: SWMM books a held stage
    // above a shut gate as water stored in the outlet pipe that never came in (about half the pipe per outlet; tidal
    // sandbox T9). With a dry node upstream there is nothing to hold back, so no flow changes. Always on for tide-gated
    // off-site outlets (shoreOutfalls); gateHold: true extends it to every gated outfall (compound K7, K9)
    const up = this.gateUp ??= new Map(net.nodes.map((n, i) => (n.outfall && (n.tideGate || (this.gateHold && n.gated)) ? i : -1)).filter(i => i >= 0).map(i => [i, net.pipes.find(q => q.to === i)?.from ?? -1]));
    const held = (i, L, inv) => { const u = up.get(i) ?? -1; return u >= 0 && this.exchanged && this.state.head[u] - net.nodes[u].invert < 0.01 ? inv : L; };
    if (this.stage != null) for (const i of this.streamOutfalls) { const inv = net.nodes[i].invert; this._setStage(i, Math.max(ramp(held(i, this.stage, inv), inv, net.nodes[i].gated), inv)); }
    // 'local': an outfall with a return cell sees that cell's water instead (a dry cell: its own invert, a free fall)
    if (this.tailwater === 'local') this.returns.forEach((r, k) => { const L = h[M + k] > LOCAL_WET ? this.retZ[k] + h[M + k] : -Infinity; for (const i of r.nodes) { if (this.buried.has(i)) continue; const inv = net.nodes[i].invert; this._setStage(i, Math.max(ramp(held(i, L, inv), inv, net.nodes[i].gated), inv)); } });
    if (this.exchangeLog) { // what SWMM was given: lateral flow held over the interval, and the outfall levels set for it
      const X = this.xlog ??= { cum: new Float64Array(lat.length), rows: [], tLast: -Infinity, outfalls: net.nodes.map((n, i) => (n.outfall ? i : -1)).filter(i => i >= 0) };
      for (let i = 0; i < lat.length; i++) if (this.perNode[i] || this.roofArea?.[i] || this.extraNodes?.has(i)) X.cum[i] += lat[i] * interval;
      if (tNext - X.tLast >= this.exchangeLog - 1e-9) { X.rows.push([+tNext.toFixed(3), ...Array.from(X.cum, v => +v.toFixed(4)), ...X.outfalls.map(i => (this.xstage?.has(i) ? +this.xstage.get(i).toFixed(4) : null))]); X.tLast = tNext; }
    }
    this.exchanged = true;
    // advance SWMM step by step, integrating each node's overflow (flooding) volume exactly as SWMM books it
    const flood = new Float64Array(net.nodes.length), junc = this.junctions ??= net.nodes.map((n, i) => (n.outfall ? -1 : i)).filter(i => i >= 0);
    const into = new Float64Array(net.nodes.length); // m³ into each outfall this interval
    const drawn = this.tailwater === 'local' || this.stageReturns === 'net' ? new Float64Array(this.returns.length) : null; // m³ up the pipes from each return cell
    swmm.stepTo(tNext, (dt) => {
      for (const i of junc) { const q = swmm.node('OVERFLOW', this.swIdx[i]); if (q > 0) flood[i] += q * dt; }
      for (const i of this.outNodes) { const v = swmm.node(this.gateFlow && net.nodes[i].gated ? 'GATEFLOW' : 'INFLOW', this.swIdx[i]) * dt; this.outVol[i] += v; into[i] += v; }
      // SWMM reports an outfall's INFLOW as a positive rate whichever way its pipe runs (seen in benchmarks/compound K3:
      // pipe −0.30 m³/s, outfall INFLOW +0.30), so 'local' reads the pipes at each returning outfall, signed
      if (drawn) for (let k = 0; k < drawn.length; k++) for (const s of this.retPipes[k]) {
        const q = net.pipes[Math.abs(s) - 1], gi = this.gateFlow ? (s > 0 ? q.to : q.from) : -1; // gateFlow: read a gated outfall once, as its gate discharge
        if (gi >= 0 && net.nodes[gi].gated) { if (this.retPipes[k].find(t => (t > 0 ? net.pipes[t - 1].to : net.pipes[-t - 1].from) === gi) === s) drawn[k] -= swmm.node('GATEFLOW', this.swIdx[gi]) * dt; continue; }
        const v = Math.sign(s) * swmm.link('FLOW', this.lkIdx[Math.abs(s) - 1]) * dt; drawn[k] -= v;
        if (this.stageReturns === 'net' && v < 0) this.totals.stageBackflowGross += -v; // per pipe, per SWMM step
      }
    });
    // 'stage': what SWMM calls each outfall's inflow goes back on its cell (so water running up a pipe from its outfall
    // is also put on the cell: FINDINGS F30). 'local': the pipes' net volume, negative when the cell gives water up
    // stageNetted: backflow cancelled against outflow inside a cell's interval (two pipes opposite ways, or a flow that
    // flips sign). It is in SWMM's gross outflow but in neither outfallReturned nor stageBackflow, so it books as a
    // loss of that size: gross − booked backflow, the first suspect if a 'net' run's combined balance is off
    if (this.stageReturns === 'net') { const g0 = this.totals.stageBackflowGross - (this._gPrev ?? 0); let b = 0; this.returns.forEach((r, k) => { b += Math.max(0, drawn[k]); this.retQ[k] = Math.max(0, -drawn[k]) / interval; }); this.totals.stageBackflow += b; this.totals.stageNetted += g0 - b; this._gPrev = this.totals.stageBackflowGross; }
    else this.returns.forEach((r, k) => { let v = 0; for (const i of r.nodes) v += Math.max(0, into[i]); this.retQ[k] = (drawn ? -drawn[k] : v) / interval; });
    // network state → next interval's exchange: flooded volume goes back on the street over the next interval
    let surcharged = 0, flooding = 0;
    const overflow = flood.map(v => v / interval);
    net.nodes.forEach((n, i) => {
      const H = swmm.node('HEAD', this.swIdx[i]); this.state.head[i] = H;
      if (!n.outfall && H > n.ground - 0.05) surcharged++;
    });
    let back = null;
    if (this.twoWay) { // orifice flow out of pressurised manholes, capped per node by its pipe inflow
      back = new Float64Array(M); const want = new Float64Array(net.nodes.length);
      for (let m = 0; m < M; m++) {
        // water leaves over the crest, or against the street water above it
        const i = this.inletNodes[m], eta = this.zs[m] + Math.max(this.crest[m], h[m]), dH = this.state.head[i] - eta;
        if (dH > 0 && this.state.head[i] > this.zs[m] + this.crest[m]) { back[m] = this.opt[m].Co * this.opt[m].inletArea * this.grates[m] * Math.sqrt(2 * 9.81 * dH); want[i] += back[m]; }
      }
      for (let m = 0; m < M; m++) if (back[m] > 0) {
        // SWMM's node INFLOW holds a lateral flow only when it is positive (a negative one is booked as outflow,
        // dynwave.c), so take only a positive one off: subtracting last interval's negative return added it back to
        // the cap, which grew interval by interval on a surcharged network (Portland: 70k m³ returned for 38k taken in)
        const i = this.inletNodes[m], pipeIn = Math.max(0, swmm.node('INFLOW', this.swIdx[i]) - Math.max(0, swmm.node('LATFLOW', this.swIdx[i])));
        back[m] *= Math.min(1, pipeIn / want[i]);
      }
    }
    // follow: per manhole, what its pipes carried away over the interval just ended (its lateral inflow less what its
    // own level took up), and the part of its lateral inflow that did not come through its grates (roofs, underdrains)
    const carried = this.follow ? new Float64Array(net.nodes.length) : null, grateIn = this.follow ? new Float64Array(net.nodes.length) : null;
    if (this.follow) {
      for (let m = 0; m < M; m++) grateIn[this.inletNodes[m]] += vol[m] / interval + this.ret[m];
      for (let i = 0; i < carried.length; i++) if (this.perNode[i]) {
        const H = this.state.head[i]; carried[i] = Number.isFinite(this.Hprev[i]) ? lat[i] - (H - this.Hprev[i]) * this.nodeArea / interval : lat[i];
        this.Hprev[i] = H;
      }
    }
    for (let m = 0; m < M; m++) {
      const i = this.inletNodes[m], n = net.nodes[i];
      const share = overflow[i] / this.perNode[i]; // a manhole's overflow leaves through all of its grates
      const cm = cap(m); // free inflow only: a submerged grate keeps the orifice law on the head difference
      let take = inletFlow(h[m], this.zs[m], this.state.head[i], this.grates[m], this.opt[m], this.crest[m]), bk = back?.[m] ?? 0;
      if (cm > 0 && this.state.head[i] < this.zs[m] + this.crest[m]) take = Math.max(take, cm);
      if (this.follow && this.grates[m] > 0) {
        const o = this.opt[m], kA = o.Co * o.inletArea * this.grates[m] * (1 - Math.min(0.95, o.clog ?? 0));
        const free = Math.max(cm, inletFlow(h[m], this.zs[m], -Infinity, this.grates[m], o, this.crest[m])), eta = this.zs[m] + Math.max(this.crest[m], h[m]);
        const qm = vol[m] / interval + this.ret[m];                 // what went through this grate over the interval just ended
        const loss = Math.sign(qm) * (qm / kA) ** 2 / (2 * 9.81);  // the grate's own head loss at that rate
        const want = (carried[i] - (lat[i] - grateIn[i])) / this.perNode[i] + FOLLOW_GAIN * (eta - loss - this.state.head[i]) * this.nodeArea / interval / this.perNode[i];
        const qn = Math.min(free, Math.max(-bk, want));
        take = Math.max(0, qn); bk = Math.max(0, -qn);
      }
      this.q[m] = take - share - bk; this.ret[m] = share;
      if (this.prescribe?.has(m)) { this.q[m] = 0; this.ret[m] = 0; } // replayed: no surface exchange (the cell is outside the window)
      if (back) { this.totals.backflow += bk * interval; (this.backVol ??= new Float64Array(M))[m] += bk * interval; } // per grate too, for the books
      if (share > 0) (this.retVol ??= new Float64Array(M))[m] += share * interval;
      flooding += share;
    }
    for (let k = 0; k < this.returns.length; k++) this.q[M + k] = -this.retQ[k]; // negative: onto the ground
    net.nodes.forEach((n, i) => { if (!this.perNode[i] && overflow[i] > 0) this.totals.overflowLost += overflow[i] * interval; });
    this.state.surcharged = surcharged; this.state.flooding = flooding;
    net.pipes.forEach((p, k) => { this.state.flow[k] = swmm.link('FLOW', this.lkIdx[k]); this.state.depth[k] = swmm.link('DEPTH', this.lkIdx[k]); });
    this.record(vol, h, interval, tNext, flood);
    return this.q;
  }

  /**
   * Report books every exchange: per node the max head (HGL) and its time, time surcharged (head within 5 cm of the rim
   * or above, as `surcharged` counts) and flooded volume; per pipe max flow, max depth / D and max velocity; per inlet the
   * volume taken in, the peak rate and the peak depth at its grate, plus what the exchange asked back out of it: `backVol`
   * (pipe head above the street: backflow, the per-grate parts of `totals.backflow`) and `retVol` (its share of its
   * manhole's overflow); outfall inflows every 10 s.
   */
  record(vol, h, interval, t, flood) {
    const { swmm, net } = this, N = net.nodes.length, P = net.pipes.length, M = this.inletNodes.length;
    const r = this.rec ??= {
      nodes: Array.from({ length: N }, () => ({ maxHead: -Infinity, tMax: NaN, surchargedS: 0, floodVol: 0 })),
      pipes: Array.from({ length: P }, () => ({ maxQ: 0, tMaxQ: NaN, maxRatio: 0, maxV: 0 })),
      inlets: Array.from({ length: M }, () => ({ volume: 0, peakQ: 0, tPeakQ: NaN, maxDepth: 0 })),
      outfalls: net.nodes.map((n, i) => (n.outfall ? i : -1)).filter(i => i >= 0), series: [], tLast: -Infinity,
    };
    for (let i = 0; i < N; i++) {
      const H = this.state.head[i], s = r.nodes[i];
      if (H > s.maxHead) { s.maxHead = H; s.tMax = t; }
      if (!net.nodes[i].outfall && H > net.nodes[i].ground - 0.05) s.surchargedS += interval;
      s.floodVol += flood[i];
    }
    for (let k = 0; k < P; k++) {
      const s = r.pipes[k], q = Math.abs(this.state.flow[k]), D = net.pipes[k].D;
      if (q > s.maxQ) { s.maxQ = q; s.tMaxQ = t; }
      if (D > 0) s.maxRatio = Math.max(s.maxRatio, this.state.depth[k] / D);
      s.maxV = Math.max(s.maxV, Math.abs(swmm.link('VELOCITY', this.lkIdx[k])));
    }
    for (let m = 0; m < M; m++) {
      const s = r.inlets[m], v = vol[m]; if (v > 0) s.volume += v;
      const q = v / interval; if (q > s.peakQ) { s.peakQ = q; s.tPeakQ = t; }
      if (h[m] > s.maxDepth) s.maxDepth = h[m];
    }
    if (this.recordInlets) { r.cum ??= new Float64Array(M); for (let m = 0; m < M; m++) r.cum[m] += vol[m]; } // for window reruns: each inlet's exchange so far
    if (t - r.tLast >= 10 - 1e-9) { r.series.push([t, ...r.outfalls.map(i => swmm.node('INFLOW', this.swIdx[i]))]); if (r.cum) (r.inletSeries ??= []).push([t, ...r.cum]); r.tLast = t; }
  }
  /** An outfall's level for SWMM (m); kept for the exchange log (the stage as set, not SWMM's reported head). */
  _setStage(i, z) { this.swmm.setOutfallStage(this.swIdx[i], z); if (this.exchangeLog) (this.xstage ??= new Map()).set(i, z); }
  /** Core EXP-2026-713 A2: the exchange log (exchangeLog option), JSON-ready, or null. Each row: t (s, end of the
   *  interval the values were set for), each node's cumulative lateral volume into SWMM so far (m³, negative = out),
   *  then each outfall's level as set (m; null = never set, SWMM's own outfall type). A SWMM-alone replay applies the differences as lateral flows. */
  exchangeRecord() {
    const X = this.xlog; if (!X) return null;
    return { every: this.exchangeLog, nodes: this.net.nodes.map(n => n.name), outfalls: X.outfalls.map(i => this.net.nodes[i].name), rows: X.rows };
  }
  /** The report books (see record), JSON-ready: infinities as null. */
  report() {
    const r = this.rec; if (!r) return null;
    const fin = (v) => (Number.isFinite(v) ? v : null);
    return { nodes: r.nodes.map(s => ({ maxHead: fin(s.maxHead), tMax: fin(s.tMax), surchargedS: s.surchargedS, floodVol: s.floodVol })), pipes: r.pipes.map(s => ({ ...s, tMaxQ: fin(s.tMaxQ) })),
      inlets: r.inlets.map((s, m) => ({ ...s, tPeakQ: fin(s.tPeakQ), backVol: this.backVol?.[m] ?? 0, retVol: this.retVol?.[m] ?? 0 })), outfalls: r.outfalls, series: r.series, outVol: Array.from(this.outVol), ...(r.inletSeries ? { inletSeries: r.inletSeries } : {}) };
  }
}
