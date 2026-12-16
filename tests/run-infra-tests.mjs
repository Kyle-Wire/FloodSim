// Infrastructure layer tests: storage capacity, layer → model inputs, the estimate round trip (street network → editable
// layer → tier-1 builder gives the same network), placed outfalls, storage units in SWMM, shapefile / dbf / zip import.
// Usage: node tests/run-infra-tests.mjs
import { GridRef, fromUTM } from '../src/geo.js';
import { synthNetwork, toINP, returnsHere, parseOutfallSize } from '../src/drainage.js';
import { realNetwork } from '../src/network-real.js';
import { detectPipeFields, pipeRecords } from '../src/linked.js';
import { storageCapacity, ringArea, lineLength, layerInputs, networkToLayer, attachStorage, feature, parseShp, parseDbf, unzip, toLayer, summarize } from '../src/infra.js';
import { zip, crc32 } from '../src/export.js';
import { loadSWMM, SWMM } from '../src/swmm.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) fails++; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

const g = new GridRef({ zone: 18, x0: 486000, y0: 4422000, x1: 486200, y1: 4422200, dx: 1 }), N = 200 * 200;
const ll = (x, y) => fromUTM(486000 + x, 4422200 - y, 18); // cell coordinates (row 0 = north) → lon/lat
const z = new Float32Array(N); for (let j = 0; j < 200; j++) for (let i = 0; i < 200; i++) z[j * 200 + i] = 10 + 0.01 * i + 0.005 * (199 - j);
const f = { z, bld: new Uint8Array(N), road: new Uint8Array(N), cls: null };
const sim = { nx: 200, ny: 200, F: 1, mask: new Uint8Array(N).fill(1) };
const fc = (features) => ({ type: 'FeatureCollection', features });

// ---- geometry and capacity
{
  const sq = [ll(50, 50), ll(70, 50), ll(70, 70), ll(50, 70), ll(50, 50)];
  const c = storageCapacity({ depth: 1.5, voids: 0.55 }, sq);
  check('storage footprint area from lon/lat', near(ringArea(sq), 400, 2), `${ringArea(sq).toFixed(1)} m² (20 × 20 m)`);
  check('capacity = area × depth × voids', near(c.volume, ringArea(sq) * 1.5 * 0.55, 1e-9) && near(c.volume, 330, 2), `${c.volume.toFixed(1)} m³`);
  check('line length in metres', near(lineLength([ll(0, 0), ll(30, 40)]), 50, 0.1));
}

// ---- builder: a street that only crosses the area, and long straight runs (splitLong)
{
  const cross = [{ line: [ll(-5, 100), ll(205, 100)], kind: 'residential', width: 8 }];
  const X = ll(100, 100), tee = [{ line: [ll(100, 180), X], kind: 'residential', width: 8 }, { line: [ll(-5, 100), X, ll(205, 100)], kind: 'residential', width: 8 }];
  const none = synthNetwork(g, f, { roads: cross, waterways: [] }, null, sim, {});
  check('a street crossing the area edge to edge with no vertex inside: no network (null), not an empty one', none === null);
  const split = synthNetwork(g, f, { roads: cross, waterways: [] }, null, sim, { splitLong: true });
  check('splitLong: the same street gets a manhole every spacing or less, each with a grate', split && split.stats.junctions >= 3 && split.pipes.filter(q => !q.offsite).every(q => q.L <= split.opts.spacing + 1e-6) && split.inlets.filter(q => q.grates > 0).length >= 3, split ? `${split.stats.junctions} junctions, longest pipe ${Math.max(...split.pipes.filter(q => !q.offsite).map(q => q.L)).toFixed(1)} m` : 'null');
  const a = synthNetwork(g, f, { roads: tee, waterways: [] }, null, sim, {}), b = synthNetwork(g, f, { roads: tee, waterways: [] }, null, sim, { splitLong: false }), c = synthNetwork(g, f, { roads: tee, waterways: [] }, null, sim, { splitLong: true });
  const sig = (n) => JSON.stringify([n.nodes.map(q => [q.name, q.p, q.invert]), n.pipes.map(q => [q.from, q.to, q.L, q.D])]);
  check('splitLong off: the network is the same as with no option', sig(a) === sig(b));
  check('splitLong on: more inlets on the same streets', c.stats.inlets > a.stats.inlets, `${a.stats.inlets} → ${c.stats.inlets} inlets`);
}

// ---- gutterDrop guard (FLD-E4, EXP-2026-207): a synthetic grate must not land on a canal bed beside its street node
{
  const X = ll(100, 100), tee = [{ line: [ll(100, 180), X], kind: 'residential', width: 8 }, { line: [ll(-5, 100), X, ll(205, 100)], kind: 'residential', width: 8 }];
  const net = (ff, o) => synthNetwork(g, ff, { roads: tee, waterways: [] }, null, sim, o);
  const sig = (n) => JSON.stringify([n.nodes.map(q => [q.name, q.p, q.invert, q.ground, q.inletFine]), n.pipes.map(q => [q.from, q.to, q.L, q.D]), n.inlets.map(q => q.fineCell)]);
  const a = net(f, {}), b = net(f, { gutterDrop: null });
  check('gutterDrop off (absent or null): the network is identical', sig(a) === sig(b));
  // the same ground with a kerb gutter 0.15 m down next to the crossroads node and a canal 1.8 m down 2.5 m away
  const z2 = Float32Array.from(z), f2 = { ...f, z: z2 }, node = a.nodes.find(n => Math.hypot(n.p[0] - 100, n.p[1] - 100) < 1.5);
  const ni = Math.floor(node.p[0]), nj = Math.floor(node.p[1]), zn = z[nj * 200 + ni], gk = (nj + 1) * 200 + ni, ck = (nj - 2) * 200 + (ni + 2);
  z2[gk] = zn - 0.15; z2[ck] = zn - 1.8;
  const u = net(f2, {}), v = net(f2, { gutterDrop: 0.3 }), un = u.nodes.find(n => n.name === node.name), vn = v.nodes.find(n => n.name === node.name);
  check('no guard: the grate lands on the canal cell', un.gutter === ck, `cell ${un.gutter} (canal ${ck})`);
  check('gutterDrop 0.3: the grate stays on the kerb gutter', vn.gutter === gk, `cell ${vn.gutter} (gutter ${gk})`);
  const moved = u.nodes.filter((n, m) => n.gutter !== v.nodes[m].gutter).map(n => n.name), flagged = u.nodes.filter(n => { const k = Math.min(199, Math.max(0, Math.floor(n.p[1]))) * 200 + Math.min(199, Math.max(0, Math.floor(n.p[0]))); /* clamped, as the builder does for edge nodes */ return z2[n.gutter] < z2[k] - 0.3; }).map(n => n.name);
  check('gutterDrop 0.3 moves exactly the grates more than 0.3 m below their node', JSON.stringify(moved) === JSON.stringify(flagged) && moved.length === 1, `moved ${moved.join(',')}; flagged ${flagged.join(',')}`);
  const w = net(f, { gutterDrop: 0.3 });
  check('gutterDrop 0.3 on plain ground (nothing below the floor): identical network', sig(w) === sig(a));
}

