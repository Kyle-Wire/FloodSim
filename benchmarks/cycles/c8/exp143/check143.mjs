// FloodSim/EXP-2026-143 rule item 6: c6/exp124/check.mjs run unchanged, then its outlet-share trigger judged against the sum of
// both inflows. check.mjs takes each step's inflow as the step flow (Red Clay's: rt2/score.mjs qIn = the step's q), which is right
// for the gauge share (the gauge is on Red Clay above the junction) and wrong for the outlet, which passes White Clay too.
// Here: outletShareOfBoth = qOutlet / (qIn x (1 + scale)), scale = the project's steadyTest.inflow2.scale; the outlet triggers of
// check.mjs are replaced by the same 5 % rule on that share. Every other trigger stands as check.mjs wrote it. The second entry
// must show in summary.json's inflow (site 'steady2') with a flow > 0, else that is a trigger. No measured level is read.
//   node check143.mjs "<project>" --run <run> --out <dir>
import fs from 'node:fs';
import path from 'node:path';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), argv = process.argv.slice(2), opt = (k) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; };
const proj = argv[0], run = opt('run'), out = opt('out');
const r = spawnSync(process.execPath, [path.resolve(here, '..', '..', 'c6', 'exp124', 'check.mjs'), proj, '--run', run, '--out', out, '--stage', 'p3'], { encoding: 'utf8' });
process.stdout.write(r.stdout ?? ''); process.stderr.write(r.stderr ?? '');
const f = path.join(out, 'p3-tools.json'); if (!fs.existsSync(f)) { console.log('check143: check.mjs wrote no p3-tools.json'); process.exit(r.status || 1); }
const t = JSON.parse(fs.readFileSync(f, 'utf8'));
const dir = path.join(process.env.FLOODSIM_PROJECTS || path.join(homedir(), 'Documents', 'FloodSim Projects'), proj);
const st = JSON.parse(JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8')).inputs.steadyTest), scale = Number(st.inflow2?.scale);
const summary = JSON.parse(fs.readFileSync(path.join(dir, 'runs', run, 'summary.json'), 'utf8'));
const second = (summary.inflow ?? []).filter(e => e.site === 'steady2'), secondPlaced = second.some(e => (e.series ?? []).some(([, q]) => q > 0));
const kept = (t.notScored ?? []).filter(s => !/outlet section passes .* of the inflow/.test(s)), added = [];
if (!(scale > 0)) added.push('no steadyTest.inflow2 scale in the project');
if (!secondPlaced) added.push('the second inflow (White Clay) shows no flow in summary.json');
for (const s of t.steps ?? []) { s.qInBoth = +(s.qIn * (1 + scale)).toFixed(3); s.outletShareOfBoth = +(s.qOutlet / s.qInBoth).toFixed(4);
  if (!(Math.abs(1 - s.outletShareOfBoth) <= 0.05)) added.push(`step ${s.step} (${s.qIn} + ${(s.qIn * scale).toFixed(3)} m3/s): outlet section passes ${(100 * s.outletShareOfBoth).toFixed(1)} % of both inflows (5 % allowed)`); }
t.exp143 = { rule: 'EXP-2026-143 item 6', scale, secondInflow: second.map(e => e.name ?? null), secondPlaced, checkMjsNotScored: t.notScored, replacedOutletTriggers: (t.notScored ?? []).length - kept.length };
t.notScored = [...kept, ...added];
fs.writeFileSync(f, JSON.stringify(t, null, 1));
console.log(`check143: scale ${scale}; second inflow placed ${secondPlaced}; outlet vs both inflows: ${(t.steps ?? []).map(s => `step ${s.step} ${(100 * s.outletShareOfBoth).toFixed(1)} %`).join(', ')}; not-scored triggers: ${t.notScored.length ? t.notScored.join('; ') : 'none'}`);
