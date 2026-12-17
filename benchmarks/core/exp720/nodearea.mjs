// Core EXP-2026-720: SWMM's node-area storage minus its booked conduit storage (circular conduits, SLOT surcharge).
// Re-derived from the vendored source (vendor/swmm/src/solver): setNodeDepth moves a node by dV / max(sum of link
// halves, MIN_SURFAREA); findSurfArea gives each half (w_end + w_mid) L / 4 with getWidth (Sjoberg slot above
// 0.985257 of full); the books hold conduits as L (a1 + a2) / 2 with getArea and junctions as zero.
// nodeAreaM3(net, heads) integrates each node from its invert to its final head as a level pool (both ends of a
// link at that head), so it is a still-water reading. Fixed before any EXP-720 unseen run.
const CC = 0.985257;
const circW = (D, y) => { const R = D / 2; y = Math.max(0, Math.min(D, y)); return 2 * Math.sqrt(Math.max(0, R * R - (R - y) ** 2)); };
const circA = (D, y) => { const R = D / 2; y = Math.max(0, Math.min(D, y)); const th = 2 * Math.acos((R - y) / R); return R * R * (th - Math.sin(th)) / 2; };
export const slotW = (D, y) => { const n = y / D; if (n < CC) return 0; if (n > 1.78) return 0.01 * D; return D * 0.5423 * Math.exp(-Math.pow(n, 2.4)); };
export const getW = (D, y) => { const s = slotW(D, y); if (s > 0) return s; if (y / D >= CC) y = CC * D; return circW(D, y); };
export const getA = (D, y) => (y >= D ? circA(D, D) + (y - D) * slotW(D, y) : circA(D, y));

/** net = { nodes: { name: invert }, links: [{ a, b, L, D }] } (link ends at the node inverts); heads = { name: m }. */
export function nodeAreaM3(net, heads, minSurf = 1.2, n = 20000) {
  let S = 0, booked = 0;
  for (const [name, zN] of Object.entries(net.nodes)) {
    const top = heads[name]; if (!(top > zN)) continue;
    const mine = net.links.filter(l => l.a === name || l.b === name);
    for (let i = 0; i < n; i++) {
      const h = zN + (top - zN) * (i + 0.5) / n; let sa = 0;
      for (const l of mine) {
        const zO = net.nodes[l.a === name ? l.b : l.a], ye = h - zN, yo = Math.max(0, h - zO);
        sa += (getW(l.D, ye) + getW(l.D, (ye + yo) / 2)) * l.L / 4;
      }
      S += Math.max(sa, minSurf) * (top - zN) / n;
    }
  }
  for (const l of net.links) booked += l.L * (getA(l.D, Math.max(0, heads[l.a] - net.nodes[l.a])) + getA(l.D, Math.max(0, heads[l.b] - net.nodes[l.b]))) / 2;
  return { nodeStoreM3: S, bookedM3: booked, nodeAreaM3: S - booked };
}
