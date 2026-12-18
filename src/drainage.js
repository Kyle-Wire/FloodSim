// Stormwater drainage: synthetic street-following pipe network (data tier 2), SWMM .inp writer, inlet exchange
// hydraulics, and the lumped drainage rate (tier 3). Units: metres, seconds, m³/s.
//
// Tier 2 network, when no utility GIS exists:
//   1. Street graph from OSM (residential and up; alleys and parking aisles excluded), clipped to the domain.
//   2. Manholes with inlets at intersections, dead ends, the domain edge, and every `spacing` m along streets.
//      Ground = gutter low point (lowest open DEM cell within 3 m), the inlet sits on that cell.
//   3. Outfalls at nodes near mapped streams, and where streets leave the domain (the network continues off-site).
//   4. Tree: multi-source Dijkstra from the outfalls, penalising pipes that would run against the ground slope.
//   5. Rational method sizing, Q = C·i(tc)·A: drainage areas by nearest inlet, C from imperviousness, i from the site's
//      Atlas 14 design storm at the time of concentration; Manning full-flow diameter rounded up to standard sizes,
//      never shrinking downstream. Inverts keep `cover` m over the crown and at least 0.5 % slope.
import { toCells } from './ingest.js';
import { IMPERVIOUS } from './terrain.js';
import { dwfAbove, rotated } from './cso.js';
import { ddf } from './storm.js';

const SIZES = [0.3, 0.375, 0.45, 0.525, 0.6, 0.675, 0.75, 0.9, 1.05, 1.2, 1.35, 1.5, 1.8, 2.1, 2.4, 2.7, 3.0];
/**
 * A published outfall size (NYC DEP 8rjn-kpsh `of_size`) → { shape, rise, span, barrels, flap } in metres, or null when it
 * cannot be read with confidence. Core EXP-2026-706, 12 Dec 2026. Forms seen: `54" DIA`, `DBL 12' 9" X 6'`,
 * `9' X 4' FT`, `7' X  5'`, `3BL 7' 4" X 7' 4"`, `4' X 2' 4" EGG`, `18" SQUARE`, `12" DIA FLAP`. DBL/DB = 2 barrels,
 * nBL = n barrels (at most 6). A X B = span A, rise B (assumed order: the data does not say), a closed box; EGG = SWMM EGG
 * with the larger figure as its height; one figure with DIA (or alone, in inches) = a circle; SQUARE = a square box.
 * "FLAP" is returned as flap: true and acted on by nobody (the dataset has no tide-gate field). Bare numbers with no
 * unit, ranges of pipes, canals and anything else are unreadable (null), and the caller keeps its own size.
 */
