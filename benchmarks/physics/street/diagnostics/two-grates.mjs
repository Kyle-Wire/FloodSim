// Diagnostic (10 Dec 2026, pluvial FASTLOOP A6 sandbox step): the same sag and the same kerbed hill with one grate and
// with two on the manhole. New York's catch basin map shows about twice the model's assumed count near the DEV sensors.
// Expected before running: where the grate limits (pipe has room) the pond's peak falls and the volume taken rises;
// where the pipe limits (sagB, a 0.15 m pipe against a held outlet) a second grate changes little.
//   node benchmarks/physics/street/diagnostics/two-grates.mjs
import { buildCase } from '../cases.mjs';
import { runCase } from '../harness.mjs';
import { CpuSim, loadSpecs } from '../exec-cpu.mjs';
const specs = loadSpecs(), out = [];
for (const id of ['SS11-sagA-100-pipe', 'SS11-sagB-100-pipe', 'SS11-hill-pipe']) for (const g of [1, 2]) {
  const def = buildCase(id, specs); def.coupled.net.inlets[0].grates = g;
  const r = await runCase(async (o) => new CpuSim(o), def, { log: () => {} });
  out.push({ id, grates: g, r });
}
// Result 10 Dec 2026 (CPU): sagA 100-yr peak 2.26 to 1.59 in; sagB (pipe-limited) 4.79 to 4.64 in; hill volume taken 9.81 to 10.42 m3.
for (const o of out) { const p = o.r.probes[0]; console.log(o.id, 'grates', o.grates, p.id, 'peak', (p.peak.max * 39.37).toFixed(2), 'in; taken', o.r.mass.exchanged.toFixed(2), 'm3'); }
