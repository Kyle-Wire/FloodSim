// EPA SWMM 5.2 engine (compiled to WebAssembly by tools/build-swmm.mjs) behind a small stepping API.
// Files live in the module's in-memory filesystem; units follow the .inp (FloodSim writes CMS / metres).

const OBJ = { GAGE: 0, SUBCATCH: 1, NODE: 2, LINK: 3 };
const P = { NODE_DEPTH: 303, NODE_HEAD: 304, NODE_VOLUME: 305, NODE_LATFLOW: 306, NODE_INFLOW: 307, NODE_OVERFLOW: 308, NODE_GATEFLOW: 310 /* Core EXP-2026-708 A9: patched SWMM builds only (vendored 5.2.4 returns 0) */, LINK_FLOW: 410, LINK_DEPTH: 411, LINK_VELOCITY: 412, LINK_FULLDEPTH: 405 };

export async function loadSWMM(url = new URL('../vendor/swmm-wasm/swmm.mjs', import.meta.url).href) {
  const { default: create } = await import(url);
  // the instance's linear memory, for checkpoints (src/checkpoint.js): the build does not export it, so it is caught
  // as the module instantiates
  const W = WebAssembly, inst = W.instantiate, stream = W.instantiateStreaming; let memory = null;
  const grab = (r) => { const ex = (r.instance ?? r).exports; for (const v of Object.values(ex)) if (v instanceof W.Memory) memory = v; return r; };
  W.instantiate = (...a) => inst.apply(W, a).then(grab); if (stream) W.instantiateStreaming = (...a) => stream.apply(W, a).then(grab);
  try { const e = new SWMM(await create({ print: () => {}, printErr: () => {} })); e.memory = memory; return e; }
  finally { W.instantiate = inst; if (stream) W.instantiateStreaming = stream; }
}