export function parseOutfallSize(text) {
  if (typeof text !== 'string') return null;
  let t = text.toUpperCase().replace(/\s+/g, ' ').trim(), barrels = 1;
  const flap = /\bFLAP\b/.test(t), egg = /\bEGG\b/.test(t), dia = /DIA\b/.test(t), square = /\bSQUARE\b/.test(t);
  const b = t.match(/^(DBL|DB|(\d+)BL)\b\s*/);
  if (b) { barrels = b[2] ? Number(b[2]) : 2; t = t.slice(b[0].length); }
  if (!(barrels >= 1 && barrels <= 6)) return null;
  t = t.replace(/\(.*?\)/g, ' ').replace(/\b(DIA|SQUARE|FLAP|EGG|FTRC|FT|ARCH|OVAL|ELLIP|PVC|CLAY|STEEL|ELBOW|EL|HOSE)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const IN = 0.0254, FT = 0.3048;
  const len = (u) => { // 12' 9" | 12'9" | 8'-10 1/2" | 5' 11-1/2" | 54" | 15'
    u = u.trim(); let m = u.match(/^(\d+(?:\.\d+)?)\s*'\s*(?:-?\s*(\d+)(?:\s*[- ]\s*(\d)\/(\d))?\s*"?\s*(?:-?\s*(\d)\/(\d)\s*")?)?$/);
    if (m) return Number(m[1]) * FT + (m[2] ? (Number(m[2]) + (m[3] ? m[3] / m[4] : 0)) * IN : 0);
    m = u.match(/^(\d+(?:\.\d+)?)(?:\s*[- ]\s*(\d)\/(\d))?\s*"$/);
    if (m) return (Number(m[1]) + (m[2] ? m[2] / m[3] : 0)) * IN;
    return null;
  };
  const parts = t.split(/\s*X\s*/);
  if (parts.length === 1) {
    const d = len(parts[0]); if (!(d > 0)) return null;
    if (square) return { shape: 'RECT_CLOSED', rise: d, span: d, barrels, flap };
    if (dia || /"$/.test(parts[0].trim())) return { shape: egg ? 'EGG' : 'CIRCULAR', rise: d, span: d, barrels, flap };
    return null;
  }
  if (parts.length !== 2) return null;
  const a = len(parts[0]), c = len(parts[1]); if (!(a > 0 && c > 0)) return null;
  if (egg) return { shape: 'EGG', rise: Math.max(a, c), span: Math.min(a, c), barrels, flap };
  return { shape: 'RECT_CLOSED', rise: c, span: a, barrels, flap };
}

const NETWORK_ROADS = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential',
  'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link']);
const G = 9.81;

export const DESIGN_DEFAULTS = {
  spacing: 60,          // m between inlets along a street
  splitLong: false,     // true: straight runs longer than `spacing` get manholes along them (off: only at street vertices)
  gutterDrop: null,     // m: a synthetic grate may sit at most this far below the ground under its street node (null: no guard). FLD-E4,
                        // EXP-2026-205/207: without it `lowest()` can put a grate on a canal or basin bed next to the street
  cover: 1.2,           // m of cover over the pipe crown
  minSlope: 0.005,
  n: 0.013,             // concrete pipe
  designARI: 10,        // yr; typical US storm sewer design storm
  inletTime: 10,        // min, overland time to the first inlet
  pipeVel: 1.0,         // m/s, travel-time estimate for tc
  fallbackIntensity: 100, // mm/hr when Atlas 14 is unavailable
  inletArea: 0.2,       // m², one grate opening (≈ 0.6 × 0.35 m clear)
  inletPerim: 2.0,      // m, weir length of one grate
  Cw: 0.5, Co: 0.6,     // weir and orifice coefficients. 0.32 (F15's fit to the Sheffield rig) was tried as the default
                        // on 22 Nov 2026 and failed its rule (benchmarks/physics/street/FIXES-2.md, Outcome)
  capture: 'hec22',     // a grate on a grade also takes HEC-22's share of the water arriving moving (F21,
  grateW: 0.6, grateL: 0.9, // grateCapture); null = the depth law alone. The grate's size for it (m, a 2 × 3 ft grate)
  continuation: 100,    // m of off-site pipe beyond each boundary outlet (stands in for the downstream sewer)
  grateMerge: 12,       // m: real grates closer than this along a street share a manhole
  surDepth: 0,          // open manholes when the coupler takes water in only: a full node overflows (SWMM 'flooding') and the
                        // coupler returns that volume to the street. With two-way exchange (the app default) toINP's
                        // `pressurise` seals inlet manholes instead and water comes back through the inlet on the head
                        // difference. An uncapped return orifice once turned surcharge pressure into phantom water; the
                        // coupler now caps each manhole's return at what its pipes deliver.
};

/**
 * @param fine   GridRef of the DEM grid
 * @param f      fine layers {z, bld, road, cls}
 * @param osm    {roads, waterways}
 * @param pf     Atlas 14 table (or null)
 * @param sim    {nx, ny, F, mask, z} solver grid (for inlet cells)
 */
/** Grate guard beside water (shared with street ponding's FLD-E4 guard): a grate may not snap more than `drop` m below the
 * ground at its mapped point, and searches up to `reach` m for a dry cell. Used with shoreWater (compound EXP-2026-506). */
export const GRATE_GUARD = { drop: 0.3, reach: 3 };

export function synthNetwork(fine, f, osm, pf, sim, opts = {}) {
  const o = { ...DESIGN_DEFAULTS, ...opts }, dx = fine.dx, W = fine.nx, H = fine.ny;
  const inside = (p) => p[0] >= 0 && p[1] >= 0 && p[0] < W && p[1] < H;

  // ---- 1. street graph (vertex key = exact OSM coordinate, so shared vertices join ways)
  const vid = new Map(), V = [], adj = [];
  const vertex = (ll, p) => { const k = ll[0] + ',' + ll[1]; let i = vid.get(k); if (i === undefined) { i = V.length; vid.set(k, i); V.push({ p, out: false }); adj.push(new Map()); } return i; };
  // segments are clipped to the area; where a street crosses the boundary, the crossing point becomes an edge vertex
  // (a long segment with both ends outside still drains the strip it crosses)
  const clipVertex = (p) => { const k = 'clip:' + p[0].toFixed(3) + ',' + p[1].toFixed(3); let i = vid.get(k); if (i === undefined) { i = V.length; vid.set(k, i); V.push({ p, edge: true }); adj.push(new Map()); } return i; };
  const eps = 1e-6;
  for (const r of osm.roads) {
    if (!NETWORK_ROADS.has(r.kind)) continue;
    const pts = toCells(fine, r.line);
    for (let s = 0; s + 1 < pts.length; s++) {
      const a = pts[s], b = pts[s + 1], d = [b[0] - a[0], b[1] - a[1]];
      let t0 = 0, t1 = 1; // Liang–Barsky against [0, W−eps] × [0, H−eps]
      for (const [p, q] of [[-d[0], a[0]], [d[0], W - eps - a[0]], [-d[1], a[1]], [d[1], H - eps - a[1]]]) {
        if (p === 0) { if (q < 0) { t0 = 2; break; } continue; }
        const t = q / p; if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
      }
      if (t0 >= t1) continue;
      const at = (t) => [a[0] + t * d[0], a[1] + t * d[1]];
      const u = t0 > 0 ? clipVertex(at(t0)) : vertex(r.line[s], a), v = t1 < 1 ? clipVertex(at(t1)) : vertex(r.line[s + 1], b);
      const L = Math.hypot(d[0], d[1]) * (t1 - t0) * dx;
      if (!(L > 0) || u === v) continue;
      // splitLong (off by default): a straight run longer than the manhole spacing gets interior vertices, so it gets
      // manholes and grates along it (a chain only gains a manhole at a vertex, and a straight block has none)
      const parts = o.splitLong ? Math.max(1, Math.ceil(L / o.spacing - 1e-9)) : 1;
      let prev = u;
      for (let q = 1; q <= parts; q++) {
        const nxt = q === parts ? v : clipVertex(at(t0 + (t1 - t0) * q / parts));
        if (q < parts) { V[nxt].edge = false; V[nxt].split = true; } // not an edge crossing: a manhole of its own (step 2)
        if (nxt !== prev) { adj[prev].set(nxt, L / parts); adj[nxt].set(prev, L / parts); }
        prev = nxt;
      }
    }
  }

  // ---- 1b. real inlets (utility GIS): snap each grate to its street; grates within `grateMerge` m along a street share one
  //          manhole (each keeps its own exchange cell), which keeps conduits long enough for stable dynamic-wave routing;
  //          grates more than 25 m from a modelled street get a lateral to the nearest manhole (≤ 60 m)
  const real = o.realInlets?.length > 0;
  let unconnected = 0;
  if (real) {
    const BK = 25 / dx, buckets = new Map(), bkey = (i, j) => i + ',' + j, edges = [];
    for (let u = 0; u < V.length; u++) for (const [v] of adj[u]) if (u < v) edges.push([u, v]);
    edges.forEach(([u, v], ei) => {
      const a = V[u].p, b = V[v].p;
      for (let j = Math.floor(Math.min(a[1], b[1]) / BK); j <= Math.floor(Math.max(a[1], b[1]) / BK); j++)
        for (let i = Math.floor(Math.min(a[0], b[0]) / BK); i <= Math.floor(Math.max(a[0], b[0]) / BK); i++) { const k = bkey(i, j); if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(ei); }
    });
    const perEdge = new Map(), off = [];
    for (const g of o.realInlets) {
      const p = toCells(fine, [[g.lon, g.lat]])[0]; if (!inside(p)) continue;
      p.open = g.open ?? 1; // share of the grate not blocked by debris
      p.crest = g.crest ?? null; // its opening above the street (null: the area's setting)
      p.hyd = g.hyd ?? null; // its own opening, weir length and coefficients (its kind of inlet; null: the area's setting)
      let best = null; const bi = Math.floor(p[0] / BK), bj = Math.floor(p[1] / BK);
      for (let j = bj - 1; j <= bj + 1; j++) for (let i = bi - 1; i <= bi + 1; i++) for (const ei of buckets.get(bkey(i, j)) || []) {
        const [u, v] = edges[ei], a = V[u].p, b = V[v].p, ex = b[0] - a[0], ey = b[1] - a[1], L2 = ex * ex + ey * ey || 1e-12;
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / L2)), d = Math.hypot(p[0] - a[0] - t * ex, p[1] - a[1] - t * ey);
        if (!best || d < best.d) best = { ei, t, d };
      }
      if (best && best.d * dx <= 25) { if (!perEdge.has(best.ei)) perEdge.set(best.ei, []); perEdge.get(best.ei).push({ t: best.t, g: p }); }
      else off.push(p);
    }
    const newVertex = (p, grates) => { V.push({ p, grates }); adj.push(new Map()); return V.length - 1; };
    const link = (a, b) => { const L = Math.hypot(V[a].p[0] - V[b].p[0], V[a].p[1] - V[b].p[1]) * dx; if (a !== b && L > 0) { adj[a].set(b, L); adj[b].set(a, L); } };
    for (const [ei, list] of perEdge) {
      const [u, v] = edges[ei], a = V[u].p, b = V[v].p, Lm = Math.hypot(b[0] - a[0], b[1] - a[1]) * dx;
      list.sort((x, y) => x.t - y.t);
      adj[u].delete(v); adj[v].delete(u);
      let prev = u, group = null;
      const flush = () => {
        if (!group) return;
        const t = group.t / group.n;
        if (t * Lm < o.grateMerge) (V[u].grates ??= []).push(...group.g);
        else if ((1 - t) * Lm < o.grateMerge) (V[v].grates ??= []).push(...group.g);
        else { const w = newVertex([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])], group.g); link(prev, w); prev = w; }
        group = null;
      };
      for (const it of list) {
        if (group && (it.t - group.t0) * Lm > o.grateMerge) flush();
        if (!group) group = { t0: it.t, t: 0, n: 0, g: [] };
        group.t += it.t; group.n++; group.g.push(it.g);
      }
      flush(); link(prev, v);
    }
    for (const p of off) {
      let bv = -1, bd = Infinity;
      for (let i = 0; i < V.length; i++) if (adj[i].size) { const d = Math.hypot(V[i].p[0] - p[0], V[i].p[1] - p[1]); if (d < bd) { bd = d; bv = i; } }
      if (bv >= 0 && bd * dx <= 60) link(newVertex(p, [p]), bv); else unconnected++;
    }
  }

  // ---- 2. manholes: junctions, ends, edges, inlets, and every `spacing` m along chains (100 m when inlets are real)
  const spacing = real ? Math.max(100, o.spacing) : o.spacing;
  const isKey = V.map((v, i) => adj[i].size > 0 && (adj[i].size !== 2 || v.edge || v.split || v.grates?.length > 0));
  const nodes = [], nodeOf = new Map(), pipesRaw = [];
  const addNode = (i) => { if (!nodeOf.has(i)) { nodeOf.set(i, nodes.length); nodes.push({ v: i, p: V[i].p, edge: !!V[i].edge, grates: V[i].grates || [] }); } return nodeOf.get(i); };
  const seen = new Set();
  for (let s = 0; s < V.length; s++) {
    if (!isKey[s]) continue;
    for (const [n1] of adj[s]) {
      const ek = s < n1 ? s + ':' + n1 : n1 + ':' + s; if (seen.has(ek)) continue;
      // walk the chain s → n1 → … until the next key vertex
      let prev = s, cur = n1, acc = adj[s].get(n1), from = s; seen.add(ek);
      while (true) {
        if (isKey[cur] || acc >= spacing) {
          pipesRaw.push([addNode(from), addNode(cur), acc]);
          if (isKey[cur]) break;
          from = cur; acc = 0;
        }
        let next = -1; for (const [nb] of adj[cur]) if (nb !== prev) { next = nb; break; }
        if (next < 0 || (next === s && acc === 0)) break;
        const k2 = cur < next ? cur + ':' + next : next + ':' + cur; if (seen.has(k2)) break; seen.add(k2);
        acc += adj[cur].get(next); prev = cur; cur = next;
      }
    }
  }
  if (!nodes.length) return null;

  // ground and grate cells. Synthetic: one grate at the gutter low point within 3 m. Real: each grate at the lowest
  // open DEM cell within 1 m of its surveyed position (lidar and GIS both carry ~1 m error); ground = lowest grate.
  const lowest = (p, r, floor = -Infinity) => { // floor: skip cells lower than this (the gutterDrop guard)
    const ci = Math.floor(p[0]), cj = Math.floor(p[1]); let best = Infinity, bk = -1;
    for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (i < 0 || j < 0 || i >= W || j >= H) continue; const k = j * W + i;
      if (!f.bld[k] && f.z[k] >= floor && f.z[k] < best) { best = f.z[k]; bk = k; }
    }
    if (bk < 0) bk = Math.min(H - 1, Math.max(0, cj)) * W + Math.min(W - 1, Math.max(0, ci));
    return bk;
  };
  // shoreWater on (compound EXP-2026-506 build check, 12 Dec 2026): a real grate beside a canal snapped to the canal wall
  // (Hamilton J181: basin ground 1.06 m, snapped cell -0.08 m) or its solver cell straddled the canal edge (J282: 2 m cell
  // mean -0.19 m), so it took canal water from the first step. With shoreWater, a real grate skips fine cells on shore
  // water, cells more than `grateDrop` m below the ground at the mapped point, and cells whose solver cell (F x F) holds
  // any shore water; if none is left within `grateReach` m it stays at its plain snap. Off (no shoreWater): unchanged.
  const Fs = Math.max(1, sim?.F ?? 1), sw = o.shoreWater;
  const solverWet = sw ? (k) => { const I = Math.floor((k % W) / Fs) * Fs, J = Math.floor(((k / W) | 0) / Fs) * Fs;
    for (let j = J; j < Math.min(H, J + Fs); j++) for (let i = I; i < Math.min(W, I + Fs); i++) if (sw[j * W + i]) return true; return false; } : null;
  const grateCell = (g, r) => {
    const plain = lowest(g, r); if (!sw) return plain;
    const ci = Math.floor(g[0]), cj = Math.floor(g[1]), k0 = Math.min(H - 1, Math.max(0, cj)) * W + Math.min(W - 1, Math.max(0, ci));
    const floor = f.z[k0] - (o.grateDrop ?? GRATE_GUARD.drop), reach = Math.max(r, Math.ceil((o.grateReach ?? GRATE_GUARD.reach) / dx));
    for (let rr = r; rr <= reach; rr++) {
      let best = Infinity, bk = -1;
      for (let j = cj - rr; j <= cj + rr; j++) for (let i = ci - rr; i <= ci + rr; i++) {
        if (i < 0 || j < 0 || i >= W || j >= H) continue; const k = j * W + i;
        if (f.bld[k] || sw[k] || f.z[k] < floor || solverWet(k)) continue;
        if (f.z[k] < best) { best = f.z[k]; bk = k; }
      }
      if (bk >= 0) return bk;
    }
    return plain;
  };
  for (const n of nodes) {
    // gutterDrop (off by default): the grate stays within gutterDrop m below the ground under the node (EXP-2026-205: grates on
    // a canal bed beside the street took 56-99 % of all inlet capture at Hamilton Beach; the water mask did not see the canal)
    const zNode = f.z[Math.min(H - 1, Math.max(0, Math.floor(n.p[1]))) * W + Math.min(W - 1, Math.max(0, Math.floor(n.p[0])))];
    const gutter = o.gutterDrop == null ? lowest(n.p, 3) : lowest(n.p, 3, zNode - o.gutterDrop);
    n.inletFine = real ? n.grates.map(g => grateCell(g, Math.max(1, Math.round(1 / dx)))) : [gutter];
    n.grateOpen = real ? n.grates.map(g => g.open ?? 1) : [1];
    n.grateCrest = real ? n.grates.map(g => g.crest ?? null) : [null];
    n.grateHyd = real ? n.grates.map(g => g.hyd ?? null) : [null];
    n.fineCell = n.inletFine[0] ?? gutter; n.gutter = gutter;
    n.ground = n.inletFine.length ? Math.min(...n.inletFine.map(k => f.z[k])) : f.z[gutter];
  }

  // ---- 3. outfalls: near a stream, or where a street leaves the domain
  const streams = (osm.waterways || []).filter(w => /stream|river|canal|drain|ditch/.test(w.kind)).map(w => toCells(fine, w.line));
  const nearStream = (p) => streams.some(line => { for (let s = 0; s + 1 < line.length; s++) if (segDist(p, line[s], line[s + 1]) * dx < 30) return true; return false; });
  const nadj = nodes.map(() => []);
  for (const [a, b, L] of pipesRaw) if (a !== b) { nadj[a].push([b, L]); nadj[b].push([a, L]); }
  // outfallCity (Core EXP-2026-706, off by default): abandoned outfalls (ABND) and inlet records (INLT) are not outfalls
  // A1 (16 Dec 2026): DIRECT (private direct discharge, 1-12 in pipes in the T0) is left out too: only DEP drainage outfalls join
  const cityOn = !!o.outfallCity, skipTypes = new Set(['ABND', 'INLT', 'DIRECT']);
  const realList = cityOn ? (o.realOutfalls || []).filter(q => !skipTypes.has(String(q.system ?? '').toUpperCase())) : (o.realOutfalls || []);
  const realOut = realList.map(q => toCells(fine, [[q.lon, q.lat]])[0]);
  // shoreWater (off by default): a street end within `shoreDist` m of open water (the fine-grid water mask: a bay, a
  // harbour, a tidal creek that is not a mapped stream line) discharges there, like an outfall into a stream, so it
  // feels the tide. Without it a coastal network drains only to the edges of the area and never sees the sea
  // (benchmarks/tidal, probe of 10 Dec 2026).
  const shoreR = o.shoreWater ? Math.ceil((o.shoreDist ?? 30) / dx) : 0;
  const nearShore = (p) => { // the lowest open-water cell centre within shoreDist (nearest on a tie), or null
    // lowest, not nearest: the water mask carries 30 m land-cover pixels that overlap dry banks (TSH run, 10 Dec 2026:
    // 5 of 7 outfalls landed on ground 0.3 to 0.7 m above the tide), and the lowest masked cell is the water itself
    if (!shoreR) return null;
    const ci = Math.floor(p[0]), cj = Math.floor(p[1]); let best = null, bz = Infinity, bd = Infinity;
    for (let j = Math.max(0, cj - shoreR); j <= Math.min(H - 1, cj + shoreR); j++) for (let i = Math.max(0, ci - shoreR); i <= Math.min(W - 1, ci + shoreR); i++) {
      const k = j * W + i; if (!o.shoreWater[k] || f.bld[k]) continue;
      const d = Math.hypot(i - ci, j - cj); if (d > shoreR) continue;
      if (f.z[k] < bz - 1e-3 || (Math.abs(f.z[k] - bz) <= 1e-3 && d < bd)) { bz = f.z[k]; bd = d; best = [i + 0.5, j + 0.5]; }
    }
    return best;
  };
  // A mapped (utility) outfall is not a node of its own: the street node within 50 m of it becomes the outfall, and that
  // node can stand well inland of the water. So with shoreWater on, the mapped point itself is also tested: if open water
  // lies within shoreDist of it, the node's outfall goes to that water like any shore outfall and feels the tide. Without
  // this a real outfall drained freely with its pipe below bay level (Linden Pl, 11 Dec 2026: 2,535 m3 through one
  // outfall). With shoreWater off, or no water near the mapped point, nothing changes.
  const realShore = shoreR ? realOut.map(q => nearShore(q)) : [];
  // one mapped outfall on the water is one outfall: only the street node nearest to it (within 50 m) discharges there.
  // (Otherwise every node within 50 m would be an outfall, and the ones left free would drain the tide straight out.)
  const shoreTaker = realShore.map((w, i) => { if (!w) return -1; let bi = -1, bd = 50; nodes.forEach((n, m) => { const d = Math.hypot(realOut[i][0] - n.p[0], realOut[i][1] - n.p[1]) * dx; if (d < bd) { bd = d; bi = m; } }); return bi; });
  if (!cityOn) nodes.forEach((n, m) => {
    n.shore = nearShore(n.p);
    let ri = -1, rd = 50; realOut.forEach((q, i) => { if (realShore[i] && shoreTaker[i] !== m) return; const d = Math.hypot(q[0] - n.p[0], q[1] - n.p[1]) * dx; if (d < rd) { rd = d; ri = i; } });
    n.realOutfall = ri >= 0; if (ri >= 0) { n.realIdx = ri; n.realDist = rd; }
    if (!n.shore && ri >= 0 && realShore[ri]) n.shore = realShore[ri];
    n.stream = nearStream(n.p) || !!n.shore;
    n.outfall = n.edge || n.stream || n.realOutfall;
  });
  else { // outfallCity A1: ONE node per mapped outfall and one outfall per node, nearest pairs first (within 50 m); the other
    // nodes within 50 m stay junctions and drain to it (the 50 m rule made every one of them an outfall, and two
    // neighbouring outfall nodes with no pipe between them were both dropped with their grates: Linden, EXP-706 T0)
    const pairs = [];
    realOut.forEach((q, i) => nodes.forEach((n, m) => { const d = Math.hypot(q[0] - n.p[0], q[1] - n.p[1]) * dx; if (d < 50) pairs.push([d, i, m]); }));
    pairs.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    nodes.forEach(n => { n.shore = nearShore(n.p); n.realOutfall = false; });
    const got = new Set();
    for (const [d, i, m] of pairs) { const n = nodes[m]; if (got.has(i) || n.realOutfall) continue; got.add(i); Object.assign(n, { realOutfall: true, realIdx: i, realDist: d }); if (!n.shore && realShore[i]) n.shore = realShore[i]; }
    nodes.forEach(n => { n.stream = nearStream(n.p) || !!n.shore; n.outfall = n.edge || n.stream || n.realOutfall; });
  }

  // outfallReach (m, Core EXP-2026-706, off = 50): a mapped outfall no street node reached within 50 m joins the ONE
  // nearest node within the reach whose straight line to it crosses no building cell (street ponding's "never across a
  // block"), instead of being dropped (compound EXP-509/517: Rockaway trunks 65-121 m from the nearest node). The 50 m
  // rule above is untouched; a node already taken by another mapped outfall is not taken again.
  const reach = Math.max(50, Number(o.outfallReach) || 50), joinLog = cityOn || reach > 50;
  const clear = (a, b) => { // no building cell on the segment a → b (fine-cell coordinates), ends excepted
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.ceil(L * 2);
    for (let s = 1; s < k; s++) { const x = a[0] + (b[0] - a[0]) * s / k, y = a[1] + (b[1] - a[1]) * s / k; if (Math.hypot(x - a[0], y - a[1]) < 1 || Math.hypot(x - b[0], y - b[1]) < 1) continue;
      const i = Math.floor(x), j = Math.floor(y); if (i >= 0 && j >= 0 && i < W && j < H && f.bld?.[j * W + i]) return false; }
    return true;
  };
  if (reach > 50) realOut.forEach((q, i) => {
    if (nodes.some(n => n.realIdx === i)) return;
    let bi = -1, bd = reach;
    nodes.forEach((n, m) => { if (n.realOutfall) return; const d = Math.hypot(q[0] - n.p[0], q[1] - n.p[1]) * dx; if (d < bd && clear(n.p, q)) { bd = d; bi = m; } });
    if (bi < 0) return;
    const n = nodes[bi];
    Object.assign(n, { realOutfall: true, realIdx: i, realDist: bd, reachJoin: true });
    if (!n.shore && realShore[i]) n.shore = realShore[i];
    n.stream = nearStream(n.p) || !!n.shore; n.outfall = true;
  });
  // outfallCity: the joined outfall's published section, and the mapped point its outlet runs to
  if (cityOn) nodes.forEach(n => { if (!n.realOutfall) return; const q = realList[n.realIdx]; n.citySection = parseOutfallSize(q?.size); n.cityP = realOut[n.realIdx]; });

  // ---- 4. drainage tree (Dijkstra from all outfalls; uphill runs cost extra)
  const dist = new Float64Array(nodes.length).fill(Infinity), parent = new Int32Array(nodes.length).fill(-1), plen = new Float64Array(nodes.length);
  const heap = new MinHeap();
  nodes.forEach((n, i) => { if (n.outfall) { dist[i] = 0; heap.push(0, i); } });
  while (heap.size) {
    const [d, v] = heap.pop(); if (d > dist[v]) continue;
    for (const [u, L] of nadj[v]) { // water would flow u → v
      const rise = Math.max(0, nodes[v].ground - nodes[u].ground), c = d + L * (1 + 20 * rise / L);
      if (c < dist[u]) { dist[u] = c; parent[u] = v; plen[u] = L; heap.push(c, u); }
    }
  }
  const drained = nodes.map((_, i) => dist[i] < Infinity);
  // every manhole an outfall (a street that only crosses the area, edge to edge, with no vertex inside): no pipe can be
  // laid, so there is no network (it used to come back with zero nodes, which the callers took for a network)
  if (!parent.some(q => q >= 0)) return null;

  // ---- 5. drainage areas, rational method, sizing, inverts
  const area = new Float64Array(nodes.length), CA = new Float64Array(nodes.length);
  catchments(fine, f, nodes, drained, area, CA, 150);
  const order = nodes.map((_, i) => i).filter(i => drained[i]).sort((a, b) => dist[b] - dist[a]); // upstream first
  const accCA = Float64Array.from(CA), accA = Float64Array.from(area), tc = new Float64Array(nodes.length).fill(o.inletTime);
  const kids = nodes.map(() => []); for (const i of order) if (parent[i] >= 0) kids[parent[i]].push(i);
  const pipes = [];
  const pipeOf = new Int32Array(nodes.length).fill(-1);
  const intensity = (tMin) => pf ? ddf(pf, o.designARI, tMin) / tMin * 60 : o.fallbackIntensity;
  for (const i of order) {
    for (const k of kids[i]) { accCA[i] += accCA[k]; accA[i] += accA[k]; tc[i] = Math.max(tc[i], tc[k] + plen[k] / o.pipeVel / 60); }
    const p = parent[i]; if (p < 0) continue;
    const L = plen[i], S = Math.max(o.minSlope, (nodes[i].ground - nodes[p].ground) / L);
    const Q = accCA[i] * intensity(tc[i]) / 3.6e6;
    let D = Math.pow(Q * o.n / (0.3117 * Math.sqrt(S)), 3 / 8);
    D = SIZES.find(s => s >= D) ?? SIZES[SIZES.length - 1];
    for (const k of kids[i]) if (pipeOf[k] >= 0) D = Math.max(D, pipes[pipeOf[k]].D);
    let invUp = nodes[i].ground - o.cover - D;
    for (const k of kids[i]) if (pipeOf[k] >= 0) invUp = Math.min(invUp, pipes[pipeOf[k]].invDown);
    pipeOf[i] = pipes.length;
    pipes.push({ from: i, to: p, L, S, D, Q, invUp, invDown: invUp - S * L, tc: tc[i], area: accA[i] });
  }
  // node inverts = lowest connected invert; offsets from there
  for (const n of nodes) n.invert = Infinity;
  for (const q of pipes) { nodes[q.from].invert = Math.min(nodes[q.from].invert, q.invUp); nodes[q.to].invert = Math.min(nodes[q.to].invert, q.invDown); }
  const used = new Set(); for (const q of pipes) { used.add(q.from); used.add(q.to); }
  // a shore outfall that no pipe reaches (every node of a waterfront street is its own outfall) still drains its own
  // inlet to the water: keep it, or the streets nearest the water would have no drain at all
  nodes.forEach((n, i) => { if (parent[i] < 0 && n.shore && drained[i] && !used.has(i)) { used.add(i); n.invert = n.ground - o.cover - SIZES[0]; } });
  // outfallCity A1: the same for a mapped outfall's node that no pipe reaches: it is kept, with its grates, and drains to the outfall
  if (cityOn) nodes.forEach((n, i) => { if (parent[i] < 0 && n.realOutfall && drained[i] && !used.has(i)) { used.add(i); n.invert = n.ground - o.cover - SIZES[0]; } });
  const keep = [...used].sort((a, b) => a - b), remap = new Map(keep.map((v, i) => [v, i]));
  const outNodes = keep.map((i) => {
    const n = nodes[i], isOut = parent[i] < 0, keepGr = !isOut || !!n.shore || (cityOn && n.realOutfall); // A1: a city outfall's street node keeps its grates
    return { name: (isOut ? 'O' : 'J') + i, p: n.p, ground: n.ground, invert: n.invert, depth: Math.max(0.5, n.ground - n.invert), outfall: isOut, toStream: isOut && n.stream,
      // a shore outfall (shoreWater) keeps its street-end inlet: addOutlets gives it a pipe to the water and the outfall sits there
      ...(isOut && n.shore ? { shore: n.shore } : {}), realOutfall: isOut && n.realOutfall, inletFine: keepGr ? n.inletFine : [], grateOpen: keepGr ? n.grateOpen : [], grateCrest: keepGr ? n.grateCrest : [],
      grateHyd: keepGr ? n.grateHyd : [], gutter: n.gutter, fineCell: n.fineCell, area: area[i], CA: CA[i],
      ...(joinLog && isOut && n.realOutfall ? { city: { idx: n.realIdx, dist: +n.realDist.toFixed(1), rule: n.reachJoin ? 'reach' : '50 m', section: n.citySection ?? null, p: n.cityP ?? null } } : {}) };
  });
  const outPipes = pipes.map((q, k) => ({ name: 'C' + k, from: remap.get(q.from), to: remap.get(q.to), L: Math.max(1, q.L), D: q.D, Q: q.Q, S: q.S,
    inOffset: q.invUp - nodes[q.from].invert, outOffset: q.invDown - nodes[q.to].invert, area: q.area }));

  addOutlets(outNodes, outPipes, o, dx);
  const inlets = exchangePoints(outNodes, W, sim, real);
  // every join of a mapped outfall, with its distance, section and outlet invert / crown (EXP-2026-706; only when an option is on)
  const outfallJoins = joinLog ? realList.map((q, i) => {
    const k = outNodes.findIndex(n => n.city?.idx === i), n = outNodes[k], x = n ? outPipes.find(p => p.citySection && (p.from === k || outNodes[p.from]?.city?.idx === i)) : null;
    return { id: q.id ?? null, type: q.system ?? null, size: q.size ?? null, joined: !!n, node: n?.name ?? null, outfallNodes: outNodes.filter(m => m.outfall && m.city?.idx === i).length, dist: n?.city.dist ?? null, rule: n?.city.rule ?? null,
      section: n?.city.section ?? null, outletInvert: x ? +outNodes[x.to].invert.toFixed(3) : null, outletCrown: x ? +(outNodes[x.to].invert + x.D).toFixed(3) : null };
  }) : null;

  let streetLen = 0, drainedLen = 0;
  for (const [a, b, L] of pipesRaw) { streetLen += L; if (drained[a] && drained[b]) drainedLen += L; }
  return {
    nodes: outNodes, pipes: outPipes, inlets, opts: o, designIntensity10: intensity(o.inletTime),
    stats: { junctions: outNodes.filter(n => !n.outfall).length, outfalls: outNodes.filter(n => n.outfall).length, pipes: outPipes.length,
      inlets: inlets.filter(g => g.grates > 0).length, grates: inlets.reduce((s, g) => s + g.grates, 0), lids: inlets.filter(g => !g.grates).length, realInlets: real, unconnectedGrates: unconnected,
      realOutfalls: outNodes.filter(n => n.realOutfall).length, offsiteOutlets: outNodes.filter(n => n.offsite).length, ...(outfallJoins ? { outfallJoins, skippedOutfalls: (o.realOutfalls || []).length - realList.length } : {}),
      pipeLength: outPipes.filter(q => !q.offsite).reduce((s, q) => s + q.L, 0), streetLength: streetLen, drainedFraction: streetLen ? drainedLen / streetLen : 0,
      minD: Math.min(...outPipes.map(q => q.D)), maxD: Math.max(...outPipes.map(q => q.D)), served: outNodes.reduce((s, n) => s + n.area, 0) },
  };
}

