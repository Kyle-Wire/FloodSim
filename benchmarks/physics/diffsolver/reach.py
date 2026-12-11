"""Differentiable-solver sandbox (10 Dec 2026; Kyle chose it). Can backpropagation THROUGH a hydraulic solver recover a
riverbed from gauge readings? Written fresh in JAX; a made-up 1-D reach with a known answer, before anything touches
FloodSim's real solvers.

Solver: steady 1-D gradually varied flow, rectangular channel, standard step (energy equation) from a normal-depth
downstream edge, Newton iterations unrolled so JAX can differentiate every cell's water level with respect to every
cell's bed height and the Manning n.

The truth: 2 km reach, 20 m cells, 25 m wide, n = 0.035, slope 0.001, plus a riffle (+0.7 m) and a pool (-0.9 m)
inside the gauged reach. What we 'know' (like lidar's flat-water trench): a straight bed 0.8 m too high and n = 0.05.
Data: water level at 3 gauges (x = 500, 1000, 1500 m) for 4 flows (10, 30, 80, 150 m3/s), noise 2 cm.

Two fits:
  knobs     the usual way: one bed offset + one n, by grid search (what the fast loop does with switches)
  gradient  every cell's bed (100 values) + n, by Adam on the gradient, with a smoothness penalty

CASE 2 (added after case 1 FAILED; rule written before case 2 ran): same, but the fit also sees a water-surface
profile along the reach (every 100 m, 10 cm noise, at 30 and 150 m3/s), as NASA's SWOT satellite or surveyed high-water
marks would give. Case 2 PASSES if the gradient fit's bed error in the gauged reach is <= 0.20 m and below the knobs
fit's, and its held-out gauge miss over all flows is no worse than the knobs fit's.

PASS RULE case 1 (one line, written before running): on a HELD-OUT gauge (x = 1250 m) and HELD-OUT flow (110 m3/s), the
gradient fit's water-level miss is at least 30 % smaller than the knobs fit's, and its bed error inside the gauged
reach (500-1500 m) is smaller too.
"""
import json, sys
from pathlib import Path
import numpy as np, jax, jax.numpy as jnp
jax.config.update("jax_enable_x64", True)
g, W, DX, NC = 9.81, 25.0, 20.0, 100
x = np.arange(NC) * DX

def profile(bed, n, Q, iters=12):
    """Water depth at every cell for steady flow Q; bed[0] upstream, bed[-1] downstream."""
    S0 = jnp.maximum((bed[-2] - bed[-1]) / DX, 1e-5)
    hn = (Q * n / (W * jnp.sqrt(S0))) ** 0.6  # wide-channel normal depth
    hc = (Q ** 2 / (g * W ** 2)) ** (1 / 3)
    def sf(h): R = W * h / (W + 2 * h); V = Q / (W * h); return (n * V) ** 2 / R ** (4 / 3)
    def E(h, z): return z + h + (Q / (W * h)) ** 2 / (2 * g)
    def step(h_dn, i):
        z_up, z_dn = bed[i - 1], bed[i]
        target = E(h_dn, z_dn)
        def f(h): return E(h, z_up) - target - DX * 0.5 * (sf(h) + sf(h_dn))
        h = jnp.maximum(h_dn + z_dn - z_up, hc * 1.05)
        for _ in range(iters):
            df = jax.grad(f)(h); h = h - f(h) / df; h = jnp.maximum(h, hc * 1.02)
        return h, h
    idx = jnp.arange(NC - 1, 0, -1)
    _, hs = jax.lax.scan(step, jnp.maximum(hn, hc * 1.05), idx)
    return jnp.concatenate([hs[::-1], jnp.array([jnp.maximum(hn, hc * 1.05)])])

@jax.jit
def wse(bed, n, Q): return bed + profile(bed, n, Q)

def truth_bed():
    b = 100 - 0.001 * x
    b = b + 0.7 * np.exp(-((x - 800) / 80) ** 2) - 0.9 * np.exp(-((x - 1150) / 120) ** 2)
    return b

GAUGES, HELD_G = [25, 50, 75], 62  # cells at 500, 1000, 1500 m; 1250 m held out
FLOWS, HELD_Q = [10.0, 30.0, 80.0, 150.0], 110.0

PROFILE, PROFILE_Q = list(range(0, NC, 5)), [30.0, 150.0]

