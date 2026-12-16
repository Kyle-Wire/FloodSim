// Core EXP-2026-713: tidal EXP-305 A3 in Node (no app): build B's .inp as the app wrote it, the Inwood 01311850 tide on
// the 36 tide outfalls (max(stage, invert)), 12 h around high water 2026-04-19 01:54Z, 60 s stage updates, SWMM alone.
//   node benchmarks/core/exp713/repro.mjs [variant]   variants change the .inp text before it opens (see VARIANTS)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { loadSWMM, SWMM } from '../../../src/swmm.js';
const here = path.dirname(fileURLToPath(import.meta.url));
let inp = fs.readFileSync(path.join(here, 'a3-swmm-alone.inp'), 'utf8');
const iv = JSON.parse(fs.readFileSync(path.join(here, 'inwood-01311850-iv-2026-04-17_19.json'), 'utf8'));
const ts = iv.value.timeSeries.find(t => t.variable.variableCode[0].value === '62620');
const HW = Date.parse('2026-04-19T01:54:00Z'), T0 = HW - 6 * 3600e3, T1 = HW + 6 * 3600e3;
const W = ts.values[0].value.map(r => [Date.parse(r.dateTime), +r.value * 0.3048]).filter(([, v]) => Number.isFinite(v)).sort((a, b) => a[0] - b[0])
  .filter(([t]) => t >= T0 - 6 * 60e3 && t <= T1 + 6 * 60e3).map(([t, v]) => [(t - T0) / 1000, v]);
const at = (t) => { let k = 0; while (k < W.length - 2 && W[k + 1][0] <= t) k++; const [a, va] = W[k], [b, vb] = W[k + 1]; return va + (vb - va) * Math.min(1, Math.max(0, (t - a) / (b - a))); };
const { tideNames } = JSON.parse(fs.readFileSync(path.join(here, 'tide-outfalls.json'), 'utf8'));
const variant = process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'as-built', opt = (k, v) => { inp = inp.replace(new RegExp(`^${k}\\s+\\S+`, 'm'), `${k} ${v}`); };
const VARIANTS = { 'as-built': () => {}, fixedStep: () => opt('VARIABLE_STEP', 0), noLengthen: () => opt('LENGTHENING_STEP', 0), extran: () => opt('SURCHARGE_METHOD', 'EXTRAN'),
  minSurf12: () => opt('MIN_SURFAREA', 12), coldStart: () => { inp = inp.replace(/(\[JUNCTIONS\][\s\S]*?\n)(?=\n\[)/, (m) => m.split('\n').map(l => { const a = l.trim().split(/\s+/); return a.length >= 6 && !l.startsWith(';') && !l.startsWith('[') ? `${a[0]} ${a[1]} ${a[2]} 0 ${a[4]} ${a[5]}` : l; }).join('\n')); },
  step05: () => opt('ROUTING_STEP', 0.5) };
VARIANTS[variant]();
const START = process.argv.includes('--start-stage'); // EXP-2026-713 candidate: outfall stages set before SWMM starts
const inv = tideNames.map(n => +inp.match(new RegExp(`^${n}\\s+(\\S+)`, 'm'))[1]);
const dur = 12 * 3600, s = await loadSWMM(); s.open(inp, START ? { outfallStages: tideNames.map((n, k) => [n, Math.max(at(0), inv[k])]) } : {});
const idx = tideNames.map(n => s.index('NODE', n));
const junc = [...Array(s.count('NODE')).keys()].filter(i => !idx.includes(i)), heads = []; // junction heads each 10 min (pass line c)
for (let t = 0; t < dur - 1;) { const z = at(t); idx.forEach((i, k) => s.setOutfallStage(i, Math.max(z, inv[k]))); const t2 = Math.min(dur, t + 60); s.stepTo(t2); t = t2; if (t % 600 === 0) heads.push([t, junc.map(i => +s.node('HEAD', i).toFixed(4))]); }
const rpt = s.finish(), c = SWMM.continuity(rpt, s.shaft);
console.log((variant + (START ? '+start' : '')).padEnd(16), `tide ${at(0).toFixed(3)} -> ${at(dur).toFixed(3)} m; in ${c.externalInflow} out ${c.externalOutflow} stored ${c.initialStored} -> ${c.finalStored} (10^6 L); raw ${c.errorPct} %, shaft ${c.correctedPct} %, edge half ${c.edgeHalfM3} m3 -> ${c.fullyCorrectedPct} %`);
fs.writeFileSync(path.join(here, `out-${variant}${START ? '-start' : ''}.rpt`), rpt);
if (process.argv.includes('--heads')) fs.writeFileSync(path.join(here, `heads-${variant}${START ? '-start' : ''}.json`), JSON.stringify({ junctions: junc.length, heads, continuity: c }));
