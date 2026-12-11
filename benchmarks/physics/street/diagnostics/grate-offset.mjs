// Diagnostic (10 Dec 2026, pluvial FASTLOOP A6 sandbox step): the SS11 sag with its one grate at the low point and
// moved up the street. The synthetic network lays grates at street vertices (8 to 39 m from the DEV sensors' low
// points); New York's mapped basins sit 2 to 20 m away. Expected before running: a grate above the low point cannot
// empty the dip, so the pond's peak rises toward the no-drain depth and its final depth stays at the ground
// difference between the grate and the low point.
//   node benchmarks/physics/street/diagnostics/grate-offset.mjs
import { buildCase } from '../cases.mjs';
import { runCase } from '../harness.mjs';
import { CpuSim, loadSpecs } from '../exec-cpu.mjs';
const specs = loadSpecs(), cases = specs['PV-SS11'].parameters.cases.value, base = cases['SS11-sagA-100-pipe'];
const run = async (id) => ({ r: await runCase(async (o) => new CpuSim(o), buildCase(id, specs), { log: () => {} }) });
// Result 10 Dec 2026 (CPU): no drain 22.0 in; grate at 0, 5, 10, 20, 40 m: peak 2.3, 5.0, 10.9, 20.4, 20.8 in; final 0.1, 3.0, 9.0, 20.4, 20.8 in.
const none = await run('SS11-sagA-100-none');
console.log('no drain: peak', (none.r.probes[0].peak.max * 39.37).toFixed(1), 'in');
for (const off of [0, 5, 10, 20, 40]) {
  cases['T'] = structuredClone(base); cases['T'].drainage.inlet = [97.5 - off, 1.5];
  const { r } = await run('T'), p = r.probes[0];
  console.log(`grate ${off} m up the street: pond peak ${(p.peak.max * 39.37).toFixed(1)} in, final ${(p.final.max * 39.37).toFixed(1)} in; taken ${r.mass.exchanged.toFixed(1)} m3`);
}
