"""Charts for the bad-sensor finder: real examples per flag + planted-fault catch rates."""
import json, sys
from pathlib import Path
import numpy as np, pandas as pd
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
sys.path.insert(0, str(Path(__file__).resolve().parent)); import qc
src = Path("/mnt/project-files/flood-drains/floodnet"); out = Path(sys.argv[1])
ev, se, _ = qc.load(src / "events.csv", src / "sensors.csv", qc.HERE.parent / "sites.json")
r = pd.read_csv(qc.HERE / "out" / "flags.csv"); P = json.loads((qc.HERE / "out" / "planted.json").read_text())
# dropout at peak?
dp = [i for i in range(len(ev)) if "dropout" in str(r.at[i, "flags"])]
def at_peak(d):
    z = np.where(d <= 0.01)[0]; z = z[(z > 0) & (z < len(d) - 1)]; pk = d.max()
    return any(max(d[k - 1], d[min(k + 1, len(d) - 1)]) >= 0.8 * pk for k in z)
peak_hits = sum(at_peak(ev.at[i, "depth"]) for i in dp)
fig = plt.figure(figsize=(13, 7.5), dpi=180); fig.patch.set_facecolor("white")
gs = fig.add_gridspec(2, 4, width_ratios=[1, 1, 1, 1.25])
kinds = [("dropout", "Lost echo (dropout)"), ("spike", "Spike"), ("step", "Step jump"), ("wet_end", "Never dries"), ("odd", "Odd shape (learned)"), ("no_storm", "No storm anywhere")]
for n, (k, title) in enumerate(kinds):
    ax = fig.add_subplot(gs[n // 3, n % 3])
    idx = [i for i in range(len(ev)) if k in str(r.at[i, "flags"]).split(",")]
    if idx:
        i = idx[len(idx) // 2]; d = ev.at[i, "depth"]; t = (ev.at[i, "tsec"] - ev.at[i, "tsec"][0]) / 60
        ax.plot(t, d, color="#1f6fb2", lw=1.6); ax.fill_between(t, d, color="#1f6fb2", alpha=0.12)
        ax.set_title(f"{title}: {len(idx)} real events", fontsize=10.5, loc="left", weight="bold")
    ax.set_xlabel("minutes", fontsize=8.5); ax.set_ylabel("depth (in)", fontsize=8.5); ax.tick_params(labelsize=8)
    for s in ("top", "right"): ax.spines[s].set_visible(False)
ax = fig.add_subplot(gs[:, 3])
by = P["by_kind"]; ks = list(by); v = [by[k] * 100 for k in ks]
ax.barh(ks, v, color=["#2f8f4e" if x >= 90 else "#d1495b" for x in v]); ax.axvline(90, color="#333", ls="--", lw=1)
for y, x in enumerate(v): ax.text(x - 2, y, f"{x:.0f}%", va="center", ha="right", color="white", fontsize=10, weight="bold")
ax.set_xlim(0, 100); ax.set_title(f"Planted faults caught: {P['caught']*100:.0f}% of {P['planted']}", fontsize=11, loc="left", weight="bold")
ax.text(0, -0.9, f"Shape flags on real events: {P['shape_flag_rate_on_real_check_events']*100:.0f}% (rule wanted <= 5%).\n"
        f"Most are lost-echo gaps; only {peak_hits} of {len(dp)} touch the peak.\nNo-storm planted: {P['no_storm_caught']}.", fontsize=8.8, va="top", color="#333")
for s in ("top", "right"): ax.spines[s].set_visible(False)
fig.suptitle("FloodNet bad-sensor finder: what it flags on real events, and how many planted faults it catches", fontsize=13, weight="bold", x=0.01, ha="left")
fig.text(0.01, 0.005, "Non-tidal FloodNet NYC events, TEST and SEALED storm days removed before reading. Example traces are real events picked at the middle of each flag's list.", fontsize=8, color="#555")
fig.tight_layout(rect=[0, 0.02, 1, 0.95]); fig.savefig(out, facecolor="white")
print("dropouts", len(dp), "at peak", peak_hits)
