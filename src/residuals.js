// Residual tables: a run's scored points as one plain table plus a sidecar, in the form the physics compressor reads
// (gridzip-lab physlib/residuals.py, schema "physlib-residual-table/1"). Written fresh here from that format's
// description: the format and the findings travel between the two repos, source code does not.
// One row per scored high-water mark or depth reading; the residual is model minus observed, in metres. The group is the
// validation case (one storm at one place), the unit that is independent of the others. An input column is written only
// when every row has it. Columns built from the measurement itself are flagged uses_obs: the compressor may show them
// but never turns them into a lead.
export const SCHEMA = 'physlib-residual-table/1';

const INPUTS = {
  is_level: { unit: '0/1', meaning: '1 = a surveyed water level (NAVD88), 0 = a depth above ground', uses_obs: false, of: (p) => (p.kind === 'level' ? 1 : p.kind === 'depth' ? 0 : null) },
  model_m: { unit: 'm', meaning: 'the model value at the point (level or depth, as the mark is)', uses_obs: false, of: (p) => p.model },
  ground_m: { unit: 'm', meaning: 'lidar ground at the point (NAVD88)', uses_obs: false, of: (p) => p.ground },
  model_depth_m: { unit: 'm', meaning: 'modelled depth above ground at the point', uses_obs: false, of: (p) => p.modelDepth },
  observed_m: { unit: 'm', meaning: 'the measured level or depth', uses_obs: true, of: (p) => p.observed ?? p.wse ?? p.depth },
};
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
const cell = (v) => (v == null ? '' : typeof v === 'number' ? String(+v.toFixed(6)) : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

/**
 * entries: [{ case, run, commit, points: [{ name, lon, lat, kind, observed|wse|depth, model, error, ground?, modelDepth? }] }]
 * → { csv, meta, n } (n = rows written; points that were skipped or carry no error are left out).
 * bucket: 'DEV' for cases already used to judge the model (every case in benchmarks/validation), 'TEST' or 'SEALED'
 * for held-out sets, which the reader then refuses to open without being told to.
 */
export function residualTable(entries, { bucket = 'DEV', engineCommit = null, bar = null } = {}) {
  const rows = [];
  for (const e of entries) for (const p of e.points ?? []) {
    if (!fin(p.error) || !fin(p.lon) || !fin(p.lat)) continue;
    rows.push({ p, base: { case: e.case, run: e.run, point: p.name ?? '', lon: p.lon, lat: p.lat, error_m: p.error } });
  }
  const used = Object.keys(INPUTS).filter(k => rows.length && rows.every(r => fin(INPUTS[k].of(r.p))) && new Set(rows.map(r => INPUTS[k].of(r.p))).size > 1);
  const head = ['case', 'run', 'point', 'lon', 'lat', 'error_m', ...used];
  const lines = [head.join(','), ...rows.map(r => head.map(h => cell(h in r.base ? r.base[h] : INPUTS[h].of(r.p))).join(','))];
  const meta = {
    schema: SCHEMA, engine: 'FloodSim', commit: engineCommit ?? entries.find(e => e.commit)?.commit ?? 'unknown', run: [...new Set(entries.map(e => `${e.case}:${e.run}`))].join(' '),
    bucket, y: 'error_m', y_def: 'model minus observed', unit: 'm', groups: 'case', coords: ['lon', 'lat'],
    inputs: Object.fromEntries(used.map(k => [k, { unit: INPUTS[k].unit, meaning: INPUTS[k].meaning, uses_obs: INPUTS[k].uses_obs, cap: null }])),
    ...(bar != null ? { bar } : {}),
  };
  return { csv: lines.join('\n') + '\n', meta, n: rows.length };
}
