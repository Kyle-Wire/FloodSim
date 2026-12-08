// BED-3b: cycle 1's S1b and S1c with the carve sized by BED-3 (src/bed3.js) instead of BED-1's law. The sandbox valleys
// have no place, and BED-3 depends on place, so each runs at four stated places (one per large division). Rules as S1:
// S1b closes >= 70 % of the hidden-channel bias at x 500-3,000 m; S1c carved level within 0.10 m of the true channel.
// The cases were built so BED-1's law gives the true channel; BED-3 is not tuned to them.
//   node benchmarks/cycles/c1/s1-bed3.mjs        (CPU; writes results/<time>-S1-BED3.json)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { V } from '../../physics/edge/ref.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), edge = path.join(here, '../../physics/edge/run.mjs'), node = process.execPath;
const LOG = process.env.BED3_LOG || 'C:/Users/kylew/sparc-live/logs/Flood--bed3b.log';
const log = (m) => { const l = `${new Date().toISOString().slice(0, 19)}Z  ${m}`; console.log(l); try { fs.appendFileSync(LOG, l + '\n'); } catch { /* no log */ } };
const PLACES = [['IPL Kansas', 38.5, -98, 450], ['AHI Pittsburgh', 40.4, -80, 250], ['APL east Texas', 30.5, -95.5, 60], ['RMS Colorado foothills', 39.7, -105.3, 1900]];
// --reuse-base: take B1 and B5 from raw/ if there; --s1c-from-files: S1c ran apart (run.mjs S1 --skip-s1b --bed3 …, in
// parallel), so read each place's newest results file instead of running it here
// --collect: everything ran apart (edge B18c --tag <division>, run.mjs S1 --skip-s1b --bed3 …): only gather and score
const argv = process.argv.slice(2), COLLECT = argv.includes('--collect'), REUSE = COLLECT || argv.includes('--reuse-base'), FILES = COLLECT || argv.includes('--s1c-from-files');
const N = 2 + (FILES ? 1 : 2) * PLACES.length; let k = 0;
const raw = (id) => JSON.parse(fs.readFileSync(path.join(here, '../../physics/edge/raw', `${id}.json`), 'utf8'));
const runEdge = (id, extra = []) => { log(`[${++k}/${N}] edge ${id} ${extra.join(' ')}`); execFileSync(node, [edge, id, '--dx', '10', '--hours', '4', ...extra], { stdio: 'ignore' }); return raw(id); };
// S1b's Q2: the true 40 m × 3 m channel's bankfull capacity (n 0.035, S 1/2000), as S1c takes its Qbf
const q2b = V.b * V.bank ** (5 / 3) / V.nCh * Math.sqrt(V.S);
const have = (id) => REUSE && fs.existsSync(path.join(here, '../../physics/edge/raw', `${id}.json`));
const base = have('B1') ? (k++, raw('B1')) : runEdge('B1'), b5 = have('B5') ? (k++, raw('B5')) : runEdge('B5'), rows = [];
const newest = (tag) => fs.readdirSync(path.join(here, 'results')).filter(f => f.endsWith('-S1.json')).sort().reverse().map(f => path.join(here, 'results', f))
  .find(f => JSON.parse(fs.readFileSync(f, 'utf8')).rows.some(x => x.id === `S1c-BED3 at ${tag}`));
for (const [name, lat, lon, alt] of PLACES) {
  const tag = name.split(' ')[0], b18 = COLLECT ? raw(`B18c-${tag}`) : runEdge('B18c', ['--bed3', `${lat},${lon},${alt}`, '--q2', q2b.toFixed(3), '--tag', tag]);
  const close = base.xs.map((x, q) => (b5.ws_above_bedline[q] - b18.ws_above_bedline[q]) / (b5.ws_above_bedline[q] - base.ws_above_bedline[q]));
  const inR = base.xs.map((x, q) => (x >= 500 && x <= 3000 ? close[q] : null)).filter(v => v != null);
  const r = { id: 'S1b-BED3', place: name, lat, lon, alt, q2: +q2b.toFixed(2), pass: inR.every(c => c >= 0.70), closedMin: +Math.min(...inR).toFixed(3), closedMax: +Math.max(...inR).toFixed(3), carve: b18.carve_result };
  rows.push(r); log(`S1b-BED3 ${name}: closes ${r.closedMin}-${r.closedMax} (rule >= 0.70) ${r.pass ? 'PASS' : 'FAIL'}; carve ${JSON.stringify(r.carve)}`);
  let file;
  if (FILES) { // wait (up to 3 h) for that place's parallel S1c to file
    const t0 = Date.now(); while (!(file = newest(`${lat},${lon},${alt}`)) && Date.now() - t0 < 3 * 3600e3) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 30e3);
  } else {
    log(`[${++k}/${N}] S1c-BED3 ${name}`);
    const out = execFileSync(node, [path.join(here, 'run.mjs'), 'S1', '--skip-s1b', '--bed3', `${lat},${lon},${alt}`]).toString();
    file = out.split('\n').find(l => /ALL PASS|FAILED/.test(l))?.split(' ').pop()?.trim();
  }
  const row = file ? JSON.parse(fs.readFileSync(file, 'utf8')).rows.find(x => /S1c-BED3/.test(x.id)) : null;
  rows.push({ id: 'S1c-BED3', place: name, lat, lon, alt, pass: !!row?.pass, law: row?.law, lawWithin10: row?.lawWithin10, errCarved: row?.errCarved, errHidden: row?.errHidden, file: file && path.basename(file) });
  const c = rows.at(-1); log(`S1c-BED3 ${name}: ${c.pass ? 'PASS' : 'FAIL'}; law W ${c.law?.W} m, D ${c.law?.D} m; carved ${JSON.stringify(c.errCarved)}, hidden ${JSON.stringify(c.errHidden)} (rule |carved| <= 0.10, hidden > 0.10)`);
}
const res = { run: new Date().toISOString(), what: 'S1b and S1c with BED-3 sizing the carve at four stated places', q2b, rows };
const fn = path.join(here, 'results', res.run.replace(/[:.]/g, '-') + '-S1-BED3.json'); fs.writeFileSync(fn, JSON.stringify(res, null, 1));
log(`S1-BED3: ${rows.filter(r => r.pass).length} of ${rows.length} pass; ${path.basename(fn)}`);