// ---- estimate round trip: street network → layer → tier-1 builder reproduces it
{
  const X = ll(100, 100); // a crossroads (shared vertex) with streets leaving the area on all four sides
  const roads = [{ line: [ll(-5, 100), ll(40, 100), X, ll(160, 100), ll(205, 100)], kind: 'residential', width: 8 }, { line: [ll(100, -5), ll(100, 40), X, ll(100, 160), ll(100, 205)], kind: 'residential', width: 8 }];
  const synth = synthNetwork(g, f, { roads, waterways: [] }, null, sim, {});
  const nodeLL = (n) => fromUTM(g.x0 + n.p[0] * g.dx, g.y1 - n.p[1] * g.dx, g.zone);
  const cellLL = (k) => fromUTM(g.x0 + ((k % 200) + 0.5), g.y1 - (((k / 200) | 0) + 0.5), g.zone);
  const layer = fc(networkToLayer(synth, nodeLL, cellLL)), s = summarize(layer);
  const inp = layerInputs(layer);
  const net = realNetwork(g, f, inp.pipes, sim, { realInlets: inp.inlets, outfalls: inp.outfalls });
  const onsite = (n) => n.pipes.filter(p => !p.offsite);
  const len = (n) => onsite(n).reduce((a, p) => a + p.L, 0), sizes = (n) => onsite(n).map(p => p.D).sort((a, b) => a - b).join();
  check('estimate → layer: pipes, structures, inlets, boundary outfalls', s.count.pipe === onsite(synth).length && s.count.inlet === synth.inlets.filter(i => i.grates).length &&
    layer.features.filter(x => x.properties.boundary).length === synth.stats.offsiteOutlets, JSON.stringify(s.count));
  check('layer → tier-1 builder: same pipes, sizes, length, continuations', onsite(net).length === onsite(synth).length && sizes(net) === sizes(synth) &&
    near(len(net), len(synth), 0.5) && net.stats.offsiteOutlets === synth.stats.offsiteOutlets && net.stats.inverts === 'from layer (m)',
    `${onsite(net).length} pipes, ${len(net).toFixed(1)} vs ${len(synth).toFixed(1)} m, inverts ${net.stats.inverts}`);
  const invSynth = Math.min(...synth.nodes.map(n => n.invert)), invNet = Math.min(...net.nodes.filter(n => !n.offsite).map(n => n.invert));
  check('estimated inverts survive the round trip', near(Math.min(...synth.nodes.filter(n => !n.offsite).map(n => n.invert)), invNet, 1e-3), `lowest on-site invert ${invNet.toFixed(3)} m (synthetic ${invSynth.toFixed(3)})`);
}

// ---- shore outfalls (benchmarks/tidal): a street end by open water becomes an outfall that feels the tide; off = unchanged
{
  const roads = [{ line: [ll(-5, 100), ll(100, 100), ll(180, 100)], kind: 'residential', width: 8 }]; // dead end at x = 180, 10 m from the "bay"
  const water = new Uint8Array(N); for (let j = 0; j < 200; j++) for (let i = 190; i < 200; i++) water[j * 200 + i] = 1;
  const off = synthNetwork(g, f, { roads, waterways: [] }, null, sim, {}), off2 = synthNetwork(g, f, { roads, waterways: [] }, null, sim, { shoreWater: null });
  const on = synthNetwork(g, f, { roads, waterways: [] }, null, sim, { shoreWater: water });
  const far = synthNetwork(g, f, { roads, waterways: [] }, null, sim, { shoreWater: water, shoreDist: 5 });
  const tidal = (n) => n.nodes.filter(x => x.outfall && x.toStream);
  check('shore outfalls off: no outfall feels the tide, network unchanged', tidal(off).length === 0 && JSON.stringify(off.nodes) === JSON.stringify(off2.nodes) && JSON.stringify(off.pipes) === JSON.stringify(off2.pipes));
  const end = on.nodes.find(x => !x.outfall && Math.abs(x.p[0] - 180) < 1.5);
  check('shore outfalls on: the outfall sits on the water, the street end keeps its inlet', tidal(on).length === 1 && tidal(on).every(x => x.p[0] >= 190 && x.shoreOutfall) && tidal(on).every(returnsHere) && end?.inletFine.length === 1 && on.inlets.some(g => g.node === on.nodes.indexOf(end)), `${tidal(on).length} outfall(s) at x ${tidal(on).map(x => x.p[0].toFixed(0)).join()}`);
  check('shore distance is respected', tidal(far).length === 0);
  { // the mask overlaps a dry bank (30 m land-cover pixels): the outfall goes to the lowest masked cell, not the nearest
    const z2 = Float32Array.from(z), w2 = new Uint8Array(N); for (let j = 0; j < 200; j++) for (let i = 184; i < 200; i++) { w2[j * 200 + i] = 1; if (i >= 195) z2[j * 200 + i] = 5; }
    const low = synthNetwork(g, { ...f, z: z2 }, { roads, waterways: [] }, null, sim, { shoreWater: w2 });
    check('shore outfall lands on the lowest water-mask cell', tidal(low).length === 1 && tidal(low)[0].p[0] >= 195, `x ${tidal(low).map(x => x.p[0].toFixed(0)).join()}`);
  }
}

