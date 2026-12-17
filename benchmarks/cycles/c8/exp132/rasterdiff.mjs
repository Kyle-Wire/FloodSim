// EXP-2026-132: cell-by-cell difference of two ESRI ASCII rasters (same header required).
//   node benchmarks/cycles/c8/exp132/rasterdiff.mjs <a.asc> <b.asc> [out.json]
// Writes: cells (valid in both), differing (|a-b| > 0), share = differing / cells, largest |a-b|, p99 and median of |a-b| over the
// DIFFERING cells, and the count where one side is nodata and the other is not. Registered before the EXP-132 control ran.
import fs from 'node:fs';
const read = (f) => {
  const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/); const h = {}; let i = 0;
  for (; i < lines.length; i++) { const m = lines[i].match(/^\s*([A-Za-z_]+)\s+(\S+)\s*$/); if (!m) break; h[m[1].toLowerCase()] = m[2]; }
  const v = lines.slice(i).join(' ').trim().split(/\s+/).map(Number); return { h, v };
};
const [fa, fb, out] = process.argv.slice(2);
const A = read(fa), B = read(fb);
if (JSON.stringify(A.h) !== JSON.stringify(B.h) || A.v.length !== B.v.length) { console.log('HEADER MISMATCH'); process.exit(2); }
const nd = Number(A.h.nodata_value ?? -9999); let cells = 0, ndMismatch = 0; const d = [];
for (let i = 0; i < A.v.length; i++) {
  const a = A.v[i], b = B.v[i], na = a === nd, nb = b === nd;
  if (na || nb) { if (na !== nb) ndMismatch++; continue; }
  cells++; const x = Math.abs(a - b); if (x > 0) d.push(x);
}
d.sort((x, y) => x - y); const q = (p) => d.length ? d[Math.min(d.length - 1, Math.floor(p * d.length))] : 0;
const r = { a: fa, b: fb, cells, differing: d.length, share: cells ? d.length / cells : 0, largest: d.length ? d[d.length - 1] : 0,
  p99: q(0.99), median: q(0.5), ndMismatch };
if (out) fs.writeFileSync(out, JSON.stringify(r, null, 1));
console.log(`${r.differing} of ${r.cells} cells differ (${(100 * r.share).toFixed(2)} %), largest ${r.largest}, p99 ${r.p99}, nodata mismatch ${ndMismatch}`);
