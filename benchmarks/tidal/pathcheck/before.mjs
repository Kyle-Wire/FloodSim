// FASTLOOP A5.2 guard: the model's water before the tide. A finished run keeps only maxima, so this reads copies of the run's own
// checkpoints (runs/_checkpoint, taken while it ran) and writes each one's water surface for score.py --before.
//   node benchmarks/tidal/pathcheck/before.mjs <folder of <project>-<seconds>.ckpt>   -> <project>-<seconds>.eta.f32 + .eta.json
// eta = water surface (m NAVD88) on the solver's cells, NaN where 2 cm or less; row 0 is the north edge. Prints no depths.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as CK from '../../../src/checkpoint.js';
const dir = process.argv[2];
for (const f of readdirSync(dir).filter(f => f.endsWith('.ckpt'))) {
  const P = await CK.unpack(new Uint8Array(readFileSync(join(dir, f)))), { tree: s, blobs } = CK.partsState('solver', P);
  const u = P['gpu:U'], U = new Float32Array(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)), zh = blobs[s.zh.$ta], g = (s.NX - s.nx) / 2;
  const eta = new Float32Array(s.nx * s.ny), zc = new Float32Array(s.nx * s.ny);
  for (let j = 0; j < s.ny; j++) for (let i = 0; i < s.nx; i++) {
    const c = (j + g) * s.NX + i + g, k = j * s.nx + i; zc[k] = zh[c] + s.zref; eta[k] = U[4 * c] > 0.02 ? zc[k] + U[4 * c] : NaN;
  }
  const base = join(dir, f.slice(0, -5)); writeFileSync(base + '.eta.f32', new Uint8Array(eta.buffer)); writeFileSync(base + '.z.f32', new Uint8Array(zc.buffer));
  writeFileSync(base + '.eta.json', JSON.stringify({ project: f.replace(/-\d+\.ckpt$/, ''), t: P.meta.t, nx: s.nx, ny: s.ny, dx: s.dx })); console.log(f, 't', P.meta.t, 's', s.nx, 'x', s.ny, 'at', s.dx, 'm');
}
