// RT-2 Revision 4: the corridor ring as a simple polygon.
//
// RT-1's builder (and RT-2's copy) joined the left sides, then the right sides reversed, into one ring. Where the
// half-widths run out to the 1500 m cap on a winding river, neighbouring sides swing past each other and the ring
// crosses itself (37 of RT-2's 38 projects; 96 times at 10140700). The app fills a self-crossing ring with holes, and
// cells outside the polygon are sinks, so the river drained out within a few hundred metres of the inflow (rt2/diag/).
//
// Here the corridor is the union of the strips between neighbouring sections, filled on a raster (each strip split
// into triangles fanned from its channel points, so a strip that twists on a bend still covers its ground), holes
// filled, and its outer boundary traced once: a ring that cannot cross itself. No import from src/.
//
//   corridorRing(sections, { cell, cap }) → [[x, y], ...] (UTM, closed implicitly, counter-clockwise)
//   selfCrossings(ring) → number of proper crossings between non-adjacent edges

/** sections: [{ c: {x, y}, L: [x, y] (left side), R: [x, y] (right side) }] in order along the river. */
export function corridorRing(sections, { cell = 6, simplify = 3, more = [], fill = null, grow = 0 } = {}) {
  // FloodSim/EXP-2026-144: `fill` = a raster { x0, y1, dx, nx, ny, m } (row 0 north; m[k] = 1 where the river reaches) joined
  // into the union, then the union grown `grow` m; null (the default) leaves this unchanged
  // FloodSim/EXP-2026-141: `more` = further section lists (a joining river) filled into the same union; [] leaves this unchanged
  const pts = [sections, ...more].flat().flatMap(s => [[s.c.x, s.c.y], s.L, s.R]);
  if (fill) { let i0 = Infinity, i1 = -1, j0 = Infinity, j1 = -1; for (let k = 0; k < fill.m.length; k++) if (fill.m[k]) { const i = k % fill.nx, j = (k / fill.nx) | 0; if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; }
    if (i1 >= 0) pts.push([fill.x0 + i0 * fill.dx - grow, fill.y1 - (j1 + 1) * fill.dx - grow], [fill.x0 + (i1 + 1) * fill.dx + grow, fill.y1 - j0 * fill.dx + grow]); }
  const x0 = Math.min(...pts.map(p => p[0])) - 3 * cell, y0 = Math.min(...pts.map(p => p[1])) - 3 * cell;
  const nx = Math.ceil((Math.max(...pts.map(p => p[0])) - x0) / cell) + 4, ny = Math.ceil((Math.max(...pts.map(p => p[1])) - y0) / cell) + 4;
  const m = new Uint8Array(nx * ny);
  const tri = (a, b, c) => { // fill cells whose centre lies in triangle abc (either winding)
    const xs = [a[0], b[0], c[0]], ys = [a[1], b[1], c[1]];
    const i0 = Math.max(0, Math.floor((Math.min(...xs) - x0) / cell)), i1 = Math.min(nx - 1, Math.ceil((Math.max(...xs) - x0) / cell));
    const j0 = Math.max(0, Math.floor((Math.min(...ys) - y0) / cell)), j1 = Math.min(ny - 1, Math.ceil((Math.max(...ys) - y0) / cell));
    const e = (p, q, x, y) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = x0 + (i + 0.5) * cell, y = y0 + (j + 0.5) * cell, d1 = e(a, b, x, y), d2 = e(b, c, x, y), d3 = e(c, a, x, y);
      if ((d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0)) m[j * nx + i] = 1;
    }
  };
  for (const list of [sections, ...more]) for (let k = 1; k < list.length; k++) {
    const p = list[k - 1], q = list[k], pc = [p.c.x, p.c.y], qc = [q.c.x, q.c.y];
    tri(pc, qc, q.L); tri(pc, q.L, p.L); tri(pc, qc, q.R); tri(pc, q.R, p.R);
    // each section's own cross line, so a strip never leaves a gap along a section
    tri(pc, p.L, p.R); tri(qc, q.L, q.R);
  }
  // grow one cell, so ground a strip only grazes (a cell centre just outside a thin tip) still counts
  { const g = Uint8Array.from(m); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (m[j * nx + i]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = i + a, q = j + b; if (p >= 0 && q >= 0 && p < nx && q < ny) g[q * nx + p] = 1; } m.set(g); }
  if (fill) { // the reached ground, then grow by `grow` m (4- and 8-neighbour steps in turn, close to a disc)
    for (let k = 0; k < fill.m.length; k++) if (fill.m[k]) { const x = fill.x0 + (k % fill.nx + 0.5) * fill.dx, y = fill.y1 - (((k / fill.nx) | 0) + 0.5) * fill.dx, i = Math.floor((x - x0) / cell), j = Math.floor((y - y0) / cell); if (i >= 0 && j >= 0 && i < nx && j < ny) m[j * nx + i] = 1; }
    for (let it = 0; it < Math.round(grow / cell); it++) { const g = Uint8Array.from(m), nb = it % 2 ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (m[j * nx + i]) for (const [a, b] of nb) { const p = i + a, q = j + b; if (p >= 0 && q >= 0 && p < nx && q < ny) g[q * nx + p] = 1; } m.set(g); }
  }
  // one connected piece: keep the component holding the first channel point (a far fold could otherwise stand apart)
  const keep = new Uint8Array(nx * ny), st = [];
  const s0 = sections[0].c, k0 = Math.floor((s0.y - y0) / cell) * nx + Math.floor((s0.x - x0) / cell);
  if (m[k0]) { keep[k0] = 1; st.push(k0); }
  while (st.length) { const k = st.pop(), i = k % nx; for (const n of [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (n >= 0 && n < m.length && m[n] && !keep[n]) { keep[n] = 1; st.push(n); } }
  // fill holes: everything not reachable from the raster border through empty cells is inside
  const out = new Uint8Array(nx * ny), q = [];
  for (let i = 0; i < nx; i++) for (const j of [0, ny - 1]) { const k = j * nx + i; if (!keep[k] && !out[k]) { out[k] = 1; q.push(k); } }
  for (let j = 0; j < ny; j++) for (const i of [0, nx - 1]) { const k = j * nx + i; if (!keep[k] && !out[k]) { out[k] = 1; q.push(k); } }
  while (q.length) { const k = q.pop(), i = k % nx; for (const n of [i > 0 ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (n >= 0 && n < m.length && !keep[n] && !out[n]) { out[n] = 1; q.push(n); } }
  const inside = (i, j) => i >= 0 && j >= 0 && i < nx && j < ny && !out[j * nx + i];
  // trace the outer boundary along cell edges (corners on the lattice), keeping the inside on the left
  const edges = new Map(); // start corner "i,j" -> [next corner]
  const add = (a, b) => { const key = a.join(','); (edges.get(key) ?? edges.set(key, []).get(key)).push(b); };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    if (!inside(i, j)) continue;
    if (!inside(i, j - 1)) add([i, j], [i + 1, j]);          // bottom edge, going +x
    if (!inside(i + 1, j)) add([i + 1, j], [i + 1, j + 1]);  // right edge, going +y
    if (!inside(i, j + 1)) add([i + 1, j + 1], [i, j + 1]);  // top edge, going −x
    if (!inside(i - 1, j)) add([i, j + 1], [i, j]);          // left edge, going −y
  }
  // start at the lowest-leftmost corner; at a pinch (two ways out) turn right first, so the ring stays simple
  let start = null; for (const k of edges.keys()) { const [i, j] = k.split(',').map(Number); if (!start || j < start[1] || (j === start[1] && i < start[0])) start = [i, j]; }
  const ring = [start]; let prev = [start[0] - 1, start[1]], cur = start;
  for (let guard = 0; guard < 4 * nx * ny; guard++) {
    const outs = edges.get(cur.join(',')); if (!outs || !outs.length) break;
    let pick = 0;
    if (outs.length > 1) { const din = [cur[0] - prev[0], cur[1] - prev[1]]; pick = outs.findIndex(o => { const d = [o[0] - cur[0], o[1] - cur[1]]; return din[0] * d[1] - din[1] * d[0] < 0; }); if (pick < 0) pick = 0; }
    const nxt = outs.splice(pick, 1)[0]; prev = cur; cur = nxt;
    if (cur[0] === start[0] && cur[1] === start[1]) break;
    ring.push(cur);
  }
  // drop collinear corners, then Douglas–Peucker to `simplify` m (a simplified ring is checked again by the caller)
  let xy = ring.map(([i, j]) => [x0 + i * cell, y0 + j * cell]);
  xy = xy.filter((p, k, A) => { const a = A[(k - 1 + A.length) % A.length], b = A[(k + 1) % A.length]; return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) !== 0; });
  const dp = (P, eps) => { if (P.length < 3) return P; const [a, b] = [P[0], P.at(-1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let di = 0, dm = 0;
    for (let k = 1; k < P.length - 1; k++) { const d = Math.abs((b[0] - a[0]) * (a[1] - P[k][1]) - (a[0] - P[k][0]) * (b[1] - a[1])) / L; if (d > dm) { dm = d; di = k; } }
    return dm > eps ? [...dp(P.slice(0, di + 1), eps).slice(0, -1), ...dp(P.slice(di), eps)] : [a, b]; };
  if (simplify > 0 && xy.length > 8) { const h = xy.length >> 1, s = [...dp(xy.slice(0, h + 1), simplify).slice(0, -1), ...dp([...xy.slice(h), xy[0]], simplify).slice(0, -1)]; if (!selfCrossings(s)) xy = s; }
  return xy;
}

export function selfCrossings(ring) {
  const n = ring.length; let c = 0;
  const o = (a, b, p) => Math.sign((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
  // edges bucketed on a coarse grid, so a ring of thousands of edges checks quickly
  const B = 200, cell = new Map(), key = (i, j) => i + ',' + j;
  for (let e = 0; e < n; e++) { const a = ring[e], b = ring[(e + 1) % n];
    for (let i = Math.floor(Math.min(a[0], b[0]) / B); i <= Math.floor(Math.max(a[0], b[0]) / B); i++) for (let j = Math.floor(Math.min(a[1], b[1]) / B); j <= Math.floor(Math.max(a[1], b[1]) / B); j++) (cell.get(key(i, j)) ?? cell.set(key(i, j), []).get(key(i, j))).push(e); }
  const seen = new Set();
  for (const es of cell.values()) for (let x = 0; x < es.length; x++) for (let y = x + 1; y < es.length; y++) {
    const e = es[x], f = es[y]; if (Math.abs(e - f) <= 1 || Math.abs(e - f) === n - 1) continue;
    const k = e < f ? e * n + f : f * n + e; if (seen.has(k)) continue; seen.add(k);
    const a = ring[e], b = ring[(e + 1) % n], p = ring[f], q = ring[(f + 1) % n];
    if (o(a, b, p) * o(a, b, q) < 0 && o(p, q, a) * o(p, q, b) < 0) c++;
  }
  return c;
}
