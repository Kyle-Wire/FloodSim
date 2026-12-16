// Bed elevation for the regional surge grid from NOAA's STOFS-3D-Atlantic mesh (EXP-2026-412, amendment A1).
// Each cell = mean of 4 x 4 sub-points, each linearly interpolated inside the mesh triangle that holds it; a cell with
// any sub-point outside the mesh is land wall (NaN). Mesh depth is positive down; output z = -depth (m, NAVD88 taken
// for xGEOID20B). Writes a small JSON header + Float32 grid.
//   node benchmarks/surge/regional/build-grid.mjs <hgrid.ll> <out.bin> [lon0 lat0 lon1 lat1 cellsPerDeg]
import { createReadStream, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const [, , src, out, ...rest] = process.argv;
const [lon0, lat0, lon1, lat1, cpd] = rest.length ? rest.map(Number) : [-88.5, 26.5, -82.0, 31.0, 96];
const nx = Math.round((lon1 - lon0) * cpd), ny = Math.round((lat1 - lat0) * cpd), d = 1 / cpd, SUB = 4, ns = nx * SUB, nys = ny * SUB;
const pad = 0.05;
const rl = createInterface({ input: createReadStream(src), crlfDelay: Infinity });
let line = 0, ne = 0, np = 0, X, Y, Z, keep;
const sub = new Float64Array(ns * nys).fill(NaN);
for await (const l of rl) {
  line++;
  if (line === 1) continue;
  if (line === 2) { [ne, np] = l.trim().split(/\s+/).map(Number); X = new Float64Array(np + 1); Y = new Float64Array(np + 1); Z = new Float32Array(np + 1); keep = new Uint8Array(np + 1); continue; }
  if (line <= 2 + np) {
    const c = l.trim().split(/\s+/), id = +c[0], x = +c[1], y = +c[2];
    X[id] = x; Y[id] = y; Z[id] = -c[3]; keep[id] = x > lon0 - pad && x < lon1 + pad && y > lat0 - pad && y < lat1 + pad ? 1 : 0;
    continue;
  }
  if (line > 2 + np + ne) break;
  const c = l.trim().split(/\s+/).map(Number), nv = c[1];
  const tris = nv === 3 ? [[c[2], c[3], c[4]]] : [[c[2], c[3], c[4]], [c[2], c[4], c[5]]];
  for (const [a, b, e] of tris) {
    if (!keep[a] && !keep[b] && !keep[e]) continue;
    const xa = X[a], ya = Y[a], xb = X[b], yb = Y[b], xe = X[e], ye = Y[e];
    const det = (yb - ye) * (xa - xe) + (xe - xb) * (ya - ye); if (det === 0) continue;
    const i0 = Math.max(0, Math.ceil((Math.min(xa, xb, xe) - lon0) / d * SUB - 0.5)), i1 = Math.min(ns - 1, Math.floor((Math.max(xa, xb, xe) - lon0) / d * SUB - 0.5));
    const j0 = Math.max(0, Math.ceil((Math.min(ya, yb, ye) - lat0) / d * SUB - 0.5)), j1 = Math.min(nys - 1, Math.floor((Math.max(ya, yb, ye) - lat0) / d * SUB - 0.5));
    for (let j = j0; j <= j1; j++) {
      const py = lat0 + (j + 0.5) * d / SUB;
      for (let i = i0; i <= i1; i++) {
        const px = lon0 + (i + 0.5) * d / SUB;
        const w1 = ((yb - ye) * (px - xe) + (xe - xb) * (py - ye)) / det, w2 = ((ye - ya) * (px - xe) + (xa - xe) * (py - ye)) / det, w3 = 1 - w1 - w2;
        if (w1 < -1e-12 || w2 < -1e-12 || w3 < -1e-12) continue;
        sub[j * ns + i] = w1 * Z[a] + w2 * Z[b] + w3 * Z[e];
      }
    }
  }
}
const z = new Float32Array(nx * ny);
let wall = 0;
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
  let s = 0, ok = true;
  for (let b = 0; b < SUB && ok; b++) for (let a = 0; a < SUB; a++) { const v = sub[(j * SUB + b) * ns + i * SUB + a]; if (!Number.isFinite(v)) { ok = false; break; } s += v; }
  z[j * nx + i] = ok ? s / (SUB * SUB) : NaN; if (!ok) wall++;
}
const head = JSON.stringify({ lon0, lat0, nx, ny, dlon: d, dlat: d, source: 'NOAA STOFS-3D-Atlantic hgrid.ll (noaa-gestofs-pds _hindcast_archive/STOFS3DAlt/R01a), 4x4 sub-points, mean', wallCells: wall });
const hb = Buffer.from(head.padEnd(Math.ceil((head.length + 1) / 8) * 8, ' '));
const len = Buffer.alloc(4); len.writeUInt32LE(hb.length);
writeFileSync(out, Buffer.concat([len, hb, Buffer.from(z.buffer)]));
console.log(head);