// ---- a mapped (utility) outfall on tidal water (11 Dec 2026, Linden Pl: a real outfall 124 m from a sensor carried the
// dip's water and drained freely with its pipe below bay level). The street node can be up to 50 m inland of its mapped
// outfall, so the shore test on the node misses it. With shore outfalls on, the outfall's own mapped point decides.
{
  const roads = [{ line: [ll(-5, 100), ll(100, 100), ll(140, 100)], kind: 'residential', width: 8 }]; // dead end at x = 140, 50 m from the "bay"
  const water = new Uint8Array(N); for (let j = 0; j < 200; j++) for (let i = 190; i < 200; i++) water[j * 200 + i] = 1;
  const at = (x, y) => { const [lon, lat] = ll(x, y); return { lon, lat }; };
  const atBay = [at(188, 100)], inland = [at(156, 100)]; // mapped outfall 2 m from the water; and one 34 m from it (past the 30 m shore distance)
  const build = (o) => synthNetwork(g, f, { roads, waterways: [] }, null, sim, o);
  const tidal = (n) => n.nodes.filter(x => x.outfall && x.toStream), free = (n) => n.nodes.filter(x => x.outfall && x.realOutfall && !x.toStream);
  const off = build({ realOutfalls: atBay }), off2 = build({ realOutfalls: atBay, shoreWater: null });
  check('mapped outfall, shore outfalls off: a free outfall with no tide, as before', tidal(off).length === 0 && free(off).length === 1 && JSON.stringify(off.nodes) === JSON.stringify(off2.nodes) && JSON.stringify(off.pipes) === JSON.stringify(off2.pipes), `${free(off).length} free, ${tidal(off).length} tidal`);
  check('no mapped outfall, shore outfalls on: a street end 50 m from the water is not a shore outfall', tidal(build({ shoreWater: water })).length === 0);
  const on = build({ realOutfalls: atBay, shoreWater: water }), end = on.nodes.find(x => !x.outfall && Math.abs(x.p[0] - 140) < 1.5);
  check('mapped outfall by the water, shore outfalls on: it sits on the water and feels the tide', tidal(on).length === 1 && tidal(on)[0].p[0] >= 190 && tidal(on)[0].shoreOutfall && tidal(on).every(returnsHere) && free(on).length === 0,
    `${tidal(on).length} tidal at x ${tidal(on).map(x => x.p[0].toFixed(0)).join()}, ${free(on).length} free`);
  check('... and a pipe runs to it from the street end, which keeps its inlet', !!end && on.pipes.some(q => q.from === on.nodes.indexOf(end) && on.nodes[q.to] === tidal(on)[0] && q.L >= 45) && end.inletFine.length === 1,
    end ? `pipe ${on.pipes.find(q => q.from === on.nodes.indexOf(end))?.L.toFixed(0)} m` : 'no street end');
  // a mapped outfall within 50 m of two street nodes (x = 100 and 140): shore outfalls off, both nodes are outfalls and no
  // pipe can be laid (no network, as before); on, and the mapped point by the water, one outfall and the other node drains to it
  const both = [at(149, 100)], w2 = new Uint8Array(N); for (let j = 0; j < 200; j++) for (let i = 160; i < 200; i++) w2[j * 200 + i] = 1;
  const one = build({ realOutfalls: both, shoreWater: w2 });
  check('one mapped outfall on the water is one outfall: only the nearest street node discharges there', build({ realOutfalls: both }) === null && !!one && tidal(one).length === 1 && free(one).length === 0 && one.nodes.filter(x => !x.outfall).length === 2,
    one ? `${tidal(one).length} tidal, ${one.nodes.filter(x => !x.outfall).length} manholes` : 'no network');
  const dry = build({ realOutfalls: inland, shoreWater: water });
  check('mapped outfall 34 m from the water, shore outfalls on: stays a free outfall (shore distance respected)', tidal(dry).length === 0 && free(dry).length === 1);
}

