// Core EXP-2026-713 pass line (d): compound sandbox K cases (hot start, shaft books) without and with startStage.
//   COMPOUND_HOT=1 COMPOUND_SHAFT=1 [COMPOUND_STARTSTAGE=1] node benchmarks/compound/run.mjs --stamp exp713-<off|on> ...
//   node benchmarks/core/exp713/kcases.mjs   reads results/exp713-off.json and exp713-on.json, writes kcases.json
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { score } from '../../compound/run.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), res = path.join(here, '../../compound/results');
const load = (n) => JSON.parse(fs.readFileSync(path.join(res, `exp713-${n}.json`), 'utf8'));
const off = load('off'), on = load('on'), key = (r) => `${r.case}-${r.tailwater}`, onBy = new Map(on.runs.map(r => [key(r), r]));
const rows = [];
for (const a of off.runs) {
  const b = onBy.get(key(a)); if (!b) continue;
  const dSag = Math.max(...a.series.map((p, i) => Math.abs(p.sag - (b.series[i]?.sag ?? NaN))));
  const dOut = Math.max(...a.series.map((p, i) => (p.outLevel != null && b.series[i]?.outLevel != null ? Math.abs(p.outLevel - b.series[i].outLevel) : 0)));
  const pass = (r) => { const s = score(r); return `${s.filter(x => x.pass).length}/${s.length}`; };
  const e = (r) => r.swmm.correctedPct ?? r.swmm.errorPct;
  rows.push({ run: key(a), rawOff: a.swmm.errorPct, rawOn: b.swmm.errorPct, corrOff: e(a), corrOn: e(b), noWorse: Math.abs(e(b)) <= Math.abs(e(a)) + 0.1,
    maxSagDiffM: +dSag.toFixed(4), maxOutDiffM: +dOut.toFixed(4), scoreOff: pass(a), scoreOn: pass(b) });
}
for (const r of rows) console.log(r.run.padEnd(10), `raw ${r.rawOff} -> ${r.rawOn} %, shaft-corrected ${r.corrOff} -> ${r.corrOn} % ${r.noWorse ? '' : 'WORSE'}; max |d sag| ${(r.maxSagDiffM * 100).toFixed(2)} cm, |d outlet| ${(r.maxOutDiffM * 100).toFixed(2)} cm; checks ${r.scoreOff} -> ${r.scoreOn}`);
const worse = rows.filter(r => !r.noWorse), far = rows.filter(r => r.maxSagDiffM > 0.01);
console.log(`\n${rows.length} runs; books worse with startStage: ${worse.length}; sag depth moved > 1 cm: ${far.length}`);
fs.writeFileSync(path.join(here, 'kcases.json'), JSON.stringify({ rows, worse: worse.map(r => r.run), sagMovedOver1cm: far.map(r => r.run) }, null, 1));