/**
 * Outlets (shared by the synthetic and the linked-pipe builders).
 * Outlets. Where pipes leave the area the sewer continues off-site: model that as a 100 m continuation pipe (largest
 * incoming size, mean incoming slope) to a normal-depth outlet, so downstream capacity and backwater are felt, instead of
 * a free outfall that swallows any flow. Stream / real outfalls keep their own outlet (and the observed stage, if any);
 * SWMM allows one link per outfall, so several pipes meeting there get a junction and a short outlet pipe.
 * draw the continuation heading outward along the incoming pipes
 */
export function addOutlets(outNodes, outPipes, o, dx) {
  const nIn = new Map(); outPipes.forEach(q => nIn.set(q.to, (nIn.get(q.to) || 0) + 1));
  const cityA1 = (n) => !!o.outfallCity && n.realOutfall && !!n.city; // outfallCity A1: every joined city outfall node gets an outlet to the mapped point
  outNodes.forEach((n, k) => { if (n.outfall && (n.shore || cityA1(n)) && !nIn.has(k)) nIn.set(k, 0); }); // a lone shore / city outfall (no pipe comes in)
  for (const [k, cnt] of [...nIn]) {
    const node = outNodes[k]; if (!node.outfall) continue;
    const boundary = !node.toStream && !node.realOutfall;
    const shore = node.shore ?? null; // shoreWater: the outfall sits on the open-water cell, so it discharges into (and backs up from) the sea
    // outfallCity (EXP-2026-706): a joined city outfall with a readable size always gets an outlet conduit of that section,
    // run to the shore cell or else to the mapped point (rule R0: the network's own invert carried on at the minimum slope)
    const city = !boundary && cityA1(node), sec = !boundary && node.city?.section ? node.city.section : null, cp = (sec || city) && !shore ? node.city.p : null;
    if (!boundary && cnt < 2 && !shore && !sec && !city) continue;
    const ins = outPipes.filter(q => q.to === k), Q = ins.reduce((s, q) => s + q.Q, 0);
    const L = boundary ? o.continuation : shore ? Math.max(10, Math.hypot(shore[0] - node.p[0], shore[1] - node.p[1]) * dx) : cp ? Math.max(10, Math.hypot(cp[0] - node.p[0], cp[1] - node.p[1]) * dx) : 10;
    const S = boundary && ins.length ? Math.max(o.minSlope, ins.reduce((s, q) => s + q.S, 0) / ins.length) : o.minSlope;
    let D = Math.pow(Q * o.n / (0.3117 * Math.sqrt(S)), 3 / 8);
    D = Math.max(ins.length ? Math.max(...ins.map(q => q.D)) : SIZES[0], boundary ? 0 : SIZES.find(s => s >= D) ?? SIZES[SIZES.length - 1]);
    let ux = 0, uy = 0; for (const q of ins) { const a = outNodes[q.from].p; ux += node.p[0] - a[0]; uy += node.p[1] - a[1]; }
    const ul = Math.hypot(ux, uy) || 1, reach = boundary ? L / dx : 0;
    const out = { ...node, name: node.name + 'X', p: shore ?? cp ?? [node.p[0] + ux / ul * reach, node.p[1] + uy / ul * reach], invert: node.invert - S * L,
      depth: Math.max(0.5, node.ground - node.invert + S * L), outfallType: boundary ? 'NORMAL' : 'FREE', offsite: boundary,
      // shoreWater: an off-site outlet of a shoreline network ends in the same water, behind a flap gate (tideGate): the
      // coupler gives it the tide as tailwater, so it cannot drain below the tide and nothing comes in through it
      ...(boundary && o.shoreWater && o.shoreGate !== false ? { gated: true, tideGate: true } : {}),
      ...(shore || city ? { inletFine: [], grateOpen: [], grateCrest: [], grateHyd: [] } : {}) };
    delete out.shore; if (shore) out.shoreOutfall = true;
    Object.assign(node, { name: 'J' + node.name.slice(1), outfall: false, toStream: false, realOutfall: false, ...(shore || city ? {} : { inletFine: [] }) });
    delete node.shore;
    outNodes.push(out);
    outPipes.push({ name: 'C' + outPipes.length, from: k, to: outNodes.length - 1, L, D: sec ? sec.rise : D, Q, S, inOffset: 0, outOffset: 0, offsite: boundary,
      area: ins.reduce((s, q) => s + q.area, 0),
      ...(sec ? { citySection: true, shape: sec.shape, W: sec.shape === 'CIRCULAR' ? 0 : sec.span, barrels: sec.barrels } : {}) });
  }
}