// ---- Core EXP-2026-706: city outfalls beyond 50 m (outfallReach), abandoned ones skipped and published sizes
// (outfallCity). Compound EXP-509/517: Rockaway trunks 65-121 m from the nearest street node were dropped. Off = as before.
{
  const roads = [{ line: [ll(-5, 100), ll(100, 100), ll(140, 100)], kind: 'residential', width: 8 }]; // dead end at x = 140
  const at = (x, y, system, size, id) => { const [lon, lat] = ll(x, y); return { lon, lat, system, size, id }; };
  const build = (o, ff = f) => synthNetwork(g, ff, { roads, waterways: [] }, null, sim, o);
  const trunk = at(195, 100, 'MS4', 'DBL 12\' 9" X 6\'', 'ROC-651'), dead = at(160, 100, 'ABND', '48" DIA', 'ROC-640X');
  const same = (a, b) => JSON.stringify(a.nodes) === JSON.stringify(b.nodes) && JSON.stringify(a.pipes) === JSON.stringify(b.pipes) && JSON.stringify(a.stats) === JSON.stringify(b.stats) && toINP(a, g) === toINP(b, g);
  const base = build({ realOutfalls: [trunk, dead] });
  check('706 off: reach 50 and outfallCity false give the same network, stats and .inp', same(base, build({ realOutfalls: [trunk, dead], outfallReach: 50, outfallCity: false })) && !('outfallJoins' in base.stats));
  check('706 off: the abandoned outfall 20 m away is joined as before, the trunk 55 m away is not', base.stats.realOutfalls === 1);
  const r = build({ realOutfalls: [trunk], outfallReach: 75 }), j = r.stats.outfallJoins?.[0];
  check('706 reach 75: the trunk 55 m from the dead end joins it, logged with its distance', r.stats.realOutfalls === 1 && j?.joined && j.rule === 'reach' && near(j.dist, 55, 1.5) && j.id === 'ROC-651', JSON.stringify(j));
  const wall = new Uint8Array(N); for (let jj = 80; jj < 120; jj++) for (let i = 165; i < 170; i++) wall[jj * 200 + i] = 1;
  const blocked = build({ realOutfalls: [trunk], outfallReach: 75 }, { ...f, bld: wall });
  check('706 reach: never across a building', blocked === null || (blocked.stats.realOutfalls === 0 && blocked.stats.outfallJoins[0].joined === false));
  const city = build({ realOutfalls: [dead, trunk], outfallReach: 75, outfallCity: true });
  const cj = city.stats.outfallJoins, x = city.pipes.find(q => q.citySection), xo = x && city.nodes[x.to], xn = x && city.nodes[x.from];
  check('706 city: the abandoned outfall is skipped and the trunk takes the dead end', city.stats.skippedOutfalls === 1 && cj.length === 1 && cj[0].id === 'ROC-651' && cj[0].joined, JSON.stringify(cj));
  check('706 city: the outlet has the published section (2 barrels, 3.89 m x 1.83 m box) and runs to the mapped point', !!x && x.shape === 'RECT_CLOSED' && x.barrels === 2 && near(x.D, 1.8288, 1e-6) && near(x.W, 3.8862, 1e-6) && near(x.L, 55, 1.5) && near(xo.p[0], 195.5, 1),
    x ? `L ${x.L.toFixed(1)} m, outlet at x ${xo.p[0].toFixed(1)}` : 'no outlet');
  check('706 city: rule R0, the outlet invert carries on at the minimum slope; crown logged', near(xo.invert, xn.invert - 0.005 * x.L, 1e-9) && near(cj[0].outletCrown, xo.invert + x.D, 1e-3), `invert ${xo.invert.toFixed(3)}, crown ${cj[0].outletCrown}`);
  const inp = toINP(city, g);
  check('706 city: the .inp writes the box with 2 barrels', new RegExp(`^${x.name}\\s+RECT_CLOSED\\s+1\\.829\\s+3\\.886\\s+0\\s+0\\s+2$`, 'm').test(inp));
  const unread = build({ realOutfalls: [at(195, 100, 'MS4', '30\' CANAL', 'X1')], outfallReach: 75, outfallCity: true });
  check('706 city: an unreadable size keeps the builder\'s own outlet and logs no section', unread.stats.outfallJoins[0].joined && unread.stats.outfallJoins[0].section === null && !unread.pipes.some(q => q.citySection));
  // A1 (16 Dec 2026): DEP drainage outfalls only (DIRECT left out); one node per mapped outfall; no node or grate dropped
  const direct = build({ realOutfalls: [at(150, 100, 'DIRECT', '6" DIA', 'D1')], outfallCity: true });
  check('706 A1: a DIRECT (private) outfall is left out of the join', direct.stats.skippedOutfalls === 1 && direct.stats.realOutfalls === 0 && direct.stats.outfallJoins.length === 0);
  const ms4 = at(149, 100, 'MS4', '48" DIA', 'M1'), one = build({ realOutfalls: [ms4], outfallCity: true }), none = build({});
  check('706 A1: an outfall 9 m and 49 m from two nodes is ONE outfall (off: both nodes outfalls, no network); the other node drains to it, every grate kept',
    build({ realOutfalls: [ms4] }) === null && !!one && one.stats.outfallJoins[0].outfallNodes === 1 && one.stats.realOutfalls === 1 && one.stats.grates === none.stats.grates,
    one ? `${one.stats.outfallJoins[0].outfallNodes} outfall node(s), grates ${one.stats.grates} vs ${none.stats.grates}` : 'no network');
  { // two outfalls on neighbouring nodes (x = 100 and the dead end 140): off, the dead end (an outfall no pipe reaches) is dropped
    // with its grates; A1 keeps it, with an outlet of its own to its mapped point
    const r2 = [{ line: [ll(-5, 100), ll(30, 100), ll(100, 100), ll(140, 100)], kind: 'residential', width: 8 }]; // manholes at -5, 30, 100, 140 (spacing 30)
    const b2 = (o) => synthNetwork(g, f, { roads: r2, waterways: [] }, null, sim, { spacing: 30, ...o });
    const pair = [at(99, 100, 'MS4', '24" DIA', 'P1'), at(143, 100, 'CSO', '36" DIA', 'P2')], off = b2({ realOutfalls: pair }), on = b2({ realOutfalls: pair, outfallCity: true }), free = b2({});
    const deadEnd = (n) => n.nodes.find(x => !x.outfall && Math.abs(x.p[0] - 140) < 1.5);
    check('706 A1: neighbouring outfall nodes are both kept with their grates (off drops the dead end)', !!on && !!deadEnd(on) && deadEnd(on).inletFine.length > 0 && on.stats.grates === free.stats.grates &&
      on.stats.outfallJoins.every(j => j.joined && j.outfallNodes === 1) && (!off || off.stats.grates < free.stats.grates),
      `grates on ${on?.stats.grates}, off ${off?.stats.grates}, none ${free.stats.grates}`);
  }
  const P = (t) => JSON.stringify(parseOutfallSize(t));
  check('706 of_size parser: Rockaway forms', P('DBL 12\' 9" X 6\'') === JSON.stringify({ shape: 'RECT_CLOSED', rise: 6 * 0.3048, span: 12 * 0.3048 + 9 * 0.0254, barrels: 2, flap: false }) &&
    parseOutfallSize('9\' X 4\' FT')?.rise === 4 * 0.3048 && parseOutfallSize('54" DIA')?.shape === 'CIRCULAR' && near(parseOutfallSize('54" DIA').rise, 1.3716, 1e-9) &&
    parseOutfallSize('7\' X  5\'')?.span === 7 * 0.3048 && parseOutfallSize('3BL 7\' 4" X 7\' 4"')?.barrels === 3 && parseOutfallSize('4\' X 2\' 4" EGG')?.shape === 'EGG' &&
    parseOutfallSize('12" DIA FLAP')?.flap === true && parseOutfallSize('18" SQUARE')?.shape === 'RECT_CLOSED');
  check('706 of_size parser: unreadable forms are null', ['76x48', '24', '4 pipes of 10"', '30\' CANAL', '72BL 7\'6" X 2\'5"', 'UNKNOWN', null, ''].every(t => parseOutfallSize(t) === null));
}

