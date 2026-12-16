// EPA SWMM 5.2 engine (compiled to WebAssembly by tools/build-swmm.mjs) behind a small stepping API.
// Files live in the module's in-memory filesystem; units follow the .inp (FloodSim writes CMS / metres).

const OBJ = { GAGE: 0, SUBCATCH: 1, NODE: 2, LINK: 3 };
const P = { NODE_DEPTH: 303, NODE_HEAD: 304, NODE_VOLUME: 305, NODE_LATFLOW: 306, NODE_INFLOW: 307, NODE_OVERFLOW: 308, LINK_FLOW: 410, LINK_DEPTH: 411, LINK_VELOCITY: 412, LINK_FULLDEPTH: 405 };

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
    if (this.shaft) { this.shaft.end = this.shaftVolume(); this.shaft.edgeEnd = this.edgeHalfVolume(); }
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
  return { shaftStartM3: +(shaft.start ?? 0).toFixed(3), shaftEndM3: +(shaft.end ?? 0).toFixed(3), correctedPct: ins > 0 ? +(err - 100 * d / ins).toFixed(3) : null,
    edgeHalfM3: +e.toFixed(3), fullyCorrectedPct: ins > 0 ? +(err - 100 * (d - e) / ins).toFixed(3) : null };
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
