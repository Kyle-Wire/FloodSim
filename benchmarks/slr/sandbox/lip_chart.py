"""EXP-2026-602 chart: discharge over a shallow lip, model / reference. Reads the newest lip-dx1 and lip-diag results."""
import glob, json, os, sys
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
here = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(here, "results")
main = json.load(open(sorted(glob.glob(os.path.join(R, "lip-*-dx1.json")))[-1]))
diag = json.load(open(sorted(glob.glob(os.path.join(R, "lip-diag-*.json")))[-1]))
fig, ax = plt.subplots(1, 2, figsize=(13, 5.2), dpi=150)
a = ax[0]; a.axhspan(0.9, 1.1, color="#d9ead3", label="short-crest pass band (±10 %)")
style = {(3, 0.0): ("#888888", "3 m crest, no friction (ideal weir)"), (3, 0.03): ("#c0392b", "3 m crest, n 0.03 (case S)"), (60, 0.035): ("#2471a3", "60 m grass crest, n 0.035 (case L)")}
for (Lc, n), (col, lab) in style.items():
    for ramp, ls, mk in ((1, "-", "o"), (10, "--", "s")):
        rows = sorted([r for r in diag["heads"] if r["Lc"] == Lc and abs(r["n"] - n) < 1e-9 and r["ramp"] == ramp], key=lambda r: r["H"])
        a.plot([100 * r["H"] for r in rows], [r["ratio"] for r in rows], ls, marker=mk, color=col, label=f"{lab}, lip {'a one-cell 0.5 m step' if ramp == 1 else 'ramped over 10 m'}")
a.set_xscale("log"); a.minorticks_off(); a.set_xticks([2, 5, 10, 20]); a.set_xticklabels(["2", "5", "10", "20"]); a.set_ylim(0.4, 1.17)
a.set_xlabel("water over the lip, H (cm)"); a.set_ylabel("model discharge / hydraulics reference")
a.set_title("Flow over a lip on 1 m cells: short of the reference\nwhen the lip is a sharp step, close when it is ramped", fontsize=10)
a.axvline(5, color="k", lw=0.6, ls=":"); a.text(5.2, 1.12, "LaPlace L1: ~5 cm over a 1.86 m lip", fontsize=8)
a.legend(fontsize=6.5, loc="lower right"); a.grid(alpha=0.3)
b = ax[1]
for (ramp, dx), (col, lab) in {(1, 1): ("#c0392b", "1 m cells, sharp step"), (1, 0.5): ("#e67e22", "0.5 m cells, same step"), (10, 1): ("#27ae60", "1 m cells, ramped over 10 m")}.items():
    rows = sorted([r for r in diag["steps"] if r["ramp"] == ramp and r["dx"] == dx], key=lambda r: r["dz"])
    b.plot([r["dz"] / r["H"] for r in rows], [r["ratio"] for r in rows], "-o", color=col, label=lab)
b.set_xscale("log"); b.minorticks_off(); b.set_xticks([0.4, 1, 2, 5, 10, 20]); b.set_xticklabels(["0.4", "1", "2", "5", "10", "20"]); b.axhline(1, color="k", lw=0.6); b.set_ylim(0.4, 1.15)
b.set_xlabel("step height below the lip / water over the lip (Δz / H), H = 5 cm"); b.set_ylabel("model discharge / ideal weir (no friction)")
b.set_title("The shortfall grows with step height over head:\na numerical signature (hydrostatic reconstruction at a step)", fontsize=10)
b.legend(fontsize=8); b.grid(alpha=0.3)
fig.text(0.01, 0.01, "EXP-2026-602, CPU reference solver (fp64), 1D channel 3 cells wide, steady flow. Sandbox only: no observations. GPU path not run (same method, kernels.wgsl.js).", fontsize=7, color="#555")
fig.tight_layout(rect=(0, 0.03, 1, 1)); out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, "lip-result.png"); fig.savefig(out); print("wrote", out)
