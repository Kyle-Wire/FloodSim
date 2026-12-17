// EXP-2026-126 (A1): 1800 s of fill at 150 m3/s on a 150 x 60 grid at 2 m, K = 64 vs sized (fillBatchK); every solver buffer
// compared byte for byte after (DT apart: its clock compared, its step counter differs by design).
const dev = await H.device(), G = H.grid({ nx: 150, ny: 60 }), T = 1800, res = { T, nx: G.nx, ny: G.ny, dx: G.dx, q: 150 };
const arm = async (sized) => { const r = H.build(dev, G, 150), w = performance.now(); await H.fillTo(r, T, sized);
  const sn = await H.snap(r.s), st = await r.s.readState(); const dt = new Float32Array(sn.DT.buffer, 0, 4);
  let wet = 0, fp = 0; for (let k = 0; k < st.h.length; k++) if (st.h[k] > 0.01) { wet++; if (G.n[k] > 0.05) fp++; }
  const out = { sized, ...r.count, wallMs: Math.round(performance.now() - w), t: dt[1], lastDt: dt[0], stepCounter: dt[3], dtAvg: r.s.dtAvg, wetCells: wet, wetFloodplainCells: fp,
    inflowM3: r.links.totals.volume, mass: st.mass, solverVol: { ...r.s.vol } };
  r.s.destroy(); return { out, sn }; };
const a = await arm(false), b = await arm(true);
res.k64 = a.out; res.sized = b.out; res.bufferDiffs = H.diff(a.sn, b.sn); res.clockEqual = a.out.t === b.out.t;
res.booksEqual = JSON.stringify(a.out.mass) === JSON.stringify(b.out.mass) && a.out.inflowM3 === b.out.inflowM3 && JSON.stringify(a.out.solverVol) === JSON.stringify(b.out.solverVol);
res.buffersCompared = Object.keys(a.sn).filter(k => k !== 'DT');
res.identical = Object.keys(res.bufferDiffs).length === 0 && res.clockEqual && res.booksEqual;
res.dispatchRatio = a.out.dispatched / b.out.dispatched;
res.pass = res.identical && res.dispatchRatio >= 3;
return res;
