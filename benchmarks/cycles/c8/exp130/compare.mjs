// EXP-2026-130 pass rule as code: two finished runs of one project (fillK 64 vs fillK=sized) give the same outputs.
//   node benchmarks/cycles/c8/exp130/compare.mjs <runDirA> <runDirB> [out.json]
// JSON outputs (summary.json, gauge_cells.json, lines.json) are compared value by value; a difference is allowed only on a path
// matching ALLOWED (clocks of the run, the switch, the resume record), registered before any arm ran. The gauge readings are
// sampled when the page reads a frame back, which follows the wall clock, so two identical runs read them at different model
// times (EXP-120: gaps of 62-94 s). Those series (SAMPLED: summary validation.gauges[i].model, gauge_cells gauges[i].t/.wse) are
// judged instead by (a) exact equality at every model time both runs read and (b) where the A series is locally steady (its
// neighbours within 0.002 m), B interpolated to A's time within 0.002 m. Every raster and table the run wrote (*.asc, *.csv,
// *.inp, *.rpt, *.geojson) must be byte-identical. Any other difference = FAIL.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const ALLOWED = /(^|\.)(savedUTC|saved|finished|started|wall[A-Za-z]*|[A-Za-z]*Ms|elapsed[A-Za-z]*|clock[A-Za-z]*|fillK|dispatch[A-Za-z]*|runId|folder|resume|resumedAt|ckEvery)(\.|$|\[)/;
const SAMPLED = /^(validation\.gauges\[\d+\]\.model|gauges\[\d+\]\.(t|wse))(\[|$)/;
const sampled = { pairs: [], bad: [] };
// [[t, v], ...] (summary) or parallel t / wse (gauge_cells; wse may be per cell: arrays)
const flat = (v) => Array.isArray(v) ? v.flat(Infinity) : [v];
function series(ta, va, tb, vb, name) {
  const ib = new Map(tb.map((t, i) => [t, i])); let common = 0, steadyChecked = 0, worst = 0;
  for (let i = 0; i < ta.length; i++) {
    const j = ib.get(ta[i]);
    if (j !== undefined) { common++; if (JSON.stringify(va[i]) !== JSON.stringify(vb[j])) sampled.bad.push({ name, t: ta[i], why: 'differs at a common time' }); continue; }
    if (i === 0 || i === ta.length - 1) continue;
    const a0 = flat(va[i - 1]), a1 = flat(va[i]), a2 = flat(va[i + 1]);
    let k = tb.findIndex(t => t > ta[i]); if (k <= 0) continue;
    const b0 = flat(vb[k - 1]), b1 = flat(vb[k]), w = (ta[i] - tb[k - 1]) / (tb[k] - tb[k - 1]);
    for (let c = 0; c < a1.length; c++) {
      if (a1[c] == null || a0[c] == null || a2[c] == null || b0[c] == null || b1[c] == null) continue;
      if (Math.abs(a0[c] - a1[c]) > 0.002 || Math.abs(a2[c] - a1[c]) > 0.002) continue;
      const d = Math.abs(b0[c] + w * (b1[c] - b0[c]) - a1[c]); steadyChecked++; worst = Math.max(worst, d);
      if (d > 0.002) sampled.bad.push({ name, t: ta[i], cell: c, why: `steady but ${d.toFixed(4)} m from B` });
    }
  }
  sampled.pairs.push({ name, nA: ta.length, nB: tb.length, common, steadyChecked, worstSteadyM: +worst.toFixed(4) });
}
const [A, B, out] = process.argv.slice(2);
const diffs = [];
const walk = (a, b, p) => {
  if (a === b) return;
  if (SAMPLED.test(p)) return;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') { diffs.push({ path: p, a: String(a).slice(0, 80), b: String(b).slice(0, 80) }); return; }
  if (Array.isArray(a) !== Array.isArray(b)) { diffs.push({ path: p, a: 'array?', b: 'array?' }); return; }
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], Array.isArray(a) ? `${p}[${k}]` : (p ? `${p}.${k}` : k));
};
const res = { A, B, json: {}, files: {}, missing: [] };
for (const f of ['summary.json', 'gauge_cells.json', 'lines.json']) {
  const pa = path.join(A, f), pb = path.join(B, f);
  if (!fs.existsSync(pa) || !fs.existsSync(pb)) { res.missing.push(f); continue; }
  const before = diffs.length; walk(JSON.parse(fs.readFileSync(pa, 'utf8')), JSON.parse(fs.readFileSync(pb, 'utf8')), '');
  res.json[f] = diffs.slice(before).map(d => ({ ...d, allowed: ALLOWED.test(d.path) }));
}
const J = (d, f) => JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
if (!res.missing.includes('summary.json')) (J(A, 'summary.json').validation?.gauges ?? []).forEach((g, i) => { const h = J(B, 'summary.json').validation.gauges[i];
  series(g.model.map(x => x[0]), g.model.map(x => x[1]), h.model.map(x => x[0]), h.model.map(x => x[1]), `summary gauge ${g.site}`); });
if (!res.missing.includes('gauge_cells.json')) J(A, 'gauge_cells.json').gauges.forEach((g, i) => { const h = J(B, 'gauge_cells.json').gauges[i];
  series(g.t, g.wse, h.t, h.wse, `gauge_cells ${g.site}`); });
res.sampled = sampled;
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
for (const f of fs.readdirSync(A).filter(f => /\.(asc|csv|inp|rpt|geojson)$/.test(f)).sort()) {
  const pb = path.join(B, f);
  res.files[f] = fs.existsSync(pb) ? (sha(path.join(A, f)) === sha(pb) ? 'identical' : 'DIFFERENT') : 'MISSING in B';
}
const bad = Object.values(res.json).flat().filter(d => !d.allowed);
const badFiles = Object.entries(res.files).filter(([, v]) => v !== 'identical');
res.verdict = res.missing.length === 0 && bad.length === 0 && badFiles.length === 0 && Object.keys(res.files).length > 0 && sampled.bad.length === 0 && sampled.pairs.every(x => x.common + x.steadyChecked > 0) ? 'PASS' : 'FAIL';
res.notAllowed = bad.slice(0, 50); res.filesNotIdentical = badFiles;
const s = JSON.stringify(res, null, 1); if (out) fs.writeFileSync(out, s); console.log(`EXP-2026-130 compare: ${res.verdict}; json diffs not allowed ${bad.length}; files not identical ${badFiles.length} of ${Object.keys(res.files).length}; missing ${res.missing.join(',') || 'none'}; sampled series bad ${sampled.bad.length} (${sampled.pairs.map(x => `${x.name}: common ${x.common}, steady ${x.steadyChecked}, worst ${x.worstSteadyM} m`).join('; ')})`);