/**
 * GPU exchange points: one per grate, each on its own solver cell (grates sharing a coarse cell merge into one).
 * A manhole without a grate still gets a lid point (0 grates): it takes nothing in, but returns overflow to the street.
 * A grate with its own hydraulics (n.grateHyd: its kind of inlet) puts them in `parts` [[grates, hyd]], one per grate on
 * the cell; inletOptions() combines them with the area's setting. Without any, the point has no `parts` and uses that.
 */
export function exchangePoints(outNodes, W, sim, real) {
  const inlets = [], usedCell = new Map();
  outNodes.forEach((n, i) => {
    if (n.outfall) return;
    n.inletCount = 0;
    // each grate counts by its open share (debris); a fully blocked grate exchanges nothing, like a lid
    const pts = n.inletFine.length ? n.inletFine.map((fk, q) => [fk, n.grateOpen?.[q] ?? 1, n.grateCrest?.[q] ?? null, n.grateHyd?.[q] ?? null]) : [[n.gutter, 0, null, null]];
    const own = pts.some(p => p[3]); // any grate of this manhole with its own hydraulics: every point keeps its parts
    for (const [fk, g, crest, hyd] of pts) {
      let sc = (((fk / W) | 0) / sim.F | 0) * sim.nx + ((fk % W) / sim.F | 0);
      if (!sim.mask[sc]) sc = openNeighbour(sim, sc); // a grate on a wall cell (coarse grid, footprint overlap) moves to the lowest open neighbour
      if (sc < 0) continue;
      const m = usedCell.get(sc);
      // grates merged on one cell: water goes in at the lowest opening
      if (m !== undefined && inlets[m].node === i) { inlets[m].grates += g; inlets[m].parts?.push([g, hyd]); if (crest != null) inlets[m].crest = Math.min(inlets[m].crest ?? crest, crest); continue; }
      if (m !== undefined) continue; // another manhole already exchanges here
      usedCell.set(sc, inlets.length); inlets.push({ node: i, cell: sc, fineCell: fk, grates: g, real: real && g > 0, ...(crest != null ? { crest } : {}), ...(own ? { parts: [[g, hyd]] } : {}) }); n.inletCount++;
    }
  });
  return inlets;
}