export class SWMM {
  constructor(M) {
    this.M = M;
    const w = (n, r, a) => M.cwrap(n, r, a);
    this._open = w('swmm_open', 'number', ['string', 'string', 'string']);
    this._start = w('swmm_start', 'number', ['number']);
    this._stride = w('swmm_stride', 'number', ['number', 'number']);
    this._step = w('swmm_step', 'number', ['number']);
    this._end = w('swmm_end', 'number', []);
    this._report = w('swmm_report', 'number', []);
    this._close = w('swmm_close', 'number', []);
    this._getError = w('swmm_getError', 'number', ['number', 'number']);
    this._getCount = w('swmm_getCount', 'number', ['number']);
    this._getIndex = w('swmm_getIndex', 'number', ['number', 'string']);
    this._getValue = w('swmm_getValue', 'number', ['number', 'number']);
    this._setValue = w('swmm_setValue', null, ['number', 'number', 'number']);
    this._massBal = w('swmm_getMassBalErr', 'number', ['number', 'number', 'number']);
    this._version = w('swmm_getVersion', 'number', []);
    this.buf = M._malloc(1024);
  }
  get version() { return this._version(); }
  _check(code, what) {
    if (!code) return;
    this._getError(this.buf, 1000);
    const msg = this.M.UTF8ToString(this.buf).trim();
    let rpt = ''; try { rpt = this.M.FS.readFile('/m.rpt', { encoding: 'utf8' }).split('\n').filter(l => /ERROR|WARNING/.test(l)).slice(0, 5).join(' | '); } catch { /* none */ }
    throw new Error(`SWMM ${what} failed (${code}): ${msg} ${rpt}`.trim());
  }
  /**
   * Load a model from .inp text and start the simulation. `outfallStages` (Core EXP-2026-713, off when unset): water
   * levels (m) to fix at outfalls before SWMM starts, as [[name or node index, z], ...] or a Map. SWMM books its Initial
   * Stored Volume at start, with each conduit at the average of its end depths; an outfall whose stage is set only after
   * start sits at its normal depth (about 0) there, and the first routing step then fills the outfall half of every
   * conduit to the tide unbooked (A3: 1,070 m³ of a 1,155 m³ gap). Set here, SWMM's own start uses the stage.
   */
  open(inp, { outfallStages = null } = {}) {
    this.M.FS.writeFile('/m.inp', inp); this.lastInp = inp;
    this._check(this._open('/m.inp', '/m.rpt', '/m.out'), 'open');
    if (outfallStages) for (const [k, z] of outfallStages) {
      const i = typeof k === 'number' ? k : this.index('NODE', k);
      if (i >= 0 && Number.isFinite(z)) this.setOutfallStage(i, z);
    }
    this._check(this._start(0), 'start');
    this.t = 0;
    // Core EXP-2026-701: the water SWMM keeps out of its books in surcharged manhole shafts (see shaftVolume)
    const { crowns, minSurfArea, edges } = nodeCrowns(inp);
    this._shaftNodes = [...crowns].map(([name, crown]) => [this.index('NODE', name), crown]).filter(([i]) => i >= 0);
    this._edges = edges.map(e => ({ ...e, i: this.index('NODE', e.outfall) })).filter(e => e.i >= 0);
    this._minSurf = minSurfArea; this.shaft = { start: this.shaftVolume(), end: null, edgeStart: this.edgeHalfVolume(), edgeEnd: null };
    const sj = startJump(inp, (name) => { const i = this.index('NODE', name); return i >= 0 ? this.node('DEPTH', i) : NaN; });
    this.shaft.startJump = sj.m3; this.shaft.startJumpSkipped = sj.skipped;
    // Core EXP-2026-721: SWMM's node-area storage minus its booked conduit storage (see nodeArea), start state
    this._nodeDepth = (name) => { const i = this.index('NODE', name); return i >= 0 ? this.node('DEPTH', i) : NaN; };
    const na = nodeArea(inp, this._nodeDepth); this.shaft.nodeAreaStart = na.m3; this.shaft.nodeSkipped = na.skipped; this.shaft.nodeOutStart = nodeArea(inp, this._nodeDepth, { outfallDepth: true }).m3;
  }
  /**
   * Water (m³) standing above the crown in the junctions' shafts. SWMM since 5.1.013 leaves the volume it holds at
   * MIN_SURFAREA out of initial and final storage (massbal.c), and a surcharged junction under SLOT stores its whole rise
   * above the crown that way (dynwave.c setNodeDepth). The books close only with it added (Core EXP-2026-701).
   */
  /** Core EXP-2026-702: water in the outfall half of each conduit that touches an outfall, L·a/2 at the outfall's depth
   *  (dynwave stores a conduit as L·(a1 + a2)/2, dwflow.c, and an outfall has no balance of its own, node.c), m³. */
  edgeHalfVolume() {
    let v = 0; for (const e of this._edges ?? []) v += 0.5 * e.L * xsectArea(e.shape, e.H, e.W, this.node('DEPTH', e.i) - e.off);
    return v;
  }
  shaftVolume() {
    let v = 0; for (const [i, crown] of this._shaftNodes ?? []) v += this._minSurf * Math.max(0, this.node('DEPTH', i) - crown);
    return v;
  }
  /** Advance by `sec` seconds of routing; returns elapsed simulation time (s). */
  stride(sec) {
    const p = this.buf;
    this._check(this._stride(Math.round(sec), p), 'step');
    this.t = this.M.getValue(p, 'double') * 86400;
    return this.t;
  }
  /**
   * Advance to elapsed time `t` (s) one routing step at a time, calling onStep(dt) after each; returns elapsed time.
   * Lets callers integrate per-step quantities (node overflow) exactly as SWMM's own mass balance does.
   */
  stepTo(t, onStep) {
    const p = this.buf;
    while (this.t < t - 1e-6) {
      this._check(this._step(p), 'step');
      const now = this.M.getValue(p, 'double') * 86400;
      if (now <= this.t) break; // end of simulation
      onStep?.(now - this.t); this.t = now;
    }
    return this.t;
  }
  count(type = 'NODE') { return this._getCount(OBJ[type]); }
  index(type, name) { return this._getIndex(OBJ[type], name); }
  node(prop, i) { return this._getValue(P['NODE_' + prop], i); }
  link(prop, i) { return this._getValue(P['LINK_' + prop], i); }
  setLatFlow(i, q) { this._setValue(P.NODE_LATFLOW, i, q); }
  /** Fix an outfall's water level (m), e.g. the observed tide where it discharges to a tidal stream. */
  setOutfallStage(i, z) { this._setValue(P.NODE_HEAD, i, z); }
  /** Continuity errors (%) — SWMM only computes these when the run ends (0 before). */
  massBalance() {
    const p = this.buf; this._massBal(p, p + 4, p + 8);
    return { runoff: this.M.getValue(p, 'float'), flow: this.M.getValue(p + 4, 'float') };
  }
  /** End the run and return the SWMM report text (continuity tables, node flooding, link surcharge). */
  finish() {
    if (this.shaft) { this.shaft.end = this.shaftVolume(); this.shaft.edgeEnd = this.edgeHalfVolume(); if (this.lastInp && this._nodeDepth) { this.shaft.nodeAreaEnd = nodeArea(this.lastInp, this._nodeDepth).m3; this.shaft.nodeOutEnd = nodeArea(this.lastInp, this._nodeDepth, { outfallDepth: true }).m3; } }
    this._end(); this._report(); const rpt = this.M.FS.readFile('/m.rpt', { encoding: 'utf8' }); this._close();
    return rpt;
  }
  /** Flow-routing continuity table from a finished report: volumes (10^6 L) and error (%). */
  static continuity(rpt, shaft = null) {
    const block = (rpt.split('Flow Routing Continuity')[1] ?? '').split('Highest Continuity Errors')[0];
    const row = (label) => { const m = block.match(new RegExp(label + '[ .]+(-?[\\d.]+)\\s+(-?[\\d.]+)')); return m ? Number(m[2]) : null; };
    return { externalInflow: row('External Inflow'), dryWeatherInflow: row('Dry Weather Inflow'), externalOutflow: row('External Outflow'), flooding: row('Flooding Loss'),
      initialStored: row('Initial Stored Volume'), finalStored: row('Final Stored Volume'),
      errorPct: Number(block.match(/Continuity Error \(%\)[ .]+(-?[\d.]+)/)?.[1] ?? NaN), ...(shaft ? shaftCorrection(block, row, shaft) : {}) };
  }
  dispose() { try { this._close(); } catch { /* already closed */ } this.M._free(this.buf); }
}

