// FASTLOOP A6.1: does any drain node stand over its rim in the first 15 minutes? A finished run keeps only each node's highest head, so
// this reads the first checkpoint copy of a run (run-td.sh keeps it): the highest head of every node up to then, against its rim.
// If that moment is at or before 900 s the answer is exact; later, "none over" still holds for the first 15 min (it is a maximum).
//   node benchmarks/tidal/pathcheck/rim15.mjs <folder of copies> <project> [...]   -> one JSON line a project
import { readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import * as CK from '../../../src/checkpoint.js';
const [dir, ...P] = process.argv.slice(2), root = process.env.FLOODSIM_PROJECTS || join(homedir(), 'Documents', 'FloodSim Projects');
for (const p of P) {
  const f = readdirSync(dir).filter(f => f.startsWith(p + '-') && f.endsWith('.ckpt')).sort((a, b) => +a.match(/(\d+)\.ckpt/)[1] - +b.match(/(\d+)\.ckpt/)[1])[0];
  if (!f) { console.log(JSON.stringify({ project: p, error: 'no checkpoint copy' })); continue; }
  const parts = await CK.unpack(new Uint8Array(readFileSync(join(dir, f)))), { tree } = CK.partsState('run', parts), rec = tree.coupler.rec ?? tree.coupler.hgl;
  const runs = readdirSync(join(root, p, 'runs')).filter(d => /^2/.test(d)).sort(), net = JSON.parse(readFileSync(join(root, p, 'runs', runs.at(-1), 'network.json'), 'utf8'));
  const over = rec.nodes.map((s, i) => ({ name: net.nodes[i].name, over_m: s.maxHead - net.nodes[i].ground, at_s: s.tMax, outfall: !!net.nodes[i].outfall })).filter(s => s.over_m > 0 && !s.outfall);
  console.log(JSON.stringify({ project: p, checkpoint_s: parts.meta.t, nodes: rec.nodes.length, over: over.length, over_peaking_in_15min: over.filter(s => s.at_s <= 900).length, worst: over.sort((a, b) => b.over_m - a.over_m).slice(0, 5) }));
}
