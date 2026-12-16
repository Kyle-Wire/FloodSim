// Did a finished run carry every block it was asked for? (INTERFACE.md) Reads a saved run's summary.json.
//   node benchmarks/compound/verify.mjs <run folder or summary.json> --want rain,coast,drains,cityDrains,river,noRiver,outletsAboveTide,localTail,slr,surge
// Exit 1 and one line per missing block. Runs saved before 10 Dec 2026 have no `inflow` or `coupling` and say so.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** → [{ block, ok, why }] for the wanted blocks. */
export function verify(sm, want) {
  const out = [], add = (block, ok, why) => out.push({ block, ok: !!ok, why });
  const tide = sm.tide, v = tide?.pts ?? tide?.v ?? [];
  for (const w of want) switch (w) {
    case 'rain': add(w, (sm.storm?.totalMM ?? 0) > 0, `storm: ${sm.storm?.label ?? 'none'}, ${sm.storm?.totalMM ?? 0} mm`); break;
    case 'coast': add(w, sm.boundary?.kind === 'tide' && (sm.boundary.cells ?? 0) > 0 && (sm.boundary.open ?? 1) > 0 && v.length > 0, `boundary ${sm.boundary?.kind ?? 'none'} on ${sm.boundary?.cells ?? 0} edge cells${sm.boundary?.open === 0 ? ', ALL behind the polygon sink band (the tide never reaches the model)' : sm.boundary?.open != null ? `, ${sm.boundary.open} open to the model` : ''}, ${v.length} tide values`); break;
    case 'surge': add(w, (tide?.design?.surgeM ?? 0) > 0 || tide?.kind === 'observed', `surge: ${tide?.design ? `${tide.design.surge ?? ''} ${tide.design.surgeM ?? 0} m` : tide?.kind === 'observed' ? 'in the observed level' : 'none'}`); break;
    case 'slr': add(w, (tide?.design?.slr?.m ?? tide?.slr?.m ?? 0) > 0, `sea-level rise: ${tide?.design?.slr?.m ?? tide?.slr?.m ?? 0} m`); break;
    case 'river': add(w, sm.inflow === undefined ? false : sm.inflow.some(e => e.peakM3s > 0 && e.cells > 0), sm.inflow === undefined ? 'summary has no inflow record (saved before 10 Dec 2026)' : `${sm.inflow.length} river entries, peaks ${sm.inflow.map(e => e.peakM3s).join(', ') || 'none'} m³/s`); break;
    case 'noRiver': add(w, sm.inflow !== undefined && !sm.inflow.some(e => e.peakM3s > 0), sm.inflow === undefined ? 'summary has no inflow record' : sm.inflow.length ? `river entries with peaks ${sm.inflow.map(e => e.peakM3s).join(', ')} m³/s (the app adds a design-flood inflow on its own where a stream enters: surge thread, Saugatuck, 10 Dec)` : 'no river inflow'); break;
    case 'outletsAboveTide': { const lv = (Array.isArray(tide?.v) && tide.v.length ? tide.v : (tide?.pts ?? []).map(q => Array.isArray(q) ? q[1] : q?.v ?? q)).filter(Number.isFinite), peak = lv.length ? Math.max(...lv) : null, o = sm.coupling?.offsite, low = o && peak != null ? o.inverts.filter(z => z < peak).length : null;
      add(w, low === 0, !o ? 'summary has no off-site outlet record (saved before 11 Dec 2026)' : peak == null ? 'no edge level in the summary' : `${low} of ${o.n} free off-site outlets lie below the edge peak ${peak.toFixed(2)} m (lowest ${o.inverts[0] ?? 'none'} m); they took ${o.outM3} m³ out of the model and let none in`); break; }
    case 'drains': add(w, sm.coupling === undefined ? !/none|no drain/i.test(JSON.stringify(sm.drainage ?? 'none')) : !!sm.coupling, `drainage: ${JSON.stringify(sm.drainage ?? null).slice(0, 80)}`); break;
    // cityDrains (compound EXP-518 control, 16 Dec 2026): a utility fetch that fails is caught in the app and the build
    // falls back to synthetic inlets with only a warning line ("Utility inlets unavailable"), so a cold-cache rebuild
    // can pass as a real-drains run. Fails unless the run's utility data holds city inlets (and outfalls, where mapped).
    case 'cityDrains': { const u = sm.utilityData, ni = u?.utilityInlets?.n ?? u?.inlets?.n ?? 0, no = u?.utilityOutfalls?.n ?? u?.outfalls?.n ?? 0;
      add(w, ni > 0, u === undefined ? 'summary has no utilityData record' : `${ni} city inlets, ${no} city outfalls${ni ? `, inlet hash ${u?.utilityInlets?.hash ?? u?.inlets?.hash}` : ' (synthetic placement: the utility fetch failed or the area has no utility)'}`); break; }
    case 'localTail': add(w, sm.coupling?.tailwater === 'local' && sm.coupling.outfallCells > 0, `tailwater ${sm.coupling?.tailwater ?? 'not recorded'}, ${sm.coupling?.outfallCells ?? 0} outfall cells inside the area`); break;
    default: add(w, false, 'unknown block');
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const [target, ...rest] = process.argv.slice(2), want = (rest[rest.indexOf('--want') + 1] ?? '').split(',').filter(Boolean);
  if (!target || !want.length) { console.error('usage: verify.mjs <run folder | summary.json> --want rain,coast,drains[,river,localTail,slr,surge]'); process.exit(2); }
  const file = fs.statSync(target).isDirectory() ? path.join(target, 'summary.json') : target, rows = verify(JSON.parse(fs.readFileSync(file, 'utf8')), want);
  for (const r of rows) console.log(`${r.ok ? 'OK     ' : 'MISSING'}  ${r.block.padEnd(9)}  ${r.why}`);
  process.exit(rows.every(r => r.ok) ? 0 : 1);
}
