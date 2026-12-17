// EXP-2026-716: writes the native driver's stage file for the committed A3 .inp (tidal EXP-305 A3 / EXP-312, build B):
// per tide outfall name, invert, gated flag, upstream node and its invert; then the Inwood tide per minute (12 h).
// Same tide and outfall set as benchmarks/tidal/c4/exp312/run312.mjs (OUTFALLS rows of the .inp).
import fs from 'node:fs';
const A3 = new URL('../../tidal/c3/exp305/a3/', import.meta.url), out = process.argv[2] ?? '/tmp/s716';
const inp = fs.readFileSync(new URL('a3-swmm-alone.inp', A3), 'utf8');
const iv = JSON.parse(fs.readFileSync(new URL('inwood-01311850-iv-2026-04-17_19.json', A3), 'utf8'));
const ts = iv.value.timeSeries.find(t => t.variable.variableCode[0].value === '62620');
const HW = Date.parse('2026-04-19T01:54:00Z'), T0 = HW - 6 * 3600e3, T1 = HW + 6 * 3600e3;
const W = ts.values[0].value.map(r => [Date.parse(r.dateTime), +r.value * 0.3048]).filter(([, v]) => Number.isFinite(v)).sort((a, b) => a[0] - b[0]).filter(([t]) => t >= T0 - 6 * 60e3 && t <= T1 + 6 * 60e3).map(([t, v]) => [(t - T0) / 1000, v]);
const at = t => { let k = 0; while (k < W.length - 2 && W[k + 1][0] <= t) k++; const [a, va] = W[k], [b, vb] = W[k + 1]; return va + (vb - va) * Math.min(1, Math.max(0, (t - a) / (b - a))); };
const sec = s => (inp.split('[' + s + ']')[1] ?? '').split(/\n\[/)[0].split('\n').filter(l => l.trim() && !l.startsWith(';')).map(l => l.trim().split(/\s+/));
const outfalls = sec('OUTFALLS').map(a => ({ name: a[0], invert: +a[1], gated: a.at(-1) === 'YES' }));
const juncInv = Object.fromEntries(sec('JUNCTIONS').map(a => [a[0], +a[1]]));
const upOf = Object.fromEntries(sec('CONDUITS').map(a => [a[2], a[1]]));
let s = `${outfalls.length}\n` + outfalls.map(o => `${o.name} ${o.invert} ${o.gated ? 1 : 0} ${o.gated && upOf[o.name] ? upOf[o.name] : '-'} ${o.gated && upOf[o.name] ? juncInv[upOf[o.name]] : 0}`).join('\n') + '\n';
for (let t = 0; t < 12 * 3600; t += 60) s += at(t).toFixed(5) + '\n';
fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(out + '/stages.txt', s); fs.writeFileSync(out + '/a3.inp', inp);
console.log(outfalls.length, 'outfalls', outfalls.filter(o => o.gated).length, 'gated; z0', at(0).toFixed(3));