/**
 * Outfalls that discharge inside the model: one the outfall layer placed (an endwall or flared end into a creek) or a
 * synthetic one into a mapped stream. Their water goes back on the ground there (src/coupler.js), not out of the model.
 * In a separate storm sewer an interior pipe end the data does not call an outfall returns too (`openEnd`,
 * src/network-real.js). Outfalls on the edge or off the area, such an end in a combined sewer (a gap on the way to the
 * interceptor as often as a discharge), and a CSO interceptor (to the plant) still take their water away.
 * `taken`: solver cells already exchanging (inlets); a return moves to a free open neighbour, else is left out.
 * → [{ cell, at }] one per cell, `at` the outfall's position key (`${x},${y}` in fine cells) so the coupler finds the
 * node after CSO regulators replace it (the overflow outfall keeps its position).
 */
export function outfallCells(nodes, W, sim, taken = new Set()) {
  const out = [], byCell = new Map();
  for (const n of nodes) {
    if (!returnsHere(n)) continue;
    const fk = Math.floor(n.p[1]) * W + Math.floor(n.p[0]);
    let sc = (((fk / W) | 0) / sim.F | 0) * sim.nx + ((fk % W) / sim.F | 0);
    if (!sim.mask[sc] || taken.has(sc)) sc = freeNeighbour(sim, sc, taken);
    if (sc < 0) continue;
    const at = posKey(n);
    if (byCell.has(sc)) { byCell.get(sc).at.push(at); continue; }
    const r = { cell: sc, at: [at] }; byCell.set(sc, r); out.push(r);
  }
  return out;
}
/** An outfall whose water stays in the model (see outfallCells). */
export const returnsHere = (n) => n.outfall && !n.interceptor && !n.offsite && !n.edge && !!(n.placed || n.toStream || n.openEnd);
export const posKey = (n) => `${Math.floor(n.p[0])},${Math.floor(n.p[1])}`;
function freeNeighbour(sim, k, taken) {
  const i0 = k % sim.nx, j0 = (k / sim.nx) | 0; let best = -1;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const i = i0 + di, j = j0 + dj, kk = j * sim.nx + i;
    if (i < 0 || j < 0 || i >= sim.nx || j >= sim.ny || !sim.mask[kk] || taken.has(kk)) continue;
    if (best < 0 || (sim.z && sim.z[kk] < sim.z[best])) best = kk;
  }
  return best;
}

/** Lowest open solver cell among the 8 neighbours of `k` (any open one when the grid has no elevations), else −1. */
function openNeighbour(sim, k) {
  const i0 = k % sim.nx, j0 = (k / sim.nx) | 0; let best = -1;
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const i = i0 + di, j = j0 + dj, kk = j * sim.nx + i;
    if ((di || dj) && i >= 0 && j >= 0 && i < sim.nx && j < sim.ny && sim.mask[kk] && (best < 0 || (sim.z && sim.z[kk] < sim.z[best]))) best = kk;
  }
  return best;
}

/** Assign 4 m blocks to the nearest drained node (multi-source BFS, max `rmax` m); fills area (m²) and C·A per node. */
function catchments(fine, f, nodes, drained, area, CA, rmax) {
  const B = Math.max(1, Math.round(4 / fine.dx)), bw = Math.ceil(fine.nx / B), bh = Math.ceil(fine.ny / B), N = bw * bh;
  const owner = new Int32Array(N).fill(-1), d = new Float32Array(N).fill(Infinity), q = [];
  nodes.forEach((n, i) => { if (!drained[i]) return; const b = ((n.fineCell / fine.nx | 0) / B | 0) * bw + ((n.fineCell % fine.nx) / B | 0); if (owner[b] < 0) { owner[b] = i; d[b] = 0; q.push(b); } });
  for (let h = 0; h < q.length; h++) {
    const b = q[h], bi = b % bw, bj = (b / bw) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const i = bi + di, j = bj + dj; if (i < 0 || j < 0 || i >= bw || j >= bh) continue;
      const c = j * bw + i; if (owner[c] >= 0) continue;
      const nd = d[b] + B * fine.dx; if (nd > rmax) continue;
      owner[c] = owner[b]; d[c] = nd; q.push(c);
    }
  }
  const A = fine.dx * fine.dx;
  for (let j = 0; j < fine.ny; j++) for (let i = 0; i < fine.nx; i++) {
    const n = owner[((j / B) | 0) * bw + ((i / B) | 0)]; if (n < 0) continue;
    const k = j * fine.nx + i, imp = f.bld[k] || f.road[k] ? 1 : (IMPERVIOUS[f.cls?.[k]] ?? 0.1);
    area[n] += A; CA[n] += A * (0.95 * imp + 0.2 * (1 - imp));
  }
}

function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-12, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

class MinHeap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) { const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val); while (i) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; } k[i] = key; v[i] = val; }
  pop() {
    const k = this.k, v = this.v, top = [k[0], v[0]], lk = k.pop(), lv = v.pop();
    if (k.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= k.length) break; if (c + 1 < k.length && k[c + 1] < k[c]) c++; if (k[c] >= lk) break; k[i] = k[c]; v[i] = v[c]; i = c; } k[i] = lk; v[i] = lv; }
    return top;
  }
}

// ------------------------------------------------------------------ SWMM input file

/** SWMM's dynamic-wave settings as the app writes them (Drainage → Pipe solver settings sets them per run).
 *  routingStep s, the longest step; variableStep the Courant safety factor (0 = fixed step); lengthen: short conduits are
 *  lengthened to the routing step; minSurfArea m² at every node; headTol m; minSlope %. */
export const ROUTING_DEFAULTS = Object.freeze({ routingStep: 1, variableStep: 0.75, lengthen: true, minSurfArea: 1.2, headTol: 0.0015,
  maxTrials: 8, minSlope: 0, surcharge: 'SLOT', inertialDamping: 'PARTIAL', normalFlowLimited: 'BOTH' });
const ROUTING_CHOICES = { surcharge: ['SLOT', 'EXTRAN'], inertialDamping: ['PARTIAL', 'FULL', 'NONE'], normalFlowLimited: ['BOTH', 'SLOPE', 'FROUDE'] };

