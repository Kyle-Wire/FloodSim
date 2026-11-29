// Watch points (src/watch.js): depth over time at named places, one reading per simulated minute.
// Usage: node tests/run-watch-tests.mjs
import { watchCells, watchRow, watcher, parseWatchPoints } from '../src/watch.js';
import { toUTM, fromUTM } from '../src/geo.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) fails++; };

// a 20 × 20 grid of 1 m cells near Philadelphia (UTM 18)
const zone = 18, [x0, y0] = toUTM(-75.16, 39.94, zone);
const fine = { x0: Math.floor(x0), y1: Math.floor(y0) + 20, dx: 1, zone };
const c = { nx: 20, ny: 20, mask: new Uint8Array(400).fill(1) };
const ll = (i, j) => fromUTM(fine.x0 + i + 0.5, fine.y1 - j - 0.5, zone); // centre of cell (i, j)

{
  const [lon, lat] = ll(10, 10);
  const [cells] = watchCells(fine, c, 1, [{ name: 'p', lon, lat, radiusM: 1 }]);
  check('a point with a 1 m radius takes its cell and the four beside it', cells.length === 5 && cells.includes(10 * 20 + 10), `${cells.length} cells`);
  const [far] = watchCells(fine, c, 1, [{ name: 'off', lon: lon + 1, lat }]);
  check('a point off the grid takes no cells', far.length === 0);
  c.mask[10 * 20 + 11] = 0;
  const [masked] = watchCells(fine, c, 1, [{ name: 'p', lon, lat, radiusM: 1 }]);
  check('cells outside the model mask are left out', masked.length === 4 && !masked.includes(10 * 20 + 11));
  c.mask.fill(1);
}

{ // a 4 × 4 m house from cell (8, 8) to (11, 11): a ring 1 m out takes the cells around it, none inside
  const ring = [[8, 8], [12, 8], [12, 12], [8, 12]].map(([i, j]) => fromUTM(fine.x0 + i, fine.y1 - j, zone));
  const [cells] = watchCells(fine, c, 1, [{ name: 'walls', ring, radiusM: 1 }]);
  const inside = cells.filter(k => { const i = k % 20, j = (k / 20) | 0; return i >= 8 && i <= 11 && j >= 8 && j <= 11; });
  check('a footprint ring watches the cells around the walls (sides and corners), not inside', cells.length === 20 && inside.length === 0, `${cells.length} cells, ${inside.length} inside`);
}

{
  const z = new Float64Array(400).fill(10), out = new Float32Array(800);
  out[2 * 5] = 0.04; out[2 * 6] = 0.12; z[6] = 9.95; out[2 * 7] = 0.0005;
  const [a, b] = watchRow([[5, 6, 7], [100]], out, z);
  check('a reading is the deepest water and the highest surface', a[0] === 0.12 && a[1] === 10.07, JSON.stringify(a));
  check('a dry point reads 0 and no surface', b[0] === 0 && b[1] === null);

  const w = watcher([{ name: 'a' }, { name: 'b' }], [[5, 6, 7], [100]], z, 60);
  const kept = [0, 20, 59.9, 61, 90, 125, 300].map(t => w.at(t, out));
  const r = w.record();
  check('one reading per simulated minute, the first frame at or after each mark', JSON.stringify(r.t) === '[0,61,125,300]' && kept.filter(Boolean).length === 4, JSON.stringify(r.t));
  w.at(310, out, true); w.at(310, out, true);
  check('the last moment is kept once', JSON.stringify(w.record().t) === '[0,61,125,300,310]', JSON.stringify(w.record().t));
  check('the record keeps depth and surface per point', r.depth[0].length === 2 && r.wse[0][1] === null && r.points[1].name === 'b');
}

{
  const ok = parseWatchPoints('{"points":[{"name":"rear wall","lon":-75.1,"lat":39.9,"radiusM":1.5}]}');
  check('a good watch_points.json parses', ok.points.length === 1);
  const bad = (t) => { try { parseWatchPoints(t); return false; } catch { return true; } };
  check('a point with no place is refused', bad('{"points":[{"name":"x"}]}'));
  check('an empty list is refused', bad('{"points":[]}'));
  check('a huge radius is refused', bad('{"points":[{"name":"x","lon":1,"lat":1,"radiusM":500}]}'));
}

console.log(fails ? `\n${fails} FAILED` : '\nall watch tests passed');
process.exit(fails ? 1 : 0);