/** Core EXP-2026-701: the continuity error with the shaft water (swmm.shaft: m³ at the start and end) added to storage.
 *  SWMM's error is (inflows + initial storage − outflows − final storage) / (inflows + initial storage); its table is in
 *  10^6 L to 3 decimals, so the correction carries ±1 m³ of rounding in the base on small networks. */
function shaftCorrection(block, row, shaft) {
  const ins = ['Dry Weather Inflow', 'Wet Weather Inflow', 'Groundwater Inflow', 'RDII Inflow', 'External Inflow', 'Initial Stored Volume'].reduce((a, l) => a + (row(l) ?? 0), 0) * 1000;
  const err = Number(block.match(/Continuity Error \(%\)[ .]+(-?[\d.]+)/)?.[1] ?? NaN), d = (shaft.end ?? 0) - (shaft.start ?? 0);
  const e = (shaft.edgeEnd ?? 0) - (shaft.edgeStart ?? 0); // EXP-2026-702: the outfall half filled by the imposed stage
  const out = { shaftStartM3: +(shaft.start ?? 0).toFixed(3), shaftEndM3: +(shaft.end ?? 0).toFixed(3), correctedPct: ins > 0 ? +(err - 100 * d / ins).toFixed(3) : null,
    edgeHalfM3: +e.toFixed(3), fullyCorrectedPct: ins > 0 ? +(err - 100 * (d - e) / ins).toFixed(3) : null };
  // Core EXP-2026-717: water the first routing step adds to storage that Initial Stored Volume never held (startJump)
  if (Number.isFinite(shaft.startJump)) {
    out.startJumpM3 = +shaft.startJump.toFixed(3);
    out.bookedPct = ins > 0 ? +(err - 100 * (d - e - shaft.startJump) / ins).toFixed(3) : null;
  }
  // Core EXP-2026-721: the shaft term replaced by the node-area term (reading only; owners name it by their own amendments)
  if (Number.isFinite(shaft.nodeAreaStart) && Number.isFinite(shaft.nodeAreaEnd)) {
    const dn = shaft.nodeAreaEnd - shaft.nodeAreaStart, sj = Number.isFinite(shaft.startJump) ? shaft.startJump : 0;
    Object.assign(out, { nodeAreaStartM3: +shaft.nodeAreaStart.toFixed(3), nodeAreaEndM3: +shaft.nodeAreaEnd.toFixed(3), nodeSkipped: shaft.nodeSkipped ?? 0,
      nodePct: ins > 0 ? +(err - 100 * (dn - e - sj) / ins).toFixed(3) : null });
    // Core EXP-2026-708 A17: the same with outfall-ended conduits at the outfall's own depth (reading only)
    if (Number.isFinite(shaft.nodeOutStart) && Number.isFinite(shaft.nodeOutEnd)) out.nodeOutPct = ins > 0 ? +(err - 100 * (shaft.nodeOutEnd - shaft.nodeOutStart - e - sj) / ins).toFixed(3) : null;
  }
  return out;
}

