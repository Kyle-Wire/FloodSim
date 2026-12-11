// Residual table tests (src/residuals.js): the table and sidecar the physics compressor reads. Usage: node tests/run-residuals-tests.mjs
import { residualTable, SCHEMA } from '../src/residuals.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) fails++; };
const pt = (i, over = {}) => ({ name: `mark ${i}`, lon: -75.2 + i * 1e-3, lat: 40.0 + i * 1e-3, kind: i % 2 ? 'level' : 'depth', observed: 1 + i * 0.1, model: 1.2 + i * 0.1, error: 0.2 - i * 0.01, ground: 5 + i, modelDepth: 0.3 + i * 0.05, ...over });
const entries = [
  { case: 'a', run: 'r1', commit: 'abc1234', points: [pt(0), pt(1), pt(2, { error: null, call: 'under a deck: not scored' }), pt(3)] },
  { case: 'b', run: 'r2', commit: 'abc1234', points: [pt(4), pt(5, { name: 'Main St, "north" side' })] },
];
{
  const t = residualTable(entries), lines = t.csv.trim().split('\n'), head = lines[0].split(',');
  check('rows: scored points only', t.n === 5 && lines.length === 6);
  check('columns: the residual, its group, coordinates and the inputs', ['case', 'run', 'point', 'lon', 'lat', 'error_m', 'is_level', 'model_m', 'ground_m', 'model_depth_m', 'observed_m'].every(h => head.includes(h)), head.join(' '));
  check('meta: schema, residual, sign, unit, group, coordinates, bucket', t.meta.schema === SCHEMA && t.meta.y === 'error_m' && t.meta.y_def === 'model minus observed' && t.meta.unit === 'm' && t.meta.groups === 'case' && t.meta.coords.join() === 'lon,lat' && t.meta.bucket === 'DEV');
  check('meta: every input says whether it was built from the measurement', Object.values(t.meta.inputs).every(i => typeof i.uses_obs === 'boolean') && t.meta.inputs.observed_m.uses_obs === true && t.meta.inputs.ground_m.uses_obs === false);
  check('meta: the engine and its commit', t.meta.engine === 'FloodSim' && t.meta.commit === 'abc1234');
  check('csv: a name with commas and quotes is quoted', t.csv.includes('"Main St, ""north"" side"'));
  const row = lines[1].split(','), e = +row[head.indexOf('error_m')];
  check('csv: residual = model minus observed', Math.abs(e - 0.2) < 1e-9, String(e));
}
{
  const old = entries.map(e => ({ ...e, points: e.points.map(({ ground, modelDepth, ...p }) => p) })), t = residualTable(old);
  check('runs filed before ground and depth were kept: those inputs are left out, the rest stays', !('ground_m' in t.meta.inputs) && !('model_depth_m' in t.meta.inputs) && 'model_m' in t.meta.inputs && !t.csv.split('\n')[0].includes('ground_m'));
  check('held-out sets carry their bucket', residualTable(entries, { bucket: 'SEALED' }).meta.bucket === 'SEALED');
  check('nothing scored → no rows', residualTable([{ case: 'c', run: 'r', points: [] }]).n === 0);
}
console.log(fails ? `\n${fails} check(s) FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
