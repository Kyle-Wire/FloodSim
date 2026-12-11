import json, sys
from pathlib import Path
import numpy as np, matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
H = Path(__file__).resolve().parent / "out"
fig, axes = plt.subplots(1, 2, figsize=(13, 5.2), dpi=180, sharey=True); fig.patch.set_facecolor("white")
for ax, c, title in zip(axes, (1, 2), ("Case 1: 3 gauges only", "Case 2: + water-surface profile every 100 m")):
    d = np.load(H / f"case{c}.npz"); r = json.loads((H / f"case{c}.json").read_text()); x = d["x"]
    tr = d["truth"] - (100 - 0.001 * x)
    for k, col, lab in (("known", "#bbbbbb", "starting guess (lidar-like, 0.8 m high)"), ("knobs", "#e08a1e", "knobs fit: offset + n"), ("grad", "#1f6fb2", "gradient fit: every cell + n")):
        ax.plot(x, (d[k] - (100 - 0.001 * x)) * 3.281, color=col, lw=2, label=lab)
    ax.plot(x, tr * 3.281, color="#222", lw=2.4, ls="--", label="true bed (riffle + pool)")
    ax.axvspan(500, 1500, color="#eef4fb", zorder=0)
    for gx in (500, 1000, 1500): ax.axvline(gx, color="#1f6fb2", lw=0.8, alpha=0.5)
    ax.axvline(1250, color="#d1495b", lw=1, ls=":"); ax.text(1255, -2.6, "held-out\ngauge", fontsize=8, color="#d1495b")
    g, k = r["gradient"], r["knobs"]
    ax.set_title(f"{title}: {r['verdict']}", loc="left", fontsize=11, weight="bold", pad=34)
    ax.text(0.0, 1.01, f"bed error in gauged reach: knobs {k['bed_rmse_gauged_reach_m']*3.281:.1f} ft, gradient {g['bed_rmse_gauged_reach_m']*3.281:.1f} ft\n"
            f"held-out gauge miss (all flows): knobs {k['held_gauge_all_flows_rms_m']*39.37:.0f} in, gradient {g['held_gauge_all_flows_rms_m']*39.37:.0f} in", fontsize=8.6, color="#333", transform=ax.transAxes, va="bottom")
    ax.set_xlabel("distance downstream (m)")
    for s in ("top", "right"): ax.spines[s].set_visible(False)
axes[0].set_ylabel("bed height minus the average slope (ft)")
fig.legend(*axes[0].get_legend_handles_labels(), frameon=False, fontsize=9, loc="lower center", ncol=4)
fig.suptitle("Backprop through a 1-D river solver: does it recover the riverbed from water levels? (made-up reach, known answer)", fontsize=12.5, weight="bold", x=0.01, ha="left")
fig.tight_layout(rect=[0, 0.07, 1, 0.94]); fig.savefig(sys.argv[1], facecolor="white")