/** SWMM 5 .inp for the network, metric (CMS), dynamic wave. Coordinates in the grid's UTM CRS. */
export function toINP(net, fine, { durationS = 7200, routingStep = 1, surcharge = 'SLOT', title = 'FloodSim synthetic network', pressurise = false, routing = {}, hotStage = null, outfallStub = 0, outfallStubNode = 'junction', gateOrifice = false, gateStub: gateStubOpt } = {}) {
  const r = { ...ROUTING_DEFAULTS, routingStep, surcharge, ...routing };
  // outfallStub (m, compound EXP-2026-501/502): every conduit that ends at an outfall which can see a stage (toStream or a
  // tideGate outlet) is written as its length minus the stub, a junction, and a stub of that length to the outfall. SWMM
  // books a conduit's volume from its two end depths; the stage imposed at the outfall end fills that pipe's outfall half
  // with no flow booked (sandbox: 3, 7, 13 m³ unbooked on 20, 39.5, 80 m pipes). A short stub leaves only its own half.
  // 0 (the default) writes the network exactly as before. The stubs live in the .inp only (net is not changed).
  // outfallStubNode (Core EXP-2026-701): 'storage' writes the stub's node as a storage unit with a constant plan area of
  // minSurfArea. SWMM books a junction's stored water as zero (node.c node_getVolume: a junction's full volume is 0) while
  // dynwave still raises its depth over minSurfArea, so water held at an always-wet stub junction left the books
  // (K5 +13 % with a 2 m stub; 1.7 % at 0.12 m², 68 % at 12 m²). 'junction' (default) writes it as before.
  if (!['junction', 'storage'].includes(outfallStubNode)) throw new Error(`toINP: outfallStubNode must be junction or storage, not ${outfallStubNode}`);
  if (!(Number.isFinite(outfallStub) && outfallStub >= 0)) throw new Error(`toINP: outfallStub must be a number ≥ 0, not ${outfallStub}`);
  // gateOrifice (Core EXP-2026-708 A1): SWMM 5.2.4 sets a conduit's outfall-end depth from the imposed stage even while
  // the outfall's flap gate is shut, so the tide fills the outlet half of the last pipe behind a shut gate and the
  // manholes upstream back up early (single pipe: 0.94 m vs 0.45 m for a dead end). With gateOrifice every gated outfall
  // is written as a junction <name>_g at its invert, the links into it ending there, a flap-gated SIDE orifice <name>_G
  // (Cd 0.65, sized so Cd x area = the incoming pipes' full area: one velocity head when open) and the outfall itself,
  // under its own name, ungated. The stage then acts only on the orifice. false (the default) writes the network as before.
  const gates = new Map(); // outfall index -> { jn, on, inv, depth, rise, span, p }
  if (gateOrifice) net.nodes.forEach((o, i) => {
    if (!o.outfall || !o.gated) return;
    const ins = net.pipes.filter(q => q.to === i); if (!ins.length) return;
    let area = 0, rise = 0, rim = o.invert + 0.1;
    for (const q of ins) {
      const H = q.xs ? Number(q.xs.g[0]) || 0 : q.D ?? 0, W = q.xs ? Number(q.xs.g[1]) || H : q.W || H;
      const shape = q.xs?.shape ?? q.shape ?? 'CIRCULAR', a = q.kind === 'outlet' ? 1 : shape === 'CIRCULAR' ? Math.PI / 4 * H * H : /^RECT/.test(shape) ? H * W : Math.PI / 4 * H * W; // other shapes: the ellipse in H x W
      area += (q.barrels ?? q.xs?.barrels ?? 1) * a; rise = Math.max(rise, q.kind === 'outlet' ? 1 : H);
      const up = net.nodes[q.from]; rim = Math.max(rim, up.invert + (up.depth ?? 0), o.invert + (q.outOffset ?? 0) + H + 0.1);
    }
    if (!(rise > 0 && area > 0)) return;
    gates.set(i, { jn: `${o.name}_g`, on: `${o.name}_G`, inv: o.invert, depth: rim - o.invert, rise, span: area / 0.65 / rise, p: o.p });
  });
  // gateStub (Core EXP-2026-708 A14/A15/A19): every gated outfall is written as a link-level gate made of
  // vendored SWMM parts: a junction <name>_j at its invert where the links into it end (a dead end while shut, with its
  // own storage balance), a 2 m stub conduit <name>_g of the first incoming pipe's section with [LOSSES] FlapGate YES,
  // and the outfall itself, under its own name, ungated. SWMM solves the gate flow with the stub's momentum (no flow on
  // reversal), so it reopens with the pipe head (A14: within 0.017 m of an unpatched control, A10 patch 0.37-0.45 m high).
  // Only the stub's sea-side half fills from the stage, read as an outfall edge half (nodePct, or nodeOutPct for held ends).
  // DEFAULT ON since 18 Dec 2026 (Kyle, pin B; EXP-2026-708 A19 with/without reruns): unset means on unless gateOrifice
  // is asked for. gateStub: false writes the plain SWMM Gated YES outfall as before (the pre-pin-B build).
  if (gateOrifice && gateStubOpt) throw new Error('toINP: gateOrifice and gateStub are two layouts of one gate; choose one');
  const gateStub = gateStubOpt ?? !gateOrifice;
  const gstubs = new Map(); // outfall index -> { jn, ln, inv, depth, q (pipe whose section the stub copies), p }
  if (gateStub) net.nodes.forEach((o, i) => {
    if (!o.outfall || !o.gated) return;
    const ins = net.pipes.filter(q => q.to === i && q.kind == null); if (!ins.length) return;
    let rim = o.invert + 0.1;
    for (const q of ins) { const H = q.xs ? Number(q.xs.g[0]) || 0 : q.D ?? 0, up = net.nodes[q.from]; rim = Math.max(rim, up.invert + (up.depth ?? 0), o.invert + (q.outOffset ?? 0) + H + 0.1); }
    gstubs.set(i, { jn: `${o.name}_j`, ln: `${o.name}_g`, inv: o.invert, depth: rim - o.invert, q: ins[0], p: o.p });
  });
  const toName = (q) => (gates.has(q.to) ? gates.get(q.to).jn : gstubs.has(q.to) ? gstubs.get(q.to).jn : net.nodes[q.to].name);
  const stubs = new Map(); // conduit -> { jn: junction name, inv, depth, p }
  if (outfallStub > 0) for (const q of net.pipes) {
    const o = net.nodes[q.to], a = net.nodes[q.from];
    if (q.kind != null || !o.outfall || !(o.toStream || o.tideGate) || !(q.L > 2 * outfallStub) || gates.has(q.to) || gstubs.has(q.to)) continue;
    const inv = o.invert + (q.outOffset ?? 0), rim = Math.max(a.invert + (a.depth ?? 0), inv + (q.D ?? 0) + 0.1), f = outfallStub / q.L;
    stubs.set(q, { jn: `${o.name}_s${stubs.size}`, inv, depth: rim - inv, p: [o.p[0] + (a.p[0] - o.p[0]) * f, o.p[1] + (a.p[1] - o.p[1]) * f] });
  }
  for (const [k, ok] of Object.entries(ROUTING_CHOICES)) if (!ok.includes(r[k])) throw new Error(`toINP: ${k} must be one of ${ok.join(', ')}, not ${r[k]}`);
  for (const k of ['routingStep', 'variableStep', 'minSurfArea', 'headTol', 'maxTrials', 'minSlope']) if (!(Number.isFinite(r[k]) && r[k] >= 0)) throw new Error(`toINP: ${k} must be a number ≥ 0, not ${r[k]}`);
  if (!(r.routingStep > 0 && r.minSurfArea > 0 && r.headTol > 0 && r.maxTrials >= 1)) throw new Error('toINP: the routing step, node area, head tolerance and trials must be above 0');
  // EXTRAN cannot carry sealed, surcharged manholes that exchange with the street: their heads swing by metres and SWMM's
  // continuity error reaches tens of per cent (benchmarks/FINDINGS.md F18)
  if (pressurise && r.surcharge === 'EXTRAN') throw new Error('toINP: EXTRAN cannot be used with two-way exchange (pressurise); use SLOT, or turn two-way exchange off');
  // pressurise: manholes surcharge above their rims (30 m) instead of spilling; water comes back up through the inlets on
  // the head difference (Coupler twoWay), as HEC-RAS does
  const surDepth = pressurise ? 30 : (net.opts.surDepth ?? 0);
  const pad = (s, n) => String(s).padEnd(n), f3 = (v) => v.toFixed(3);
  const hms = (s) => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const days = Math.floor(durationS / 86400), endDate = `01/${String(1 + days).padStart(2, '0')}/2000`;
  const L = [];
  L.push('[TITLE]', title, '', '[OPTIONS]',
    'FLOW_UNITS CMS', 'INFILTRATION HORTON', 'FLOW_ROUTING DYNWAVE', 'LINK_OFFSETS DEPTH', 'ALLOW_PONDING NO', 'SKIP_STEADY_STATE NO',
    'START_DATE 01/01/2000', 'START_TIME 00:00:00', 'REPORT_START_DATE 01/01/2000', 'REPORT_START_TIME 00:00:00',
    `END_DATE ${endDate}`, `END_TIME ${hms(durationS % 86400)}`, 'REPORT_STEP 00:05:00', 'WET_STEP 00:01:00', 'DRY_STEP 00:01:00',
    `ROUTING_STEP ${r.routingStep}`, `VARIABLE_STEP ${r.variableStep}`, `LENGTHENING_STEP ${r.lengthen ? r.routingStep : 0}`, // SWMM lengthens any conduit too short for the step
    `MIN_SURFAREA ${r.minSurfArea}`, `NORMAL_FLOW_LIMITED ${r.normalFlowLimited}`, `INERTIAL_DAMPING ${r.inertialDamping}`,
    `SURCHARGE_METHOD ${r.surcharge}`, `MIN_SLOPE ${r.minSlope}`, `MAX_TRIALS ${Math.round(r.maxTrials)}`, `HEAD_TOLERANCE ${r.headTol}`, 'THREADS 1', '');
  L.push('[JUNCTIONS]', ';;Name           Elevation  MaxDepth   InitDepth  SurDepth   Aponded');
  // hotStage (m): the junctions of a network that ends in an open tidal outfall (toStream, no flap gate) start filled to
  // this level, capped at the rim. Pipes that start empty under a standing tide fill in a rush and the far ends surge
  // (tidal sandbox S1: 0.39 m above the tide on a 720 m dead end). null (the default) writes 0 exactly as before
  const hot = new Uint8Array(net.nodes.length);
  if (hotStage != null && Number.isFinite(hotStage)) {
    const adj = net.nodes.map(() => []); for (const q of net.pipes) { adj[q.from].push(q.to); adj[q.to].push(q.from); }
    const todo = net.nodes.map((n, i) => (n.outfall && n.toStream && !n.gated ? i : -1)).filter(i => i >= 0); for (const i of todo) hot[i] = 1;
    while (todo.length) for (const j of adj[todo.pop()]) if (!hot[j]) { hot[j] = 1; todo.push(j); }
  }
  const init = (n, i) => (hot[i] ? f3(Math.max(0, Math.min(hotStage - n.invert, n.depth))) : '0');
  net.nodes.forEach((n, i) => { if (!n.outfall && !n.storageArea) L.push(`${pad(n.name, 16)} ${pad(f3(n.invert), 10)} ${pad(f3(n.depth), 10)} ${pad(init(n, i), 10)} ${pad(surDepth, 10)} 0`); });
  const stubInit = (t) => (hotStage != null && Number.isFinite(hotStage) ? f3(Math.max(0, Math.min(hotStage - t.inv, t.depth))) : '0');
  for (const [, t] of gates) L.push(`${pad(t.jn, 16)} ${pad(f3(t.inv), 10)} ${pad(f3(t.depth), 10)} 0          ${pad(surDepth, 10)} 0`);
  for (const [, t] of gstubs) L.push(`${pad(t.jn, 16)} ${pad(f3(t.inv), 10)} ${pad(f3(t.depth), 10)} 0          ${pad(surDepth, 10)} 0`);
  if (outfallStubNode === 'junction') for (const [, t] of stubs) L.push(`${pad(t.jn, 16)} ${pad(f3(t.inv), 10)} ${pad(f3(t.depth), 10)} ${pad(stubInit(t), 10)} ${pad(surDepth, 10)} 0`);
  const stubStore = outfallStubNode === 'storage' && stubs.size > 0;
  if (net.nodes.some(n => n.storageArea)) { // tanks: constant plan area over the manhole depth (FUNCTIONAL A = 0 + 0·d^0 + C)
    L.push('', '[STORAGE]', ';;Name           Elev.      MaxDepth   InitDepth  Shape      Curve/Params                    SurDepth  Fevap');
    for (const n of net.nodes) if (n.storageArea) L.push(`${pad(n.name, 16)} ${pad(f3(n.invert), 10)} ${pad(f3(n.depth), 10)} 0          FUNCTIONAL 0          0          ${pad(f3(n.storageArea), 10)} ${pad(surDepth, 9)} 0`);
  }
  if (stubStore && !net.nodes.some(n => n.storageArea)) L.push('', '[STORAGE]', ';;Name           Elev.      MaxDepth   InitDepth  Shape      Curve/Params                    SurDepth  Fevap');
  if (stubStore) for (const [, t] of stubs) L.push(`${pad(t.jn, 16)} ${pad(f3(t.inv), 10)} ${pad(f3(t.depth), 10)} ${pad(stubInit(t), 10)} FUNCTIONAL 0          0          ${pad(f3(r.minSurfArea), 10)} ${pad(surDepth, 9)} 0`);
  L.push('', '[OUTFALLS]', ';;Name           Elevation  Type       Stage Data       Gated');
  for (const n of net.nodes) if (n.outfall) L.push(`${pad(n.name, 16)} ${pad(f3(n.invert), 10)} ${pad(n.outfallType ?? 'FREE', 10)}                  ${n.gated && !gates.has(net.nodes.indexOf(n)) && !gstubs.has(net.nodes.indexOf(n)) ? 'YES' : 'NO'}`);
  // combined sewers (src/cso.js): dry-weather flow at the manholes on the local-time pattern, the pipes starting with it
  const dwf = net.dwfOn && net.nodes.some(n => n.dwf > 0), pat = dwf ? rotated(net.dwfStartHour ?? 0) : null, q0 = dwf ? dwfAbove(net).map(v => v * pat[0]) : null;
  const conduits = net.pipes.filter(q => q.kind == null), weirs = net.pipes.filter(q => q.kind === 'weir'), outlets = net.pipes.filter(q => q.kind === 'outlet');
  L.push('', '[CONDUITS]', ';;Name           From Node        To Node          Length     Roughness  InOffset   OutOffset  InitFlow   MaxFlow');
  for (const q of conduits) {
    const t = stubs.get(q), qi = q0 ? (+q0[q.from].toPrecision(4)) : 0;
    if (!t) { L.push(`${pad(q.name, 16)} ${pad(net.nodes[q.from].name, 16)} ${pad(toName(q), 16)} ${pad(f3(q.L), 10)} ${pad(q.n ?? net.opts.n, 10)} ${pad(f3(q.inOffset), 10)} ${pad(f3(q.outOffset), 10)} ${pad(qi, 10)} 0`); continue; }
    L.push(`${pad(q.name, 16)} ${pad(net.nodes[q.from].name, 16)} ${pad(t.jn, 16)} ${pad(f3(q.L - outfallStub), 10)} ${pad(q.n ?? net.opts.n, 10)} ${pad(f3(q.inOffset), 10)} ${pad(f3(0), 10)} ${pad(qi, 10)} 0`);
    L.push(`${pad(q.name + '_s', 16)} ${pad(t.jn, 16)} ${pad(net.nodes[q.to].name, 16)} ${pad(f3(outfallStub), 10)} ${pad(q.n ?? net.opts.n, 10)} ${pad(f3(0), 10)} ${pad(f3(q.outOffset ?? 0), 10)} ${pad(qi, 10)} 0`);
  }
  for (const [i, t] of gstubs) L.push(`${pad(t.ln, 16)} ${pad(t.jn, 16)} ${pad(net.nodes[i].name, 16)} ${pad(f3(2), 10)} ${pad(t.q.n ?? net.opts.n, 10)} ${pad(f3(0), 10)} ${pad(f3(0), 10)} 0          0`);
  if (weirs.length) { // regulators: the overflow weir and the interceptor outlet's rating (flow up to its capacity)
    L.push('', '[WEIRS]', ';;Name           From Node        To Node          Type         CrestHt    Qcoeff     Gated    EndCon   EndCoeff   Surcharge');
    for (const q of weirs) L.push(`${pad(q.name, 16)} ${pad(net.nodes[q.from].name, 16)} ${pad(toName(q), 16)} TRANSVERSE   ${pad(f3(q.crest), 10)} 1.84       NO       0        0          YES`);
  }
  if (outlets.length) {
    L.push('', '[OUTLETS]', ';;Name           From Node        To Node          Offset     Type            QTable/Qcoeff    Qexpon     Gated');
    for (const q of outlets) L.push(`${pad(q.name, 16)} ${pad(net.nodes[q.from].name, 16)} ${pad(toName(q), 16)} 0          TABULAR/DEPTH   ${pad('CRV_' + q.name, 16)}            NO`);
  }
  if (gates.size) {
    L.push('', '[ORIFICES]', ';;Name           From Node        To Node          Type         Offset     Qcoeff     Gated    CloseTime');
    for (const [i, t] of gates) L.push(`${pad(t.on, 16)} ${pad(t.jn, 16)} ${pad(net.nodes[i].name, 16)} SIDE         0          0.65       YES      0`);
  }
  L.push('', '[XSECTIONS]', ';;Link           Shape        Geom1            Geom2      Geom3      Geom4      Barrels');
  for (const [, t] of gates) L.push(`${pad(t.on, 16)} RECT_CLOSED  ${pad(+t.rise.toFixed(3), 16)} ${pad(+t.span.toFixed(3), 10)} 0          0`);
  // a conduit with a native section (realNetwork `nativeSections`, src/swmm-xsect.js) writes its own shape, geometry and
  // HDS-5 culvert code; every other conduit writes the legacy circle or box exactly as before
  const g = (v) => (typeof v === 'number' ? +v.toFixed(4) : v);
  const xsLine = (q, name) => (q.xs
    ? `${pad(name, 16)} ${pad(q.xs.shape, 12)} ${pad(g(q.xs.g[0]), 16)} ${pad(g(q.xs.g[1]), 10)} ${pad(g(q.xs.g[2]), 10)} ${pad(g(q.xs.g[3]), 10)} ${q.xs.barrels ?? 1}${q.xs.culvert ? `          ${q.xs.culvert}` : ''}`
    : `${pad(name, 16)} ${pad(q.shape ?? 'CIRCULAR', 12)} ${pad(+q.D.toFixed(3), 16)} ${pad(+(q.W ?? 0).toFixed(3), 10)} 0          0          ${q.barrels ?? 1}`);
  for (const q of conduits) { L.push(xsLine(q, q.name)); if (stubs.has(q)) L.push(xsLine(q, q.name + '_s')); }
  for (const [, t] of gstubs) L.push(xsLine(t.q, t.ln));
  for (const q of weirs) L.push(`${pad(q.name, 16)} RECT_OPEN    ${pad(+q.D.toFixed(3), 16)} ${pad(+q.W.toFixed(3), 10)} 0          0`);
  const lossy = conduits.filter(q => q.xs?.loss), shaped = conduits.filter(q => q.xs?.curve);
  if (lossy.length || gstubs.size) {
    L.push('', '[LOSSES]', ';;Link           Kentry     Kexit      Kavg       FlapGate');
    for (const q of lossy) L.push(`${pad(q.name, 16)} ${pad(q.xs.loss.entry, 10)} ${pad(q.xs.loss.exit, 10)} ${pad(q.xs.loss.avg, 10)} NO`);
    for (const [, t] of gstubs) L.push(`${pad(t.ln, 16)} 0          0          0          YES`);
  }
  if (outlets.length || shaped.length) {
    L.push('', '[CURVES]', ';;Name           Type       X-Value    Y-Value');
    for (const q of outlets) q.curve.forEach(([x, y], m) => L.push(`${pad('CRV_' + q.name, 16)} ${m ? '          ' : 'Rating    '} ${pad(f3(x), 10)} ${(+y.toPrecision(5))}`));
    for (const q of shaped) q.xs.curve.pts.forEach(([x, y], m) => L.push(`${pad(q.xs.curve.name, 16)} ${m ? '          ' : 'Shape     '} ${pad(+x.toFixed(5), 10)} ${+y.toFixed(5)}`));
  }
  if (dwf) {
    L.push('', '[DWF]', ';;Node           Constituent      Baseline   Patterns');
    for (const n of net.nodes) if (!n.outfall && n.dwf > 0) L.push(`${pad(n.name, 16)} FLOW             ${pad(+n.dwf.toPrecision(5), 10)} DWF_HOURLY`);
    L.push('', '[PATTERNS]', ';;Name           Type       Multipliers');
    for (let h = 0; h < 24; h += 6) L.push(`${pad('DWF_HOURLY', 16)} ${h ? '          ' : 'HOURLY    '} ${pat.slice(h, h + 6).map(v => v.toFixed(4)).join(' ')}`);
  }
  L.push('', '[REPORT]', 'INPUT NO', 'CONTROLS NO', 'SUBCATCHMENTS NONE', 'NODES NONE', 'LINKS NONE', '');
  L.push('[COORDINATES]', ';;Node           X-Coord            Y-Coord');
  for (const n of [...net.nodes, ...[...stubs.values(), ...gates.values(), ...gstubs.values()].map(t => ({ name: t.jn, p: t.p }))]) L.push(`${pad(n.name, 16)} ${(fine.x0 + n.p[0] * fine.dx).toFixed(2)} ${(fine.y1 - n.p[1] * fine.dx).toFixed(2)}`);
  L.push('');
  return L.join('\n');
}

