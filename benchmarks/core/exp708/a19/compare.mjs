// EXP-2026-708 A19: compound gated cases, Gated YES (main 5d60840a) vs the stub-gate default. Reads the four
// results files and prints, per case and rule, the A19 R2/R3 quantities. node benchmarks/core/exp708/a19/compare.mjs (results copied into a19/results)
import fs from 'node:fs'; import path from 'node:path';
const here = path.dirname(new URL(import.meta.url).pathname), rd = (b, r) => JSON.parse(fs.readFileSync(path.join(here, 'results', `a19-${b}-${r}.json`)));
const rows = [];
for (const rule of ['stage', 'local']) {
  const B = rd('base', rule), N = rd('new', rule);
  for (const b of B.runs) {
    const n = N.runs.find(x => x.case === b.case); if (!n) continue;
    const mx = (r, k) => Math.max(...r.series.map(q => q[k] ?? -Infinity)), last = (r, k) => r.series.at(-1)[k];
    let dSag = 0, dHood = 0; for (let i = 0; i < Math.min(b.series.length, n.series.length); i++) {
      const a = b.series[i], c = n.series[i]; dSag = Math.max(dSag, Math.abs((c.sag ?? 0) - (a.sag ?? 0))); // street depth at the sag (m), same sample times
      dHood = Math.max(dHood, Math.abs((c.hoodV ?? 0) - (a.hoodV ?? 0))); }
    const verdict = (r) => r.score.map(x => `${x.pass ? 'P' : 'F'}`).join('');
    const changed = b.score.filter((x, i) => x.pass !== n.score[i]?.pass).map((x, i) => `${x.check}: ${x.pass ? 'PASS' : 'FAIL'} -> ${n.score.find(y => y.check === x.check)?.pass ? 'PASS' : 'FAIL'}`);
    rows.push({ case: b.case, rule, checksBase: verdict(b), checksNew: verdict(n), changed,
      peakSagBase: +mx(b, 'sagLevel').toFixed(4), peakSagNew: +mx(n, 'sagLevel').toFixed(4), maxAbsSagDepthDiff: +dSag.toFixed(4),
      peakHeadBase: b.peakHead, peakHeadNew: n.peakHead, maxHoodVDiff: +dHood.toFixed(3),
      outVolBase: +(last(b, 'outVol') ?? 0).toFixed(3), outVolNew: +(last(n, 'outVol') ?? 0).toFixed(3),
      swmmBase: b.swmm?.errorPct ?? b.swmmErr ?? null, swmmNew: n.swmm?.errorPct ?? n.swmmErr ?? null,
      booksBase: b.swmm?.nodeOutPct ?? b.swmm?.nodePct ?? null, booksNew: n.swmm?.nodeOutPct ?? n.swmm?.nodePct ?? null });
  }
}
for (const r of rows) console.log(JSON.stringify(r));
fs.writeFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), 'compound.jsonl'), rows.map(r => JSON.stringify(r)).join('\n') + '\n');
