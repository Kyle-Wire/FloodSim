import json, sys
from pathlib import Path
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt, numpy as np
R = json.loads((Path(__file__).resolve().parent / "out/river-loo.json").read_text()); rows = R["rows"]
di = np.array([r["di"] for r in rows]); e = np.array([r["abs_error"] for r in rows]) * 3.281; u = np.array([r["unlike"] for r in rows])
fig, ax = plt.subplots(figsize=(10, 6), dpi=200); fig.patch.set_facecolor("white")
ax.scatter(di[~u], e[~u], s=70, color="#1f6fb2", label="inside tested range", zorder=3)
ax.scatter(di[u], e[u], s=110, color="#d1495b", marker="D", label="flagged 'unlike tested sites'", zorder=3)
for r, x, y in zip(rows, di, e):
    if y > 3 or r["unlike"]: ax.annotate(f'{r["state"]}', (x, y), xytext=(6, 4), textcoords="offset points", fontsize=8.5, color="#333")
o = np.argsort(di); k = len(o) // 3
ax.axvspan(di[o[-k]], di.max() * 1.05, color="#fbe3e6", zorder=0); ax.text(di[o[-k]] + 0.01, e.max() * 0.97, "most unlike third:\nmedian miss %.1f ft" % (R["median_abs_err_high_third"] * 3.281), fontsize=9, va="top", color="#a33")
ax.text(di.min(), e.max() * 0.97, "most like third:\nmedian miss %.1f ft" % (R["median_abs_err_low_third"] * 3.281), fontsize=9, va="top", color="#1f4e79")
ax.set_xlabel("How unlike the other tested sites (dissimilarity index, leave one out)", fontsize=10.5)
ax.set_ylabel("Model miss at the gauge (ft, absolute)", fontsize=10.5)
ax.set_title(f"'Tested here' flag on 23 river DEV sites: Spearman {R['spearman_di_abs_error']:.2f} (rule wanted > 0.30) = {R['verdict']}", fontsize=12, weight="bold", loc="left")
for s in ("top", "right"): ax.spines[s].set_visible(False)
ax.legend(frameon=False, loc="center right"); ax.grid(alpha=0.25)
fig.text(0.01, 0.01, "Features: catchment area, slope, 2-yr and mean flow, channel width and depth, bridge, altitude (no measured stage). Cycle 2 DEV sites, spent data.", fontsize=8, color="#555")
fig.tight_layout(rect=[0, 0.03, 1, 1]); fig.savefig(sys.argv[1], facecolor="white")
