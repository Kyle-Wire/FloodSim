// FloodSim/EXP-2026-144 A4 export, as used 19 Dec: copies from that page the warm-up solver's own z (bed), mask (with entry
// closures), sink, stage cells (outlet + held side), the inflow links' cells and the run's control lines to <out>/app-*.
// export_a4.py then cuts the edge band. No level read.
import fs from 'fs';
const list = await (await fetch(`http://127.0.0.1:${process.env.PORT || 52022}/json`)).json();
const t = list.find(x => x.type === 'page' && x.url.includes('map.html')); const ws = new WebSocket(t.webSocketDebuggerUrl, { maxPayload: 1 << 30 });
await new Promise(r => ws.onopen = r); let id = 0; const pend = new Map(); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
const ev = (e) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method: 'Runtime.evaluate', params: { expression: e, returnByValue: true, awaitPromise: true } })); }).then(d => { if (d.result?.exceptionDetails) throw new Error(JSON.stringify(d.result.exceptionDetails).slice(0, 400)); return d.result.result.value; });
const out = process.argv[2];
const meta = await ev(`(() => { const s = window.__a4.s, L = window.__a4.links, F = window.__floodsim, r = F.run, c = r.c, fine = F.model.fine, nx = s.nx, ny = s.ny;
  const at = (i, j) => s.STGh[s.idx(i, j)] === 1, st = [];
  for (let i = 0; i < nx; i++) { if (at(i, -1)) st.push(i); if (at(i, ny)) st.push((ny - 1) * nx + i); }
  for (let j = 0; j < ny; j++) { if (at(-1, j)) st.push(j * nx); if (at(nx, j)) st.push(j * nx + nx - 1); }
  const stage = [...new Set(st)].sort((a, b) => a - b), oc = r.outlet ? [...r.outlet.cells] : [], os = new Set(oc);
  const z = new Float32Array(nx * ny), mask = new Uint8Array(nx * ny), sink = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const q = s.idx(i, j), k = j * nx + i; z[k] = s.zh[q] + s.zref; mask[k] = s.Sh[q * 4 + 2] ? 1 : 0; sink[k] = s.sinkC[q]; }
  const enc = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let x = ''; for (let i = 0; i < u.length; i += 0x8000) x += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(x); };
  window.__a4.bin = { z: enc(z), mask: enc(mask), sink: enc(sink), inside: c.inside ? enc(Uint8Array.from(c.inside)) : null };
  return { nx, ny, cellM: s.dx, solverSameAsRunSetup: 'the warm-up (fill) solver: built by the same edgeEntries / outlet / heldSide calls as the run', fine: { x0: fine.x0, y1: fine.y1, zone: fine.zone, epsg: fine.epsg, dx: fine.dx, nx: fine.nx, ny: fine.ny },
    stageCells: stage, outlet: { side: r.outlet?.side ?? null, cells: oc }, heldSide: document.getElementById('heldSide')?.value || null, heldSideCells: stage.filter(k => !os.has(k)),
    inflows: L.entries.map(e => ({ name: e.name ?? null, label: e.label ?? null, scale: e.fillScale ?? e.scale ?? null, edgeWidthM: e.edgeWidth ?? null, cells: [...e.cells] })), inletsInSolver: s.nInlets,
    lines: { defs: (r.lines?.defs ?? []).map(d => ({ id: d.id, name: d.name, ends: d.ends, faces: d.faces })), faces: (r.lines?.faces ?? []).map(q => ({ i: q.i, j: q.j, axis: q.axis, line: q.line, sign: q.sign })) } }; })()`);
fs.writeFileSync(`${out}/app-meta.json`, JSON.stringify(meta));
for (const n of ['z', 'mask', 'sink', 'inside']) { const len = await ev(`window.__a4.bin.${n}?.length ?? 0`); if (!len) { console.log(n, "none"); continue; } let b = ""; for (let o = 0; o < len; o += 2000000) b += await ev(`window.__a4.bin.${n}.slice(${o}, ${o + 2000000})`); const buf = Buffer.from(b, 'base64'); fs.writeFileSync(`${out}/app-${n}.bin`, buf); fs.writeFileSync(`${out}/app-${n}.type`, n === 'z' ? 'Float32Array' : 'Uint8Array'); console.log(n, buf.length); }
console.log(JSON.stringify({ nx: meta.nx, ny: meta.ny, cellM: meta.cellM, stage: meta.stageCells.length, outlet: meta.outlet.cells.length, held: meta.heldSideCells.length, inflows: meta.inflows.map(e => [e.name, e.cells.length, e.edgeWidthM]), inlets: meta.inletsInSolver, lines: meta.lines.defs.map(d => [d.name, d.faces?.length ?? d.faces]), faces: meta.lines.faces.length }));
process.exit(0);