const SLOT_CROWN_CUTOFF = 0.985257; // dynwave.c, SLOT surcharge
/** Flow area (m²) as dynwave stores it at a conduit end (dwflow.c getArea): full area plus the Preissmann slot (Sjoberg
 *  width, getSlotWidth) above the crown under SLOT; xsectArea below. CIRCULAR and RECT_CLOSED only. */
export function slotArea(shape, H, W, y, slot = true) {
  if (!(y > 0) || !(H > 0)) return 0;
  if (y < H || !slot) return xsectArea(shape, H, W, Math.min(y, H));
  const yn = y / H, wMax = shape === 'CIRCULAR' ? H : W;
  const w = yn < SLOT_CROWN_CUTOFF ? 0 : yn > 1.78 ? 0.01 * wMax : wMax * 0.5423 * Math.exp(-Math.pow(yn, 2.4));
  return xsectArea(shape, H, W, H) + (y - H) * w;
}

/**
 * Core EXP-2026-717: SWMM's start state is not its own storage rule. At swmm_start each conduit gets the average of its
 * end depths, each capped at full, and volume a(ybar)·L (flowrout.c initLinkDepths/initLinks), which Initial Stored
 * Volume books. The first dynwave step stores (a1 + a2)/2·L with the slot above the crown (dwflow.c). The difference
 * appears in step 1 with no flow booked (EXP-2026-716: 41 of A3's ~52 m³ residual with startStage). Computed here from
 * the start node depths (m³, + = storage the books never held). Shapes other than CIRCULAR / RECT_CLOSED are skipped
 * and counted. Reading only: no flow or depth changes.
 */