// ---- direction: a rising placeholder invert must not cut a main; a culvert head at an endwall takes water
{
  const P = (x0, x1, upInv, dnInv, D = 0.9) => ({ line: [ll(x0, 100), ll(x1, 100)], h: D, upInv, dnInv });
  const pts = [P(20, 60, 8.0, 7.8), P(60, 100, 7.8, 9.5), P(100, 140, 9.5, 7.4), P(140, 180, 7.4, 7.2)]; // the second rises to a placeholder at x = 100
  const end = { lon: ll(180, 100)[0], lat: ll(180, 100)[1] };
  const net = realNetwork(g, f, pts, sim, { outfalls: [end] }), real = net.pipes.filter(p => p.real);
  const on = (x) => net.nodes.findIndex(n => Math.abs(n.p[0] - x) < 1.5);
  check('a rising placeholder does not stop the main: one way out, at the endwall', net.nodes.filter(n => n.outfall && !n.edge).length === 1 && net.stats.openEnds === 0 && net.stats.restoredPipes === 1, JSON.stringify({ restored: net.stats.restoredPipes, openEnds: net.stats.openEnds }));
  const hump = real.find(p => p.from === on(60)), next = real.find(p => p.from === on(100));
  check('the pipe keeps its drawn direction and the hump comes out', hump && hump.to === on(100) && next && next.to === on(140) && net.nodes[on(100)].invert < 7.8, `invert at the hump ${net.nodes[on(100)].invert?.toFixed(2)} m`);

  const alone = realNetwork(g, f, [{ line: [ll(40, 60), ll(90, 60)], h: 0.6, upInv: 7.0, dnInv: 7.6 }], sim, {});
  check('a lone pipe with rising inverts is still taken as drawn backwards', alone.stats.restoredPipes === 0 && alone.pipes.filter(p => p.real)[0].from === alone.nodes.findIndex(n => Math.abs(n.p[0] - 90) < 1.5));

  const head = ll(40, 40), inl = ll(120, 44);
  const box = realNetwork(g, f, [{ line: [head, ll(100, 40)], h: 1.2, w: 1.5, shape: 'RECT_CLOSED', barrels: 2, upInv: 8.5, dnInv: 8.2 }, { line: [ll(100, 40), ll(190, 40)], h: 1.2, upInv: 8.2, dnInv: 7.8 }], sim,
    { realInlets: [{ lon: inl[0], lat: inl[1] }], outfalls: [{ lon: head[0], lat: head[1] }, { lon: ll(190, 40)[0], lat: ll(190, 40)[1] }] });
  const at = box.inlets.find(e => box.nodes[e.node].name === 'J' + box.nodes.findIndex(n => Math.abs(n.p[0] - 40) < 1.5));
  check('a pipe head at an endwall with no grate takes water through its barrels', box.stats.culvertEntrances === 1 && at?.grates === 1 && at.crest === 0 && near(at.parts[0][1].inletArea, 3.6, 1e-6) && near(at.parts[0][1].inletPerim, 3, 1e-6), JSON.stringify(at?.parts));
  const lid = realNetwork(g, f, [{ line: [head, ll(100, 40)], h: 1.2, upInv: 8.5, dnInv: 8.2 }], sim, { realInlets: [{ lon: inl[0], lat: inl[1] }] });
  check('without an endwall the head stays a closed manhole', lid.stats.culvertEntrances === 0);
  // a small pipe draining into the endwall's node: closed by default (Charlotte's twin box below Edwards Branch), open
  // only where the run lists the head (openHeads), and a listed point with no head near it changes nothing
  const feeder = [{ line: [ll(40, 60), head], h: 0.38, upInv: 9.0, dnInv: 8.8 }, { line: [head, ll(100, 40)], h: 1.2, w: 1.5, shape: 'RECT_CLOSED', barrels: 2, upInv: 8.5, dnInv: 8.2 }, { line: [ll(100, 40), ll(190, 40)], h: 1.2, upInv: 8.2, dnInv: 7.8 }];
  const fo = { realInlets: [{ lon: inl[0], lat: inl[1] }], outfalls: [{ lon: head[0], lat: head[1] }, { lon: ll(190, 40)[0], lat: ll(190, 40)[1] }] };
  const shut = realNetwork(g, f, feeder, sim, fo), opened = realNetwork(g, f, feeder, sim, { ...fo, openHeads: [{ lon: head[0], lat: head[1] }] }), far = realNetwork(g, f, feeder, sim, { ...fo, openHeads: [{ lon: ll(160, 160)[0], lat: ll(160, 160)[1] }] });
  check('an endwall node that a smaller pipe drains into stays closed unless its head is listed', shut.stats.culvertEntrances === 0 && opened.stats.culvertEntrances === 1 && opened.stats.openedHeads === 1 && far.stats.culvertEntrances === 0 && far.stats.openedHeads === 0, `${shut.stats.culvertEntrances} / ${opened.stats.culvertEntrances} / ${far.stats.culvertEntrances}`);
}