/**
 * Underground storage tanks: `volume` m³ split evenly over the manholes that discharge to an outfall, each becoming a
 * SWMM storage unit with a constant plan area over its depth. Off-line storage of this kind fills when the last pipe
 * runs full, so it cuts surcharge and street flooding upstream. Returns the tanks [{ node, volume }].
 */
export function addTanks(net, volume) {
  for (const n of net.nodes) delete n.storageArea;
  if (!(volume > 0)) return [];
  const ends = [...new Set(net.pipes.filter(p => net.nodes[p.to].outfall && !net.nodes[p.from].outfall).map(p => p.from))];
  return ends.map((i) => { const n = net.nodes[i], v = volume / ends.length; n.storageArea = v / Math.max(0.5, n.depth); return { node: n.name, volume: v }; });
}

// ------------------------------------------------------------------ inlet hydraulics

/**
 * Surface → network flow at one inlet (m³/s). Weir flow for shallow ponding over a free inlet, orifice flow when deep,
 * and a submerged orifice on the head difference when the network backs up above the inlet; zero once the network head
 * reaches the street water level. Water never comes back up through this formula: a surcharged network returns water
 * only as SWMM node overflow, which the coupler integrates per routing step and puts back on the street (both models
 * then book identical volumes; a reverse orifice withdrew water SWMM's near-zero manhole storage did not hold).
 * @param h  surface depth at the inlet cell (m)   @param zs surface (bed) elevation (m)   @param Hn node hydraulic head (m)
 * @param crest the opening's height above the cell's bed (m): a gully or kerb inlet set above the ground around it
 *   takes water only above its crest, on the head over the crest
 */
