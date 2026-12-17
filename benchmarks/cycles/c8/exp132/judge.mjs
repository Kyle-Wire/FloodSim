// EXP-2026-132 pass line and EXP-2026-131 amendment A1, as code. Registered before the EXP-132 control ran.
//   node benchmarks/cycles/c8/exp132/judge.mjs <c8 dir>
// Inputs: exp131/out/compare.json (131 arm 1 vs arm 2), exp132/out/compare-control.json (131 arm 1 vs the control),
//         exp132/out/rdiff-131.json and rdiff-control.json (max_speed.asc, rasterdiff.mjs). Writes exp132/out/judge.json.
import fs from 'node:fs'; import path from 'node:path';
const c8 = process.argv[2] || '.'; const J = (p) => JSON.parse(fs.readFileSync(path.join(c8, p), 'utf8'));
const t = J('exp131/out/compare.json'), c = J('exp132/out/compare-control.json');
const rt = J('exp132/out/rdiff-131.json'), rc = J('exp132/out/rdiff-control.json');
const BOOKS = /^(books\.outflow|validation\.mass\.surface|results\.surfaceMass\.(outflow|expected|rel|relExClip))$/;
const bad = (x) => Object.values(x.json).flat().filter(d => !d.allowed).map(d => d.path);
const files = (x) => Object.entries(x.files).filter(([, v]) => v !== 'identical').map(([k]) => k);
const outflow = (x) => { const d = x.json['summary.json'].find(d => d.path === 'books.outflow'); return d ? Math.abs(+d.b - +d.a) : 0; };
const onlyTwo = (x) => bad(x).every(p => BOOKS.test(p)) && files(x).every(f => f === 'max_speed.asc') && !(x.sampled?.bad?.length) && !(x.missing?.length);
const oT = outflow(t), oC = outflow(c), sT = rt.share, sC = rc.share;
// EXP-132 pass line ("noise" holds): the control differs in the same two outputs only, max_speed share 0.5-2x 131's, outflow within 10x.
const noise = onlyTwo(c) && files(c).includes('max_speed.asc') && oC > 0 && sC >= 0.5 * sT && sC <= 2 * sT && oC <= 10 * oT && oC >= oT / 10;
// EXP-131 A1: 131 passes as re-read only if noise holds AND the 131 pair differs only in those two outputs AND it is no bigger than
// the control's by more than 2x in max_speed share, largest and p99, and 10x in outflow.
const a1 = noise && onlyTwo(t) && sT <= 2 * sC && rt.largest <= 2 * rc.largest && rt.p99 <= 2 * rc.p99 && oT <= 10 * oC;
const r = { control: { notAllowed: bad(c), filesNotIdentical: files(c), outflowDiff: oC, maxSpeed: rc },
  exp131: { notAllowed: bad(t), filesNotIdentical: files(t), outflowDiff: oT, maxSpeed: rt },
  exp132: noise ? 'PASS (noise holds)' : 'FAIL (noise does not hold)', exp131A1: a1 ? 'PASS under A1' : 'FAIL under A1 (131 FAIL stands)' };
fs.writeFileSync(path.join(c8, 'exp132/out/judge.json'), JSON.stringify(r, null, 1));
console.log(`EXP-132 ${r.exp132}; EXP-131 ${r.exp131A1}`);