// ---- a culvert in two lengths under a road: surveyed only at its endwalls, with a thin cover at the entrance
{
  const surveyed = [20, 60, 100].map(x => ({ line: [ll(x, 170), ll(x + 30, 170)], h: 0.6, upInv: 9.5, dnInv: 9.4 })); // lets the layer's inverts be read as metres
  const head = ll(40, 100), mid = ll(80, 100), tail = ll(120, 100), inl = ll(120, 103), gHead = 10 + 0.01 * 40 + 0.005 * 99;
  const zUp = gHead - 0.1, zDn = 10.0, culvert = [{ line: [head, mid], h: 2.4, w: 6.7, shape: 'RECT_CLOSED', upInv: zUp, dnInv: null }, { line: [mid, tail], h: 2.4, w: 6.7, shape: 'RECT_CLOSED', upInv: null, dnInv: zDn }];
  const net = realNetwork(g, f, [...surveyed, ...culvert], sim, { realInlets: [{ lon: inl[0], lat: inl[1] }], outfalls: [{ lon: head[0], lat: head[1] }, { lon: tail[0], lat: tail[1] }] });
  const at = (x) => net.nodes.findIndex(n => Math.abs(n.p[0] - x) < 1.5 && Math.abs(n.p[1] - 100) < 1.5), up = net.pipes.find(p => p.real && p.from === at(40)), dn = net.pipes.find(p => p.real && p.to === at(120));
  check("a surveyed invert at a culvert's endwall stands with under 20 cm of cover", near(net.nodes[at(40)].invert, zUp, 1e-3), `${net.nodes[at(40)].invert?.toFixed(3)} m`);
  const pipeOnly = realNetwork(g, f, [...surveyed, ...culvert], sim, { realInlets: [{ lon: inl[0], lat: inl[1] }] }), pAt = (x) => pipeOnly.nodes.findIndex(n => Math.abs(n.p[0] - x) < 1.5 && Math.abs(n.p[1] - 100) < 1.5);
  check('without endwalls the same two pipes are read as before', pipeOnly.stats.invBridged === 0 && !near(pipeOnly.nodes[pAt(80)].invert, (zUp + zDn) / 2, 0.05), `${pipeOnly.nodes[pAt(80)].invert?.toFixed(3)} m`);
  check('the manhole between lies on the straight run between the surveyed ends', net.stats.invBridged === 1 && near(net.nodes[at(80)].invert, (zUp + zDn) / 2, 0.02), `${net.nodes[at(80)].invert?.toFixed(3)} m`);
  check('the culvert runs from its entrance to its outlet, and the entrance takes water', up?.to === at(80) && dn?.from === at(80) && net.stats.culvertEntrances === 1 && near(up.inOffset, 0, 1e-6) && near(dn.inOffset, 0, 1e-6), JSON.stringify({ entrances: net.stats.culvertEntrances }));
  const m = { size: 'H', width: 'W', shape: 'S', sizeUnits: 'in' }, rec = (S, H, W) => pipeRecords([{ kind: 'line', coords: [ll(0, 0), ll(9, 0)], props: { S, H, W } }], m)[0];
  const arch = rec('Arch', 96, 336), round = rec('Circular', 96, 96);
  check('a wide arch becomes a rectangle of its rise and area; a round pipe stays round', arch.shape === 'RECT_CLOSED' && near(arch.h, 2.4384, 1e-4) && near(arch.w, 8.5344 * Math.PI / 4, 1e-3) && round.shape === 'CIRCULAR' && round.w === null, JSON.stringify(arch));
}

// ---- an inlet near either end of a short pipe joins the nearer end (it once joined the upstream end of any pipe under 20 m)
{
  const surveyed = [20, 60, 100].map(x => ({ line: [ll(x, 170), ll(x + 30, 170)], h: 0.6, upInv: 9.5, dnInv: 9.4 }));
  const short = [{ line: [ll(40, 60), ll(55, 60)], h: 0.45, upInv: 9.6, dnInv: 9.5 }, { line: [ll(55, 60), ll(90, 60)], h: 0.45, upInv: 9.5, dnInv: 9.3 }];
  const node = (net, x) => net.nodes.findIndex(n => Math.abs(n.p[0] - x) < 1.2 && Math.abs(n.p[1] - 60) < 1.2);
  const grates = (net, x) => net.inlets.filter(e => e.node === node(net, x)).reduce((s, e) => s + e.grates, 0);
  const at = (x) => { const [lon, lat] = ll(x, 61); return { lon, lat }; };
  const dn = realNetwork(g, f, [...surveyed, ...short], sim, { realInlets: [at(49)] }), up = realNetwork(g, f, [...surveyed, ...short], sim, { realInlets: [at(46)] });
  check('an inlet 6 m from the downstream end of a 15 m pipe (9 m from the upstream end) joins the downstream end', grates(dn, 55) === 1 && grates(dn, 40) === 0, `${grates(dn, 40)} at the upstream end, ${grates(dn, 55)} at the downstream end`);
  check('…and one 6 m from the upstream end joins the upstream end', grates(up, 40) === 1 && grates(up, 55) === 0);
  const old = realNetwork(g, f, [...surveyed, ...short], sim, { realInlets: [at(49)], legacyInletReuse: true });
  check('legacyInletReuse reproduces the old attachment (for runs made before the fix)', grates(old, 40) === 1 && grates(old, 55) === 0);
}

