// Does a site's newest run carry the same rain as its newest run of another variant?  exit 0 yes, 5 no
//   node benchmarks/surge/rain-match.mjs NJ-1348--1856 S5 S4
import fs from 'node:fs';
import path from 'node:path';
import { projectsDir } from '../../tools/suite.mjs';

const [site, a, b] = process.argv.slice(2);
const rain = (v) => { const d = path.join(projectsDir, `Surge ${site} ${v}`, 'runs'), r = fs.readdirSync(d).filter(x => /^20/.test(x) && fs.existsSync(path.join(d, x, 'summary.json'))).sort().pop();
  const s = JSON.parse(fs.readFileSync(path.join(d, r, 'summary.json'), 'utf8')).storm; return { run: r, source: s.source, totalMM: +s.totalMM.toFixed(3), peakMMHR: s.peakMMHR, startUTC: s.startUTC, durationMin: s.durationMin }; };
const A = rain(a), B = rain(b), same = ['source', 'totalMM', 'peakMMHR', 'startUTC', 'durationMin'].every(k => A[k] === B[k]);
console.log(`rain ${same ? 'matches' : 'DOES NOT MATCH'} ${b}: ${A.source}, ${A.totalMM} mm against ${B.source}, ${B.totalMM} mm`); process.exit(same ? 0 : 5);
