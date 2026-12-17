// EXP-2026-128 (component): a fill + steps run stopped at a quantum, copied into a checkpoint (packed and unpacked, as the app
// writes it), rebuilt fresh from the same settings without its fill (start levels, as a { resume: true } run), the copy put back,
// run on to the end: compared byte for byte with the run never stopped. Same grid and flows as EXP-126 A1, sized K throughout.
const dev = await H.device(), G = H.grid({ nx: 150, ny: 60 }), CK = H.CK;
const T1 = 600, T2 = 1200, Tstop = 900, flow = (t) => t < T1 ? 150 : 60; // fill at 150, then a step down to 60 m3/s
const mk = () => { const r = H.build(dev, G, 150); r.links.entries[0].flow = flow; return r; };
const A = mk(); await H.fillTo(A, T2, true); const snA = await H.snap(A.s), stA = await A.s.readState();
const B = mk(); await H.fillTo(B, Tstop, true);
const parts = await CK.unpack(await CK.pack({ meta: { t: B.s.t }, ...Object.fromEntries(Object.entries(await CK.gpuSnapshot(B.s)).map(([k, v]) => ['gpu:' + k, v])),
  ...CK.stateParts('solver', CK.solverState(B.s)), ...CK.stateParts('run', CK.captureState({ links: B.links, hub: B.hub }, { skip: new Set(['solver', 'entries']) })) }));
B.s.destroy();
const C = H.build(dev, G, 0); C.links.entries[0].flow = flow; // fresh: start levels, no fill, a different flow function at build
CK.gpuRestore(C.s, Object.fromEntries(Object.keys(parts).filter(k => k.startsWith('gpu:')).map(k => [k.slice(4), new Uint8Array(parts[k].buffer, parts[k].byteOffset, parts[k].byteLength)])));
const sv = CK.partsState('solver', parts); CK.applyState(C.s, sv.tree, sv.blobs);
const rv = CK.partsState('run', parts); CK.applyState({ links: C.links, hub: C.hub }, rv.tree, rv.blobs);
const resumedAt = C.s.t; await H.fillTo(C, T2, true); const snC = await H.snap(C.s), stC = await C.s.readState();
const d = H.diff(snA, snC, new Set()), dPass = Object.keys(d).filter(k => k !== "TL"), dtA = new Float32Array(snA.DT.buffer, 0, 4), dtC = new Float32Array(snC.DT.buffer, 0, 4);
const books = (r, st) => JSON.stringify({ mass: st.mass, vol: r.s.vol, acc: r.s.acc, inflow: r.links.totals.volume, tNext: r.hub.tNext, steps: r.s.steps });
return { T1, T2, Tstop, resumedAt, bufferDiffs: d, dtA: [...dtA], dtC: [...dtC], booksA: books(A, stA), booksC: books(C, stC),
  identical: Object.keys(d).length === 0 && books(A, stA) === books(C, stC), passA1: dPass.length === 0 && books(A, stA) === books(C, stC) && dtA[1] === dtC[1], buffers: Object.keys(snA) };
