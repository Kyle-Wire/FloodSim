// The stem through a gauge in flow order (benchmarks/rating/stem.mjs): the cycle 2 fix of the NBI-1 stem-order bug.
//   node tests/run-stem-tests.mjs
import { chain, along, xy } from '../benchmarks/rating/stem.mjs';
let fails = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? '  ' + info : ''}`); if (!ok) fails++; };
const F = (comid, coords) => ({ properties: { nhdplus_comid: comid }, geometry: { type: 'LineString', coordinates: coords } });
const lat0 = 40, g = [-75.0, 40.0], d = 0.001; // the river runs west to east (flow +lon); ~85 m per 0.001° of lon here
// the bug's case: the gauge's own flowline is longer than the navigation distance, so UM and DM both return it alone
const own = F(1, [[-75.01, 40], [-75.005, 40], [-74.995, 40], [-74.99, 40]]);
const line = chain([own], [own], g, 1);
const s = (lon) => along(line, xy([lon, 40.0002], lat0)).s;
check('one flowline in UM and DM: a point downstream of the gauge has s > 0', s(-74.998) > 0 && Math.abs(s(-74.998) - 2 * 85.3) < 5, `s ${s(-74.998).toFixed(1)} m`);
check('one flowline in UM and DM: a point upstream of the gauge has s < 0', s(-75.003) < 0, `s ${s(-75.003).toFixed(1)} m`);
// joined in flow order across flowlines, given out of order
const a = F(10, [[-75.03, 40], [-75.02, 40]]), b = F(11, [[-75.02, 40], [-75.0, 40], [-74.98, 40]]), c = F(12, [[-74.98, 40], [-74.96, 40]]);
const L2 = chain([b, a], [c, b], g, 11);
check('flowlines joined end to end in flow order, s rising downstream', L2.length === 5 && L2.every((q, i) => !i || q.s > L2[i - 1].s) && Math.abs(L2[0].s + 2555) < 10 && Math.abs(L2.at(-1).s - 3407) < 10, `${L2.length} points, s ${L2[0].s.toFixed(0)} to ${L2.at(-1).s.toFixed(0)} m`);
console.log(fails ? `\n${fails} FAILED` : '\nall stem tests passed');
process.exit(fails ? 1 : 0);
