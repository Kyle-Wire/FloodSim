// EXP-2026-134 (T2, cloud SwiftShader): where does a sized fill spend its submits while a wet front advances up a dry reach?
// A synthetic 2 m channel + floodplain (c7 harness grid, steeper bed so the upstream half starts dry), constant inflow, warmUp's
// 2 s window loop with fillBatchK. Per window: K asked, advance() submits (GPUSolver.submits), steps, dtAvg before/after.
// Counts are logic (same on any GPU); wall times here are SwiftShader's and say nothing about THE-COW's latency.
const { fillBatchK } = await import('/src/steady.js');
const dev = await H.device(), nx = 150, ny = 60, dx = 2, slope = Number(globalThis.SLOPE ?? 0.01), q = Number(globalThis.Q ?? 25), T = Number(globalThis.T ?? 1200);
const z = new Float32Array(nx * ny), n = new Float32Array(nx * ny), j0 = (ny >> 1) - 5, j1 = j0 + 9;
for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, ch = j >= j0 && j <= j1;
  z[k] = 10 + slope * (nx - i) * dx + (ch ? -3 : 0.002 * Math.abs(j - (ny >> 1)) * dx); n[k] = ch ? 0.035 : 0.06; }
const entry = [], stage = []; for (let j = j0; j <= j1; j++) { entry.push(j * nx + 1); stage.push(j * nx + nx - 1); }
const G = { nx, ny, dx, z, n, entry, stage, stageLevel: 10 + slope * dx - 3 + 2.0 };
const arm = async (sized) => {
  const r = H.build(dev, G, q), { s, hub } = r, rows = []; let w0 = performance.now();
  while (s.t < T - 1e-6) {
    const tg = Math.min(T, hub.tNext), K = sized ? fillBatchK(tg - s.t, s.dtAvg) : 64, sub0 = s.submits, st0 = s.steps, d0 = s.dtAvg, c0 = performance.now();
    await s.advance(tg, K); const adv = performance.now() - c0;
    if (s.t >= hub.tNext - 1e-6) await hub.exchange();
    rows.push([+s.t.toFixed(1), K, s.submits - sub0, s.steps - st0, +(d0 || 0).toFixed(4), +(s.dtAvg || 0).toFixed(4), +adv.toFixed(1)]);
  }
  const st = await s.readState(); let wet = 0; for (const v of st.h) if (v > 0.01) wet++;
  const sum = (i) => rows.reduce((a, r) => a + r[i], 0), multi = rows.filter(r => r[2] > 1);
  const out = { sized, windows: rows.length, submits: sum(2), steps: sum(3), kAsked: sum(1), windowsWithMultiSubmit: multi.length, maxSubmits: Math.max(...rows.map(r => r[2])),
    wallMs: Math.round(performance.now() - w0), wetCells: wet, firstRows: rows.slice(0, 15), worstRows: [...rows].sort((a, b) => b[2] - a[2]).slice(0, 10),
    byMinute: Array.from({ length: Math.ceil(T / 60) }, (_, m) => { const rs = rows.filter(r => r[0] > m * 60 && r[0] <= (m + 1) * 60); return [m + 1, rs.reduce((a, r) => a + r[2], 0), rs.reduce((a, r) => a + r[3], 0)]; }) };
  s.destroy(); return out; };
return { nx, ny, dx, slope, q, T, k64: await arm(false), sized: await arm(true) };