def main(out, case=1):
    rng = np.random.default_rng(3)
    tb = jnp.array(truth_bed()); tn = 0.035
    obs = {Q: np.array(wse(tb, tn, Q))[GAUGES] + rng.normal(0, 0.02, 3) for Q in FLOWS}
    prof = {Q: np.array(wse(tb, tn, Q))[PROFILE] + rng.normal(0, 0.10, len(PROFILE)) for Q in PROFILE_Q}
    pi = jnp.array(PROFILE)
    known = jnp.array(100 - 0.001 * x + 0.8)  # lidar-like straight bed, 0.8 m too high
    # knobs: offset + n grid
    OFFS, NS = jnp.linspace(-2.0, 0.5, 51), jnp.linspace(0.02, 0.07, 26)
    gi = jnp.array(GAUGES)
    def sse(o, n):
        s = sum(jnp.sum((wse(known + o, n, Q)[gi] - obs[Q]) ** 2) for Q in FLOWS)
        if case == 2: s = s + sum(jnp.sum(((wse(known + o, n, Q)[pi] - prof[Q]) / 5) ** 2) for Q in PROFILE_Q)
        return s
    S = jax.jit(jax.vmap(jax.vmap(sse, (None, 0)), (0, None)))(OFFS, NS)
    i, j = np.unravel_index(int(jnp.argmin(S)), S.shape); off, nk = float(OFFS[i]), float(NS[j]); bed_k = known + off
    # gradient: every cell + log n
    def loss(p):
        bed = known + p["d"]; n = jnp.exp(p["ln"])
        r = jnp.concatenate([wse(bed, n, Q)[jnp.array(GAUGES)] - obs[Q] for Q in FLOWS])
        if case == 2: r = jnp.concatenate([r] + [(wse(bed, n, Q)[pi] - prof[Q]) / 5 for Q in PROFILE_Q])
        smooth = jnp.sum(jnp.diff(p["d"], 2) ** 2)
        return jnp.mean(r ** 2) + 0.5 * smooth
    p = {"d": jnp.zeros(NC), "ln": jnp.log(0.05)}
    vg = jax.jit(jax.value_and_grad(loss))
    m = jax.tree_util.tree_map(jnp.zeros_like, p); v = jax.tree_util.tree_map(jnp.zeros_like, p)
    lr, b1, b2 = 0.02, 0.9, 0.999; hist = []
    for t in range(1, 2001):
        L, gr = vg(p); hist.append(float(L))
        m = jax.tree_util.tree_map(lambda a, b: b1 * a + (1 - b1) * b, m, gr)
        v = jax.tree_util.tree_map(lambda a, b: b2 * a + (1 - b2) * b * b, v, gr)
        p = jax.tree_util.tree_map(lambda q, a, b: q - lr * (a / (1 - b1 ** t)) / (jnp.sqrt(b / (1 - b2 ** t)) + 1e-8), p, m, v)
    bed_g = known + p["d"]; ng = float(jnp.exp(p["ln"]))
    held = lambda bed, n: float(abs(wse(bed, n, HELD_Q)[HELD_G] - wse(tb, tn, HELD_Q)[HELD_G]))
    held_all = lambda bed, n: float(np.sqrt(np.mean([(wse(bed, n, Q)[HELD_G] - wse(tb, tn, Q)[HELD_G]) ** 2 for Q in FLOWS + [HELD_Q]])))
    reach = slice(25, 76)
    bed_err = lambda bed: float(np.sqrt(np.mean((np.array(bed)[reach] - np.array(tb)[reach]) ** 2)))
    res = dict(knobs=dict(offset_m=round(off, 3), n=round(nk, 4), held_gauge_held_flow_miss_m=round(held(bed_k, nk), 3), held_gauge_all_flows_rms_m=round(held_all(bed_k, nk), 3), bed_rmse_gauged_reach_m=round(bed_err(bed_k), 3)),
               gradient=dict(n=round(ng, 4), held_gauge_held_flow_miss_m=round(held(bed_g, ng), 3), held_gauge_all_flows_rms_m=round(held_all(bed_g, ng), 3), bed_rmse_gauged_reach_m=round(bed_err(bed_g), 3), final_loss=hist[-1]),
               start=dict(n=0.05, held_gauge_held_flow_miss_m=round(held(known, 0.05), 3), bed_rmse_gauged_reach_m=round(bed_err(known), 3)))
    a, b = res["gradient"], res["knobs"]
    if case == 1:
        res["verdict"] = "PASS" if a["held_gauge_held_flow_miss_m"] <= 0.7 * b["held_gauge_held_flow_miss_m"] and a["bed_rmse_gauged_reach_m"] < b["bed_rmse_gauged_reach_m"] else "FAIL"
    else:
        res["verdict"] = "PASS" if a["bed_rmse_gauged_reach_m"] <= 0.20 and a["bed_rmse_gauged_reach_m"] < b["bed_rmse_gauged_reach_m"] and a["held_gauge_all_flows_rms_m"] <= b["held_gauge_all_flows_rms_m"] else "FAIL"
    res["case"] = case
    print(json.dumps(res, indent=1))
    Path(out).mkdir(parents=True, exist_ok=True)
    (Path(out) / f"case{case}.json").write_text(json.dumps(res, indent=1))
    np.savez(Path(out) / f"case{case}.npz", x=x, truth=np.array(tb), known=np.array(known), knobs=np.array(bed_k), grad=np.array(bed_g),
             wse_truth=np.array(wse(tb, tn, 80.0)), wse_knobs=np.array(wse(bed_k, nk, 80.0)), wse_grad=np.array(wse(bed_g, ng, 80.0)), loss=np.array(hist))

if __name__ == "__main__":
    for c in (1, 2): main(str(Path(__file__).resolve().parent / "out"), c)
