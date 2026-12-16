// EXP-2026-607 reference (written fresh; imports nothing from src/): 1D zero-inertia (diffusive-wave) sheet flow on a
// horizontal Manning bed, fed at x = 0 by a reservoir held at depth h0. q = -(h^(5/3)/n) sign(S) |S|^(1/2), S = dh/dx.
// Backward Euler, Picard-linearised (q = -K dh/dx, K = h_up^(5/3) / (n sqrt(max|S|, Smin))), Thomas solve.
//   node benchmarks/slr/sandbox/refs/zeroinertia.mjs [--h0 0.09] [--n 0.035] [--dx 0.1] [--dt 0.5] [--L 80] [--wet 0.01]
const a = process.argv.slice(2), o = (k, d) => (a.includes('--' + k) ? +a[a.indexOf('--' + k) + 1] : d);
const h0 = o('h0', 0.09), n = o('n', 0.035), dx = o('dx', 0.1), dt = o('dt', 0.5), L = o('L', 80), wet = o('wet', 0.01);
const N = Math.round(L / dx), Smin = 1e-10, hmin = 1e-9, times = [60, 300, 600, 1800, 3600, 7200];
let h = new Float64Array(N); // cell i centre at (i + 0.5) dx; reservoir face at x = 0 (ghost cell at depth h0)
const front = () => { for (let i = N - 1; i >= 0; i--) if (h[i] > wet) { const hn = i + 1 < N ? h[i + 1] : 0; return (i + 0.5 + (h[i] - wet) / Math.max(1e-12, h[i] - hn)) * dx; } return 0; };
const K = (hl, hr) => { const S = Math.abs(hr - hl) / dx, hu = Math.max(hl, hr); return hu > hmin ? Math.pow(hu, 5 / 3) / (n * Math.sqrt(Math.max(S, Smin))) : 0; };
let t = 0, out = [];
const A = new Float64Array(N), B = new Float64Array(N), C = new Float64Array(N), R = new Float64Array(N), cp = new Float64Array(N), dp = new Float64Array(N);
for (const T of times) {
  while (t < T - 1e-9) {
    const old = h.slice(); let it = h.slice();
    for (let p = 0; p < 8; p++) {
      for (let i = 0; i < N; i++) {
        const kw = i === 0 ? K(h0, it[0]) / (0.5 * dx) * dx : K(it[i - 1], it[i]), ke = i < N - 1 ? K(it[i], it[i + 1]) : 0;
        const cw = dt * (i === 0 ? K(h0, it[0]) / (0.5 * dx) : kw / dx) / dx, ce = dt * ke / dx / dx;
        A[i] = i === 0 ? 0 : -cw; C[i] = -ce; B[i] = 1 + cw + ce; R[i] = old[i] + (i === 0 ? cw * h0 : 0);
      }
      cp[0] = C[0] / B[0]; dp[0] = R[0] / B[0];
      for (let i = 1; i < N; i++) { const m = B[i] - A[i] * cp[i - 1]; cp[i] = C[i] / m; dp[i] = (R[i] - A[i] * dp[i - 1]) / m; }
      const nw = new Float64Array(N); nw[N - 1] = dp[N - 1]; for (let i = N - 2; i >= 0; i--) nw[i] = dp[i] - cp[i] * nw[i + 1];
      for (let i = 0; i < N; i++) nw[i] = Math.max(0, nw[i]);
      it = nw;
    }
    h = it; t += dt;
  }
  let V = 0; for (let i = 0; i < N; i++) V += h[i] * dx;
  out.push({ t: T, front: +front().toFixed(3), volPerWidth: +V.toFixed(4) });
}
console.log(JSON.stringify({ ref: 'zero-inertia 1D', h0, n, dx, dt, out }));