export function startJump(inp, depthOf) {
  const sec = (h) => (inp.split(new RegExp('\\[' + h + '\\]'))[1] ?? '').split(/\n\s*\[/)[0].split('\n').map(l => l.trim()).filter(l => l && !l.startsWith(';')).map(l => l.split(/\s+/));
  const opt = new Map(sec('OPTIONS').map(a => [a[0].toUpperCase(), (a[1] ?? '').toUpperCase()]));
  const slot = (opt.get('SURCHARGE_METHOD') ?? 'EXTRAN') === 'SLOT', elevOffsets = opt.get('LINK_OFFSETS') === 'ELEVATION';
  const inv = new Map(['JUNCTIONS', 'OUTFALLS', 'STORAGE', 'DIVIDERS'].flatMap(h => sec(h).map(a => [a[0], Number(a[1]) || 0])));
  const xs = new Map(sec('XSECTIONS').map(a => [a[0], { shape: a[1], H: Number(a[2]) || 0, W: Number(a[3]) || 0, barrels: Number(a[6]) || 1 }]));
  let m3 = 0, skipped = 0;
  for (const a of sec('CONDUITS')) {
    const x = xs.get(a[0]); if (!x) continue;
    if (x.shape !== 'CIRCULAR' && x.shape !== 'RECT_CLOSED') { skipped++; continue; }
    const L = Number(a[3]) || 0, end = (node, o) => { const off = elevOffsets ? (Number(o) || 0) - (inv.get(node) ?? 0) : (Number(o) || 0); return depthOf(node) - Math.max(0, off); };
    const y1 = Math.max(0, end(a[1], a[5])), y2 = Math.max(0, end(a[2], a[6]));
    if (!Number.isFinite(y1) || !Number.isFinite(y2)) { skipped++; continue; }
    const yBar = 0.5 * (Math.min(y1, x.H) + Math.min(y2, x.H));
    m3 += L * x.barrels * (0.5 * (slotArea(x.shape, x.H, x.W, y1, slot) + slotArea(x.shape, x.H, x.W, y2, slot)) - xsectArea(x.shape, x.H, x.W, yBar));
  }
  return { m3, skipped };
}

/** SWMM's getWidth (dwflow.c) for CIRCULAR (H = diameter) and RECT_CLOSED (H x W): the Sjoberg slot width above 0.985257
 *  of full under SLOT, otherwise the section's top width, held at the crown cutoff. */
export function slotWidth(shape, H, W, y, slot = true) {
  if (!(y > 0) || !(H > 0)) return 0;
  const yn = y / H, wMax = shape === 'CIRCULAR' ? H : W;
  if (slot && yn >= SLOT_CROWN_CUTOFF) return yn > 1.78 ? 0.01 * wMax : wMax * 0.5423 * Math.exp(-Math.pow(yn, 2.4));
  const d = yn >= SLOT_CROWN_CUTOFF ? SLOT_CROWN_CUTOFF * H : y;
  return shape === 'CIRCULAR' ? 2 * Math.sqrt(Math.max(0, d * (H - d))) : W;
}

/**
 * Core EXP-2026-720/721: water SWMM's node equations hold that its books do not (m³, + = books short). setNodeDepth moves
 * a junction by dV / max(sum of conduit halves, MIN_SURFAREA), each half (w_end + w_mid) modLength / 4 (findSurfArea,
 * getWidth with the slot); the books hold each conduit as L (a1 + a2) / 2 (getArea) and a junction as zero. Each
 * [JUNCTIONS] node is integrated from its invert to its present head as a level pool (both ends of a conduit at that
 * head); outfall and storage ends are left out (EXP-702's edge term covers outfall halves). EXP-720: on still pools,
 * surcharged or not, SWMM's own continuity error equals this term (k = 1, R2 0.9999). Shapes other than CIRCULAR /
 * RECT_CLOSED and non-conduit links are skipped and counted. Reading only: no flow or depth changes.
 */
// outfallDepth (Core EXP-2026-708 A17, reading only, off by default): a conduit whose far end is an OUTFALL keeps that
// end at the outfall's present depth (depthOf), not at the junction's head; SWMM's node equation takes the half-width
// at the mid depth (y_end + y_far)/2, so a shut stub with the sea above its crown sits in the slot while the level pool
// puts it in the open section. Valid where the outfall's depth held still while the junction filled (held tides).
export function nodeArea(inp, depthOf, { outfallDepth = false } = {}) {
  const sec = (h) => (inp.split(new RegExp('\\[' + h + '\\]'))[1] ?? '').split(/\n\s*\[/)[0].split('\n').map(l => l.trim()).filter(l => l && !l.startsWith(';')).map(l => l.split(/\s+/));
  const opt = new Map(sec('OPTIONS').map(a => [a[0].toUpperCase(), (a[1] ?? '').toUpperCase()]));
  const slot = (opt.get('SURCHARGE_METHOD') ?? 'EXTRAN') === 'SLOT', elevOffsets = opt.get('LINK_OFFSETS') === 'ELEVATION';
  const ms = Number(opt.get('MIN_SURFAREA')), minSurf = ms > 0 ? ms : 12.566 * 0.3048 ** 2;
  const route = Number(opt.get('ROUTING_STEP')) || 0, lstep = Number(opt.get('LENGTHENING_STEP')) || 0, tStep = lstep > 0 ? Math.min(route, lstep) : route;
  const junctions = new Map(sec('JUNCTIONS').map(a => [a[0], Number(a[1]) || 0]));
  const inv = new Map(['JUNCTIONS', 'OUTFALLS', 'STORAGE', 'DIVIDERS'].flatMap(h => sec(h).map(a => [a[0], Number(a[1]) || 0])));
  const xs = new Map(sec('XSECTIONS').map(a => [a[0], { shape: a[1], H: Number(a[2]) || 0, W: Number(a[3]) || 0, barrels: Number(a[6]) || 1 }]));
  const ends = new Map([...junctions.keys()].map(n => [n, []])); let skipped = 0;
  const outs = new Map(sec('OUTFALLS').map(a => [a[0], Number(a[1]) || 0]));
  for (const a of sec('CONDUITS')) {
    const x = xs.get(a[0]); if (!x) continue;
    if (x.shape !== 'CIRCULAR' && x.shape !== 'RECT_CLOSED') { skipped++; continue; }
    const L = Number(a[3]) || 0, n = Number(a[4]) || 0.013, off = (node, o) => { const v = Number(o) || 0; return elevOffsets ? v - (inv.get(node) ?? 0) : v; };
    const z1 = (inv.get(a[1]) ?? 0) + Math.max(0, off(a[1], a[5])), z2 = (inv.get(a[2]) ?? 0) + Math.max(0, off(a[2], a[6]));
    // lengthening (link.c conduit_getLengthFactor; SI): ratio = (sqrt(g yFull) + vFull) tStep / L
    const aFull = xsectArea(x.shape, x.H, x.W, x.H), pFull = x.shape === 'CIRCULAR' ? Math.PI * x.H : 2 * (x.H + x.W), vFull = (aFull / pFull) ** (2 / 3) * Math.sqrt(Math.abs(z1 - z2) / Math.max(L, 1e-6)) / n;
    const ratio = lstep > 0 && L > 0 ? (Math.sqrt(9.80665 * x.H) + vFull) * tStep / L : 1, modL = L * Math.max(1, ratio);
    const far = (node, z) => (outfallDepth && outs.has(node) ? Math.max(0, outs.get(node) + depthOf(node) - z) : null);
    if (ends.has(a[1])) ends.get(a[1]).push({ x, L, modL, zE: z1, zO: z2, yFar: far(a[2], z2) });
    if (ends.has(a[2])) ends.get(a[2]).push({ x, L, modL, zE: z2, zO: z1, yFar: far(a[1], z1) });
  }
  let m3 = 0;
  for (const [name, zN] of junctions) {
    const top = zN + depthOf(name); if (!Number.isFinite(top)) { skipped++; continue; }
    const mine = ends.get(name); if (!(top > zN)) continue;
    for (const c of mine) m3 -= c.L / 2 * c.x.barrels * slotArea(c.x.shape, c.x.H, c.x.W, top - c.zE, slot);
    const steps = Math.min(20000, Math.max(200, Math.ceil((top - zN) / 0.002)));
    for (let i = 0; i < steps; i++) {
      const h = zN + (top - zN) * (i + 0.5) / steps; let sa = 0;
      for (const c of mine) { const ye = h - c.zE, yo = c.yFar != null && Number.isFinite(c.yFar) ? c.yFar : Math.max(0, h - c.zO); sa += (slotWidth(c.x.shape, c.x.H, c.x.W, ye, slot) + slotWidth(c.x.shape, c.x.H, c.x.W, (Math.max(0, ye) + yo) / 2, slot)) * c.modL / 4 * c.x.barrels; }
      m3 += Math.max(sa, minSurf) * (top - zN) / steps;
    }
  }
  return { m3, skipped };
}

/** Core EXP-2026-724: each [JUNCTIONS] node's InitDepth (m) from .inp text, as a Map name -> m (for startStages'
 *  heldStart on a hotStage build). */
export function inpInitDepths(inp) {
  const body = (inp.split(/\[JUNCTIONS\]/)[1] ?? '').split(/\n\s*\[/)[0];
  return new Map(body.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith(';')).map(l => l.split(/\s+/)).map(a => [a[0], Number(a[3]) || 0]));
}

/** From .inp text: each junction's crown (m above its invert: the highest conduit top at it, LINK_OFFSETS DEPTH) and
 *  MIN_SURFAREA (m², SWMM's default 12.566 ft² when unset). Storage units and outfalls are left out. */
export function nodeCrowns(inp) {
  const sec = (h) => (inp.split(new RegExp('\\[' + h + '\\]'))[1] ?? '').split(/\n\s*\[/)[0].split('\n').map(l => l.trim()).filter(l => l && !l.startsWith(';')).map(l => l.split(/\s+/));
  const ms = Number(sec('OPTIONS').find(a => a[0] === 'MIN_SURFAREA')?.[1]), minSurfArea = ms > 0 ? ms : 12.566 * 0.3048 ** 2;
  const crowns = new Map(sec('JUNCTIONS').map(a => [a[0], 0])), h = new Map(sec('XSECTIONS').map(a => [a[0], Number(a[2]) || 0]));
  for (const a of sec('CONDUITS')) {
    const H = h.get(a[0]) ?? 0;
    for (const [node, off] of [[a[1], Number(a[5]) || 0], [a[2], Number(a[6]) || 0]]) if (crowns.has(node)) crowns.set(node, Math.max(crowns.get(node), off + H));
  }
  // conduits touching an outfall (EXP-2026-702): the outfall end's offset, the .inp length and the shape
  const outfalls = new Set(sec('OUTFALLS').map(a => a[0])), shp = new Map(sec('XSECTIONS').map(a => [a[0], { shape: a[1], H: Number(a[2]) || 0, W: Number(a[3]) || 0 }]));
  const edges = [];
  for (const a of sec('CONDUITS')) for (const [node, off] of [[a[2], Number(a[6]) || 0], [a[1], Number(a[5]) || 0]]) if (outfalls.has(node)) edges.push({ link: a[0], outfall: node, off, L: Number(a[3]) || 0, ...(shp.get(a[0]) ?? { shape: 'CIRCULAR', H: 0, W: 0 }) });
  return { crowns, minSurfArea, edges };
}

/** Flow area (m²) at depth y of a CIRCULAR (H = diameter) or RECT_CLOSED (H × W) section, capped at full; other shapes 0. */
export function xsectArea(shape, H, W, y) {
  if (!(y > 0) || !(H > 0)) return 0;
  const d = Math.min(y, H);
  if (shape === 'RECT_CLOSED' || shape === 'RECT_OPEN') return d * W;
  if (shape !== 'CIRCULAR') return 0;
  const th = 2 * Math.acos(1 - 2 * d / H); return H * H / 8 * (th - Math.sin(th));
}
