// EXP-2026-210: tables from boxes/<box>-warm.json and boxes/<box>-nocity.json, the saved box-basins files the CPU replays
// used (sparc-data/pluvial-a6/<project>.box-basins.json), and Core's EXP-706 B column (outfallCity + reach 75, FloodSim f4a7ce7).
//   node benchmarks/pluvial/diag/exp210/summary.mjs → exp210-builds.json, exp210-summary.txt (appends the saved-run table)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), A6 = 'C:/Users/kylew/sparc-data/pluvial-a6/';
const EXP706_B = { bell: 0, linden: 2, wallabout: 0, ocean: 0, utica: 0, q133: 0, q51: 0, gunhill: 1, w125: 4, e108: 3 }; // CHI claude/project-thread-t7ljx6 docs/validation/exp706/exp706-summary.md, "Joined B"
const order = ['ocean', 'bell', 'utica', 'q133', 'wallabout', 'q51', 'linden', 'gunhill', 'w125', 'e108'];
const rd = (b, m) => { const f = path.join(here, 'boxes', `${b}-${m}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
const rows = order.map(b => {
  const w = rd(b, 'warm'), n = rd(b, 'nocity'), src = w?.src ?? n?.src, bb = src && fs.existsSync(A6 + src + '.box-basins.json') ? JSON.parse(fs.readFileSync(A6 + src + '.box-basins.json', 'utf8')).length : null;
  const ci = w?.utilityData?.utilityInlets?.n ?? 0, joins = w?.stats?.outfallJoins;
  const row = (r) => r ? { cityDrains: r.cityDrains.ok ? 'PASS' : 'FAIL', why: r.cityDrains.why, cityInlets: r.utilityData?.utilityInlets?.n ?? 0, inletHash: r.utilityData?.utilityInlets?.hash ?? null, cityOutfalls: r.utilityData?.utilityOutfalls?.n ?? 0,
    realInlets: r.stats?.realInlets ?? null, grates: r.stats?.grates ?? null, inletStructures: r.stats?.inlets ?? null, junctions: r.stats?.junctions ?? null, outfalls: r.stats?.outfalls ?? null, offsiteOutlets: r.stats?.offsiteOutlets ?? null,
    realOutfalls: r.stats?.realOutfalls ?? null, outfallJoins: r.stats?.outfallJoins ? r.stats.outfallJoins.filter(j => j.joined).length : null, outfallJoinsOf: r.stats?.outfallJoins?.length ?? null, skippedOutfalls: r.stats?.skippedOutfalls ?? null,
    solver: r.solver, settings: r.settings, utilLog: r.utilLog, cacheMisses: r.cacheMisses.filter(l => /cache miss/.test(l)).map(l => l.split(' ').slice(4).join(' ').slice(0, 140)), copiedEntries: r.copiedEntries, copiedFrom: r.copiedFrom } : null;
  return { box: b, project: src, warm: row(w), nocity: row(n), boxBasins: bb, inletDiffPct: bb ? +((ci - bb) / bb * 100).toFixed(1) : null, within5pct: bb ? Math.abs(ci - bb) / bb <= 0.05 : null,
    joinsDetail: joins?.filter(j => j.joined).map(j => ({ id: j.id, type: j.type, size: j.size, node: j.node, dist: j.dist, rule: j.rule, outletInvert: j.outletInvert, outletCrown: j.outletCrown })) ?? [], exp706B: EXP706_B[b], joinsEqualExp706: w?.stats?.outfallJoins ? w.stats.outfallJoins.filter(j => j.joined).length === EXP706_B[b] : null };
});
const pass = { warm10of10: rows.every(r => r.warm?.cityDrains === 'PASS'), nocityAllFail: rows.every(r => r.nocity?.cityDrains === 'FAIL'), inletsWithin5: rows.every(r => r.within5pct) };
pass.baselineExists = pass.warm10of10 && pass.nocityAllFail && pass.inletsWithin5;
const wal = rd('wallabout', 'warm')?.wallabout ?? null;
fs.writeFileSync(path.join(here, 'exp210-builds.json'), JSON.stringify({ made: new Date().toISOString(), passLine: pass, rows, wallabout: wal }, null, 1));
const saved = JSON.parse(fs.readFileSync(path.join(here, 'exp210-saved-runs.json'), 'utf8')).rows;
const L = [], t = (h, r) => { L.push(h.join(' | ')); for (const x of r) L.push(x.join(' | ')); L.push(''); };
L.push('EXP-2026-210 T0, builds only (CPU, GPU stubbed, no solver step), FloodSim branch claude/project-thread-xbcjwz, THE-COW, ' + new Date().toISOString().slice(0, 10), '');
L.push('(i) Saved PLUVCB-* runs: verify.mjs --want cityDrains,drains');
t(['project', 'run', 'verdict', 'city inlets', 'city outfalls', 'drawn layer (S1/S2)'], saved.filter(r => r.run).map(r => [r.project, r.run, r.verdict, r.cityInlets, r.cityOutfalls, r.layer ? JSON.stringify(r.layer) : '-']));
L.push(`PLUVCB projects with no saved run: ${saved.filter(r => !r.run).map(r => r.project).join(', ')}`, '');
L.push('(ii) Fresh builds, utilities=all, outfallCity on, outfallReach 75 (warm = cache copied from earlier builds, no internet; nocity = same cache minus every data.cityofnewyork.us answer, no internet)');
t(['box', 'warm cityDrains', 'city inlets (hash)', 'city outfalls', 'realInlets', 'grates', 'junctions', 'outfalls', 'offsite', 'joins (of mapped)', 'EXP-706 B', 'box-basins file', 'diff %', 'nocity cityDrains', 'nocity inlets'],
  rows.map(r => [r.box, r.warm?.cityDrains ?? 'not built', `${r.warm?.cityInlets ?? '-'} (${r.warm?.inletHash ?? '-'})`, r.warm?.cityOutfalls ?? '-', r.warm?.realInlets, r.warm?.grates, r.warm?.junctions, r.warm?.outfalls, r.warm?.offsiteOutlets,
    `${r.warm?.outfallJoins ?? '-'} (${r.warm?.outfallJoinsOf ?? '-'})`, r.exp706B, r.boxBasins, r.inletDiffPct, r.nocity?.cityDrains ?? 'not built', r.nocity?.cityInlets ?? '-']));
L.push('Pass line: ' + JSON.stringify(pass), '');
if (wal) {
  L.push('(iii) Wallabout (sensor 40.702661,-73.946878): outlets, lowest street first');
  t(['outlet', 'street node', 'street ground m', 'invert m', 'D m', 'kind', 'edge', 'm from sensor'], wal.outlets.map(o => [o.name, o.street_node, o.street_ground_m, o.invert_m, o.D_m, o.kind, o.edge.side, o.dist_to_sensor_m]));
  L.push(`Sensor ground ${wal.sensor.ground_m} m (1 m cell, road: ${wal.sensor.road}). Dip low (lowest road cell within 15 m): ${wal.dip_low_15m?.z} m, ${wal.dip_low_15m?.dist} m from the sensor.`);
  L.push(`Lowest street in the box: ${wal.box_lowest_street_m} m, ${wal.box_lowest_street_dist_to_sensor_m} m from the sensor (${wal.box_lowest_street_edge.side} edge ${wal.box_lowest_street_edge.m} m); dip low is the box's lowest street: ${wal.dip_low_is_box_lowest_street}.`);
  L.push(`Lowest outlet street: ${wal.lowest_outlet_street?.name} at ${wal.lowest_outlet_street?.street_ground_m} m; lowest outlet invert ${wal.lowest_outlet_invert_m} m.`);
  L.push(`Manholes with ground below the lowest outlet street: ${wal.manholes_ground_below_lowest_outlet_street.length} of ${wal.manholes_total}: ` + wal.manholes_ground_below_lowest_outlet_street.map(m => `${m.name} ${m.ground_m}/${m.invert_m} (${m.dist_to_sensor_m} m)`).join('; '));
  L.push(`Manholes with invert below the lowest outlet street: ${wal.manholes_invert_below_lowest_outlet_street} of ${wal.manholes_total}; with invert below the lowest outlet invert: ${wal.manholes_invert_below_lowest_outlet_invert.length}.`);
  L.push(`Within 30 m of the sensor: ${wal.within30.manholes} manholes (${wal.within30.manhole_list.map(m => `${m.name} ${m.dist_to_sensor_m} m, ground ${m.ground_m}, invert ${m.invert_m}`).join('; ')}), ${wal.within30.inlet_structures} inlet structures with ${wal.within30.grates} grates (${wal.within30.real_inlets} city basins).`);
}
fs.writeFileSync(path.join(here, 'exp210-summary.txt'), L.join('\n') + '\n'); console.log(L.join('\n'));