/**
 * The hydraulics of one exchange point: the area's setting `base` ({inletArea, inletPerim, Cw, Co, clog}), or, where its
 * grates have their own (`parts` from exchangePoints), one equivalent grate: open area and weir length averaged over the
 * grates (each counted by its open share), Cw weighted by weir length and Co by area, so inletFlow with `grates` of them
 * gives the summed weir (Cw·P) and orifice (Co·A) terms. A grate without its own uses `base`.
 */
export function inletOptions(parts, base) {
  if (!parts?.some(p => p[1])) return base;
  let n = 0, A = 0, P = 0, CwP = 0, CoA = 0;
  for (const [g, hyd] of parts) {
    const o = hyd ? { ...base, ...hyd } : base;
    n += g; A += o.inletArea * g; P += o.inletPerim * g; CwP += o.Cw * o.inletPerim * g; CoA += o.Co * o.inletArea * g;
  }
  // a point whose openings all keep the depth law (curb openings, slab inlets) does not take HEC-22's grate capture
  const capture = parts.every(p => p[1] && p[1].capture === null) ? null : base.capture;
  return n > 0 ? { ...base, inletArea: A / n, inletPerim: P / n, Cw: P > 0 ? CwP / P : base.Cw, Co: A > 0 ? CoA / A : base.Co, capture } : base;
}

export function inletFlow(h, zs, Hn, nInlets, o = DESIGN_DEFAULTS, crest = 0) {
  if (!nInlets) return 0; // manhole lid: no opening (overflow is handled by the coupler)
  h -= crest; zs += crest; if (h <= 0) return 0; // the head over the opening
  const open = 1 - Math.min(0.95, o.clog ?? 0); // debris on the grates (calibration) closes this share of the opening
  const A = o.inletArea * nInlets * open, P = o.inletPerim * nInlets * open, eta = zs + Math.max(0, h);
  if (Hn < zs) { // node below the street: free inflow
    if (h <= 0) return 0;
    const weir = o.Cw * P * Math.pow(h, 1.5) * Math.sqrt(2 * G), orifice = o.Co * A * Math.sqrt(2 * G * h);
    return Math.min(weir, orifice);
  }
  const dH = eta - Hn; // submerged inlet: inflow on the head difference, none once the network is at street level
  return dH > 0 ? o.Co * A * Math.sqrt(2 * G * dH) : 0;
}

/**
 * F21: what a grate on a grade takes of the water arriving moving (FHWA HEC-22, 3rd ed., sec. 4.4.4.1, Eq. 4-16 to
 * 4-20), for `capture: 'hec22'` (default off: inletFlow alone). inletFlow sees only the depth in the grate's cell, so
 * on a grade most of the gutter flow runs over the grate. Here the frontal flow arriving along the street is split
 * across the frontal cell as a gutter section (depth falling by Sx per metre from the kerb, Manning strip discharge
 * ∝ d^(5/3), the integral behind Eq. 4-16): the share within the grate's width W is taken at Rf (1 below the
 * splash-over speed, else 1 − 0.295 (V − Vo), Eq. 4-18 SI); the rest of it and the flow arriving from the side are
 * taken at the side ratio Rs = 1 / (1 + 0.0828 V^1.8 / (Sx L^2.3)) (Eq. 4-19 SI). The coupler takes the larger of this
 * and inletFlow, so ponded water (no approach speed) keeps the weir and orifice law.
 * @param a   [frontal m³/s, side m³/s, frontal cell depth m, axis] (solver readInlets `app`)
 * @param Sx  the cell's cross slope to that axis (m/m)   @param dx cell size (m)   @param nInlets grates at the point
 * @param o   { grateW, grateL (m), splashV (m/s, null = never) } → m³/s
 */
export function grateCapture(a, Sx, dx, nInlets, o) {
  const [Qf, Qs, hf] = a; if (!nInlets || !(Qf + Qs > 0) || !(hf > 0)) return 0;
  const open = 1 - Math.min(0.95, o.clog ?? 0), W = Math.min(dx, (o.grateW ?? 0.6) * nInlets * open), L = o.grateL ?? 0.9;
  const V = Qf / (dx * hf), Eo = cellFrontalShare(hf, Sx, W, dx);
  const Rf = o.splashV != null && V > o.splashV ? Math.max(0, 1 - 0.295 * (V - o.splashV)) : 1;
  const Rs = 1 / (1 + 0.0828 * Math.pow(V, 1.8) / (Math.max(Sx, 1e-3) * Math.pow(L, 2.3)));
  return Rf * Eo * Qf + Rs * ((1 - Eo) * Qf + Qs);
}

/** Share of a cell's flow within W of its kerb side: mean depth hm over the cell, bed falling Sx per metre toward the kerb. */
export function cellFrontalShare(hm, Sx, W, dx) {
  if (W >= dx) return 1;
  if (!(Sx > 1e-4)) return W / dx;
  // depth at the kerb dk, wetted width T within the cell (a triangle narrower than the cell, or a trapezoid)
  let dk, T; if (hm >= Sx * dx / 2) { dk = hm + Sx * dx / 2; T = dx; } else { T = Math.sqrt(2 * hm * dx / Sx); dk = Sx * T; }
  if (W >= T) return 1;
  const F = (y) => (Math.pow(dk, 8 / 3) - Math.pow(Math.max(0, dk - Sx * y), 8 / 3)); // ∝ ∫0^y d^(5/3)
  return F(W) / F(T);
}

// ------------------------------------------------------------------ tier 3

/** Lumped drainage: a capacity in mm/hr over the whole domain, removed from street cells (where water collects). */
export function lumpedInfil(c, fineRoadFrac, mmhr) {
  let roadArea = 0; for (let k = 0; k < c.nx * c.ny; k++) if (c.mask[k]) roadArea += fineRoadFrac[k];
  let total = 0; for (let k = 0; k < c.nx * c.ny; k++) if (c.mask[k]) total += 1;
  const extra = new Float64Array(c.nx * c.ny);
  if (roadArea <= 0) return extra;
  const rate = mmhr / 1000 / 3600 * total / roadArea; // m/s on a fully-street cell
  for (let k = 0; k < extra.length; k++) extra[k] = c.mask[k] ? rate * fineRoadFrac[k] : 0;
  return extra;
}
