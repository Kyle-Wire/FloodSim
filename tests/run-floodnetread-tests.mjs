// EXP-2026-212 planted test: the FloodNet-defined read returns a known pond depth wherever the listed point lands.
import { floodnetRead, listedCellRead } from '../benchmarks/pluvial/floodnet-read.mjs';
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const IN = 0.0254, nx = 60, ny = 20, dx = 1, z = new Float32Array(nx * ny), depth = new Float32Array(nx * ny), bld = new Uint8Array(nx * ny);
// a street sloping 2 % both ways into a 0.4 m dip at x = 30; kerb row j = 4 is a building strip (houses)
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; z[k] = 10 + 0.4 * Math.min(1, Math.abs(i - 30) / 20) + 0.002 * Math.abs(j - 10); if (j <= 4) bld[k] = 1; }
const zLowTrue = z[10 * nx + 30], level = zLowTrue + 0.30; // flat pond 0.30 m over the low
for (let k = 0; k < nx * ny; k++) if (!bld[k] && level > z[k]) depth[k] = level - z[k];
const H = 9 * IN, want = 0.30 - H, sensor = [24, 10]; // sensor surface is H above the low (the street 6 m up the slope sits ~0.12 m up)
for (const [di, dj, what] of [[0, 0, 'on the sensor'], [3, 0, '3 m east'], [-3, 0, '3 m west'], [6, 0, '6 m east'], [-6, 0, '6 m west'], [0, 3, '3 m north'], [0, -3, '3 m south'], [10, 0, '10 m east'], [0, -6, 'in a building cell']]) {
  const r = floodnetRead({ z, depth, bld, nx, ny, dx }, [sensor[0] + di, sensor[1] + dj], H);
  ok(Math.abs(r.reading - want) < 0.2 * IN, `listed point ${what}: read ${(r.reading / IN).toFixed(2)} in, want ${(want / IN).toFixed(2)} in`);
}
// the listed-cell read is biased by construction once the listed point is off the low (control, not a requirement)
ok(Math.abs(listedCellRead({ depth, nx }, [24, 10]) - want) > 0.5 * IN, 'listed-cell read differs from the FloodNet read by > 0.5 in (the bias the new read removes)');
// dry pond -> 0; pond below the sensor surface -> 0; H missing -> throws
ok(floodnetRead({ z, depth: new Float32Array(nx * ny), bld, nx, ny, dx }, sensor, H).reading === 0, 'dry low reads 0');
const shallow = new Float32Array(nx * ny); for (let k = 0; k < nx * ny; k++) if (!bld[k] && zLowTrue + 0.1 > z[k]) shallow[k] = zLowTrue + 0.1 - z[k];
ok(floodnetRead({ z, depth: shallow, bld, nx, ny, dx }, sensor, H).reading === 0, 'pond below the sensor surface (0.10 m < H 0.23 m) reads 0');
let threw = false; try { floodnetRead({ z, depth, bld, nx, ny, dx }, sensor, NaN); } catch { threw = true; } ok(threw, 'missing H throws');
// a separate wet patch that does not hold the low is not read
const two = new Float32Array(depth); for (let j = 5; j < ny; j++) for (let i = 0; i < 8; i++) two[j * nx + i] = 1.0;
ok(Math.abs(floodnetRead({ z, depth: two, bld, nx, ny, dx }, sensor, H).reading - want) < 0.2 * IN, 'a deeper patch not joined to the low is ignored');
if (fails) { console.log(`${fails} failed`); process.exit(1); } console.log('all passed');
