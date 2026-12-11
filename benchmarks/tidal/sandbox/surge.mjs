// Tidal sandbox, S cases (CASES.md): the start-up surge in a long dead-end network under a standing tide. SWMM alone,
// the .inp written by the production toINP. node benchmarks/tidal/sandbox/surge.mjs [--check]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadSWMM } from '../../../src/swmm.js';
import { toINP } from '../../../src/drainage.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const N = 12, LP = 60, D = 0.45, S = 0.001, TIDE = 1.15, INV0 = -1.0, RIM = 1.5, fine = { x0: 0, y1: 0, dx: 1 };
function chain(branch) {
  const nodes = [{ name: 'O', invert: INV0, outfall: true, toStream: true, outfallType: 'FREE', p: [0, 0] }], pipes = [];
  for (let i = 1; i <= N; i++) { const inv = INV0 + S * LP * i; nodes.push({ name: 'J' + i, invert: inv, depth: RIM - inv, p: [i * LP, 0] }); pipes.push({ name: 'C' + i, from: i, to: i - 1, L: LP, D, inOffset: 0, outOffset: 0 }); }
  if (branch) { // a separate branch that ends at a tide-gated off-site outlet
    const o = nodes.length; nodes.push({ name: 'OG', invert: INV0, outfall: true, toStream: false, tideGate: true, gated: true, outfallType: 'FREE', offsite: true, p: [0, 50] });
    for (let i = 1; i <= 3; i++) { const inv = INV0 + S * LP * i; nodes.push({ name: 'G' + i, invert: inv, depth: RIM - inv, p: [i * LP, 50] }); pipes.push({ name: 'CG' + i, from: o + i, to: o + i - 1, L: LP, D, inOffset: 0, outOffset: 0 }); }
  }
  return { nodes, pipes, opts: { n: 0.013 }, inlets: [] };
}
async function run(net, { hot, ramp }) {
  const inp = toINP(net, fine, { durationS: 7200, pressurise: true, hotStage: hot ? TIDE : null });
  const s = await loadSWMM(); s.open(inp); const idx = net.nodes.map(n => s.index('NODE', n.name));
  let mx = -9, at = 0, who = '';
  for (let t = 2; t <= 7200; t += 2) {
    const w = ramp > 0 ? Math.min(1, t / ramp) : 1;
    net.nodes.forEach((n, i) => { if (n.outfall) s.setOutfallStage(idx[i], n.gated ? TIDE : n.invert + w * (TIDE - n.invert)); });
    s.stride(2);
    net.nodes.forEach((n, i) => { if (!n.outfall) { const H = s.node('HEAD', idx[i]); if (H > mx) { mx = H; at = t; who = n.name; } } });
  }
  const far = s.node('HEAD', idx[N]); s.finish();
  return { inp, peak: mx, peakAt: at, peakNode: who, farEnd2h: far };
}
const rows = [], add = (check, pass, got, want) => { rows.push({ check, pass: !!pass, got, want }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${check}  got ${got}  want ${want}`); };
const s1 = await run(chain(false), { hot: false, ramp: 900 });
add('S1 empty pipes, 900 s ramp: the surge shows (peak above the tide > 0.30 m)', s1.peak - TIDE > 0.30, `${(s1.peak - TIDE).toFixed(3)} m at ${s1.peakNode}, ${s1.peakAt} s`, '> 0.30');
const s2 = await run(chain(false), { hot: true, ramp: 0 });
add('S2 hot start, no ramp: peak head ≤ tide + 0.05 m in 2 h', s2.peak <= TIDE + 0.05, `${(s2.peak - TIDE).toFixed(3)} m at ${s2.peakNode}, ${s2.peakAt} s`, '≤ 0.05');
add('S2 far-end head 1.15 ± 0.02 m at 2 h', Math.abs(s2.farEnd2h - TIDE) <= 0.02, s2.farEnd2h.toFixed(3), '1.150');
const s3 = toINP(chain(true), fine, { durationS: 7200, pressurise: true, hotStage: TIDE }).split('\n');
const initOf = (name) => Number(s3.find(l => l.startsWith(name + ' ')).trim().split(/\s+/)[3]);
add('S3 the tide-gated branch starts empty, the open chain starts full', [1, 2, 3].every(i => initOf('G' + i) === 0) && initOf('J1') > 2 && initOf('J12') > 1.4, `G1..3 ${[1, 2, 3].map(i => initOf('G' + i))}; J1 ${initOf('J1')}, J12 ${initOf('J12')}`, 'G = 0, J = tide − invert');
const off = toINP(chain(true), fine, { durationS: 7200, pressurise: true }), offNull = toINP(chain(true), fine, { durationS: 7200, pressurise: true, hotStage: null });
add('off = identical .inp (no hotStage)', off === offNull && !/\n[JG]\d+\s+\S+\s+\S+\s+[1-9]/.test(off), 'same text, every InitDepth 0', 'identical');
const fails = rows.filter(r => !r.pass).length, out = { run: new Date().toISOString(), tide: TIDE, s1: { ...s1, inp: undefined }, s2: { ...s2, inp: undefined }, rows };
fs.mkdirSync(path.join(here, 'results'), { recursive: true });
fs.writeFileSync(path.join(here, 'results', 'surge-' + out.run.replace(/[-:]/g, '').slice(0, 13) + 'Z.json'), JSON.stringify(out, null, 1));
console.log(fails ? `${fails} check(s) failed` : 'all checks passed'); if (process.argv.includes('--check') && fails) process.exit(1);