// ---- a drawn network: manhole inverts fill pipe inverts, a placed outfall ends the network, per-pipe roughness
{
  const pts = { a: ll(40, 100), b: ll(100, 100), c: ll(160, 100), o: ll(180, 100) };
  const L = fc([
    feature('manhole', { type: 'Point', coordinates: pts.a }, { invert: 8.0 }), feature('manhole', { type: 'Point', coordinates: pts.b }, { invert: 7.6 }),
    feature('manhole', { type: 'Point', coordinates: pts.c }, { invert: 7.2 }), feature('outfall', { type: 'Point', coordinates: pts.o }, { invert: 7.0 }),
    feature('pipe', { type: 'LineString', coordinates: [pts.a, pts.b] }, { D: 0.375 }), feature('pipe', { type: 'LineString', coordinates: [pts.b, pts.c] }, { D: 0.45, n: 0.011 }),
    feature('pipe', { type: 'LineString', coordinates: [pts.c, pts.o] }, { D: 0.45, upInv: 7.2, dnInv: 7.0 }),
    feature('inlet', { type: 'Point', coordinates: ll(70, 104) }, { grates: 2 }),
  ]);
  const inp = layerInputs(L);
  check('manhole inverts fill pipe ends', inp.pipes[0].upInv === 8 && inp.pipes[0].dnInv === 7.6 && inp.pipes[1].dnInv === 7.2 && inp.inlets.length === 2);
  const net = realNetwork(g, f, inp.pipes, sim, { realInlets: inp.inlets, outfalls: inp.outfalls });
  const outs = net.nodes.filter(n => n.outfall), text = toINP(net, g, { durationS: 600 });
  check('placed outfall is the network end (free outfall, no continuation)', outs.length === 1 && net.stats.offsiteOutlets === 0 && /FREE/.test(text) && Math.abs(outs[0].invert - 7.0) < 1e-9,
    `${outs.length} outfall at ${outs[0]?.invert.toFixed(2)} m`);
  check('per-pipe Manning n reaches the .inp', /\b0\.011\b/.test(text) && net.stats.grates === 2);
  { // the pipe end with no outfall feature: in a storm sewer its water comes out there; in a combined sewer it leaves
    const LU = fc(L.features.filter(x => x.properties.type !== 'outfall')), iu = layerInputs(LU);
    const sep = realNetwork(g, f, iu.pipes, sim, { realInlets: iu.inlets }), comb = realNetwork(g, f, iu.pipes, sim, { realInlets: iu.inlets, combined: true });
    const end = (n) => n.nodes.find(x => x.outfall && !x.offsite);
    check('outfall placed by the layer returns; an unplaced pipe end returns in a storm sewer and leaves in a combined one',
      outs[0].placed && returnsHere(outs[0]) && !outs[0].openEnd && end(sep).openEnd && returnsHere(end(sep)) && sep.stats.openEnds === 1 && !end(comb).openEnd && !returnsHere(end(comb)) && comb.stats.openEnds === 0,
      `placed ${outs[0].placed}, storm ${end(sep)?.openEnd}, combined ${end(comb)?.openEnd}`);
  }
  { // debris: a half-blocked two-grate basin counts as one grate of opening; a fully blocked one exchanges nothing
    const LB = fc([...L.features.filter(x => x.properties.type !== 'inlet'), feature('inlet', { type: 'Point', coordinates: ll(70, 104) }, { grates: 2, blocked: 0.5 }),
      feature('inlet', { type: 'Point', coordinates: ll(130, 104) }, { grates: 1, blocked: 1 }), feature('culvert', { type: 'LineString', coordinates: [ll(50, 150), ll(60, 150)] }, { D: 1.0, blocked: 0.75 }),
      feature('culvert', { type: 'LineString', coordinates: [ll(50, 160), ll(60, 160)] }, { D: 1.0, blocked: 1 })]);
    const ib = layerInputs(LB), nb = realNetwork(g, f, ib.pipes, sim, { realInlets: ib.inlets, outfalls: ib.outfalls });
    const open = nb.inlets.reduce((s, x) => s + x.grates, 0), sealed = nb.inlets.filter(x => x.grates === 0 && x.real === false).length;
    check('blocked catch basins take water through their open share only', near(open, 1, 1e-9) && ib.inlets.length === 3, `${open} grates of opening from 3 grates`);
    check('a blocked culvert flows as a smaller barrel; a fully blocked one is left out', ib.culverts.length === 1 && near(ib.culverts[0].D, 0.5, 1e-9), `D ${ib.culverts[0]?.D}`);
    void sealed;
  }
  { // crest: a drawn inlet's crest reaches its exchange point; one left blank waits for the area's setting (null)
    const LC = fc([...L.features.filter(x => x.properties.type !== 'inlet'), feature('inlet', { type: 'Point', coordinates: ll(70, 104) }, { grates: 1, crest: 0.05 }),
      feature('inlet', { type: 'Point', coordinates: ll(130, 104) }, { grates: 1 }), feature('inlet', { type: 'Point', coordinates: ll(100, 104) }, { grates: 1, crest: -0.2 })]);
    const ic = layerInputs(LC), nc = realNetwork(g, f, ic.pipes, sim, { realInlets: ic.inlets, outfalls: ic.outfalls });
    const crests = nc.inlets.filter(x => x.grates > 0).map(x => x.crest ?? null).sort();
    check('a drawn inlet carries its crest to the coupler; blank stays unset; a negative one is level with the street',
      ic.inlets.map(x => x.crest).join() === '0.05,,0' && crests.includes(0.05) && crests.includes(0) && crests.includes(null), JSON.stringify(crests));
  }

  // ---- storage: capacity from the footprint, joined to the nearest manhole, a SWMM storage unit that fills and drains
  const box = [ll(95, 110), ll(115, 110), ll(115, 130), ll(95, 130), ll(95, 110)];
  const L2 = fc([...L.features, feature('storage', { type: 'Polygon', coordinates: [box] }, { depth: 1.5, voids: 0.95, connD: 0.3 })]);
  const in2 = layerInputs(L2), net2 = realNetwork(g, f, in2.pipes, sim, { realInlets: in2.inlets, outfalls: in2.outfalls });
  const { attached } = attachStorage(net2, in2.storage, g, f), S = net2.nodes.find(n => n.storage), link = net2.pipes.at(-1);
  check('storage joins the nearest manhole with a connection pipe', attached.length === 1 && S && net2.nodes[link.from].name === attached[0].to && link.D === 0.3 &&
    near(S.storageArea * S.depth, in2.storage[0].volume, 1e-6), `${attached[0]?.volume.toFixed(1)} m³ to ${attached[0]?.to}, ${attached[0]?.dist.toFixed(1)} m away`);
  const text2 = toINP(net2, g, { durationS: 7200, routingStep: 1 });
  check('storage unit written as SWMM STORAGE', /\[STORAGE\][\s\S]*\nS0\s/.test(text2));
  // inflow at the upstream manhole beyond what the outfall pipe takes: the tank should take water and give it back
  try {
    const sw = await loadSWMM(); sw.open(text2);
    const iA = sw.index('NODE', net2.nodes[0].name), iS = sw.index('NODE', 'S0'), iO = sw.index('NODE', outs[0] ? net2.nodes.find(n => n.outfall).name : 'O0');
    let maxVol = 0, t = 0;
    for (; t < 1800; t += 10) { sw.setLatFlow(iA, 0.6); sw.stepTo(t + 10); maxVol = Math.max(maxVol, sw.node('VOLUME', iS)); }
    for (; t < 7200; t += 10) { sw.setLatFlow(iA, 0); sw.stepTo(t + 10); }
    const endVol = sw.node('VOLUME', iS), rpt = sw.finish(), cont = SWMM.continuity(rpt);
    check('storage fills in the storm and drains back after', maxVol > 5 && endVol < 0.3 * maxVol && Math.abs(cont.errorPct) < 1,
      `peak ${maxVol.toFixed(1)} m³ stored, ${endVol.toFixed(1)} m³ at 2 h, continuity ${cont.errorPct.toFixed(2)} %`);
    void iO;
  } catch (e) { check('storage SWMM run', false, e.message); }
}

// ---- import: shapefile + dbf (inches, feet), zip (stored and deflated), geometry → type
{
  // a 2-record PolyLineZ shapefile and its dbf
  const lines = [[[0, 0], [10, 0]], [[10, 0], [10, 20]]], recLen = 4 + 32 + 8 + 4 + 2 * 16 + 16 + 16 + 16 + 16;
  const shp = new DataView(new ArrayBuffer(100 + lines.length * (8 + recLen)));
  shp.setInt32(0, 9994, false); shp.setInt32(24, shp.byteLength / 2, false); shp.setInt32(28, 1000, true); shp.setInt32(32, 13, true);
  let o = 100;
  lines.forEach((l, i) => {
    shp.setInt32(o, i + 1, false); shp.setInt32(o + 4, recLen / 2, false); const r = o + 8;
    shp.setInt32(r, 13, true); shp.setInt32(r + 36, 1, true); shp.setInt32(r + 40, 2, true); shp.setInt32(r + 44, 0, true);
    l.forEach((p, k) => { shp.setFloat64(r + 48 + 16 * k, p[0], true); shp.setFloat64(r + 56 + 16 * k, p[1], true); });
    o += 8 + recLen;
  });
  const fields = [['DIA_HGT', 'N', 8], ['US_INV', 'N', 10], ['DS_INV', 'N', 10]], rlen = 1 + 28, hlen = 32 + 32 * fields.length + 1;
  const dbf = new Uint8Array(hlen + 2 * rlen + 1), dv = new DataView(dbf.buffer); dbf[0] = 3; dv.setUint32(4, 2, true); dv.setUint16(8, hlen, true); dv.setUint16(10, rlen, true);
  fields.forEach(([n, t, w], i) => { for (let k = 0; k < n.length; k++) dbf[32 + 32 * i + k] = n.charCodeAt(k); dbf[32 + 32 * i + 11] = t.charCodeAt(0); dbf[32 + 32 * i + 16] = w; });
  dbf[hlen - 1] = 0x0d;
  [[24, 30.5, 30.0], [18, 31.5, 30.5]].forEach((row, i) => { let p = hlen + i * rlen; dbf[p++] = 0x20; row.forEach((v, k) => { const s = String(v).padStart(fields[k][2]); for (const ch of s) dbf[p++] = ch.charCodeAt(0); }); });
  const geo = parseShp(shp.buffer), rows = parseDbf(dbf.buffer);
  check('shapefile PolyLineZ and dbf attributes', geo.length === 2 && geo[1].kind === 'line' && geo[1].coords[1][1] === 20 && rows[0].DIA_HGT === 24 && rows[1].US_INV === 31.5, JSON.stringify(rows));
  const items = geo.map((gm, i) => ({ name: 'storm_mains', kind: gm.kind, coords: gm.coords.map(([x, y]) => ll(x, y)), props: rows[i] }));
  const { features } = toLayer(items, { elevUnits: 'ft', detectPipeFields });
  check('import: sizes in inches, inverts in feet → metres', features.every(x => x.properties.type === 'pipe') && near(features[0].properties.D, 0.6096, 1e-9) &&
    near(features[1].properties.upInv, 31.5 * 0.3048, 1e-9), `${features[0].properties.D} m, up invert ${features[1].properties.upInv.toFixed(3)} m`);
  const pts = toLayer([{ name: 'Outfalls_2024', kind: 'point', coords: ll(5, 5), props: { INVERT: 25 } }, { name: 'catch_basins', kind: 'point', coords: ll(6, 6), props: {} }], { elevUnits: 'ft', detectPipeFields }).features;
  check('import: type guessed from file name', pts[0].properties.type === 'outfall' && near(pts[0].properties.invert, 7.62, 1e-9) && pts[1].properties.type === 'inlet');

  const enc = new TextEncoder(), text = enc.encode('{"type":"FeatureCollection","features":[]}'.repeat(20));
  const stored = await unzip(await zip([{ name: 'a/b.geojson', data: text }]).arrayBuffer());
  const def = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  const name = enc.encode('c.dbf'), z8 = new DataView(new ArrayBuffer(30 + name.length + def.length + 46 + name.length + 22)), u8 = new Uint8Array(z8.buffer);
  z8.setUint32(0, 0x04034b50, true); z8.setUint16(8, 8, true); z8.setUint32(14, crc32(text), true); z8.setUint32(18, def.length, true); z8.setUint32(22, text.length, true); z8.setUint16(26, name.length, true);
  u8.set(name, 30); u8.set(def, 30 + name.length); const c0 = 30 + name.length + def.length;
  z8.setUint32(c0, 0x02014b50, true); z8.setUint16(c0 + 10, 8, true); z8.setUint32(c0 + 20, def.length, true); z8.setUint32(c0 + 24, text.length, true); z8.setUint16(c0 + 28, name.length, true); u8.set(name, c0 + 46);
  const e0 = c0 + 46 + name.length; z8.setUint32(e0, 0x06054b50, true); z8.setUint16(e0 + 8, 1, true); z8.setUint16(e0 + 10, 1, true); z8.setUint32(e0 + 12, 46 + name.length, true); z8.setUint32(e0 + 16, c0, true);
  const deflated = await unzip(z8.buffer);
  check('zip: stored and deflated entries', stored[0][0] === 'a/b.geojson' && new Uint8Array(stored[0][1]).length === text.length &&
    deflated[0][0] === 'c.dbf' && new TextDecoder().decode(deflated[0][1]) === new TextDecoder().decode(text), `${def.length} B deflated → ${text.length} B`);
}

{ // Core EXP-2026-705: drawing one inlet must not drop the city's basins when infraAddInlets is on
  const { pickInlets } = await import('../src/infra.js');
  const city = [{ lon: -73.80, lat: 40.59 }, { lon: -73.801, lat: 40.591 }, { lon: -73.802, lat: 40.592 }], drawn = [{ lon: -73.8000001, lat: 40.5900001, open: 0.5 }, { lon: -73.81, lat: 40.60 }];
  const off = pickInlets(drawn, null, city), on = pickInlets(drawn, null, city, { add: true }), none = pickInlets(null, null, city, { add: true });
  check('pickInlets off: a drawn inlet replaces the whole city set (as before)', off.inlets === drawn && off.source === 'layer', `${off.inlets.length} inlets`);
  check('pickInlets add: city basins kept, drawn ones added, the one redrawn on a city grate stands in for it', on.inlets.length === 4 && on.replaced === 1 && on.source === 'layer+utility' && on.inlets.some(g => g.open === 0.5), `${on.inlets.length} inlets, ${on.replaced} replaced`);
  check('pickInlets: nothing drawn gives the city set unchanged, on or off', none.inlets === city && pickInlets(null, null, city).inlets === city);
}

console.log(fails ? `\n${fails} FAILED` : '\nall infrastructure tests passed');
process.exit(fails ? 1 : 0);
