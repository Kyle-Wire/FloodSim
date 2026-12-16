import json, matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
R = json.load(open("carve.json"))["all16"]
none = R["none"]["per_site"]; man = R["manning"]["per_site"]
ctrl = {"California 5150", "South Dakota 2430", "Rhode Island 5276", "Wisconsin 2325", "Utah 0700"}
keys = sorted(none, key=lambda k: none[k])
fig, ax = plt.subplots(figsize=(10.5, 6.6))
ax.axvspan(-0.3, 0.3, color="#e8f3e8"); ax.axvline(0, color="#bbbbbb", lw=1)
for i, k in enumerate(keys):
    c = "#f47230" if abs(man[k]) > abs(none[k]) + 0.3 else "#257de0"
    ax.annotate("", xy=(man[k], i), xytext=(none[k], i), arrowprops=dict(arrowstyle="->", color=c, lw=2))
    ax.scatter(none[k], i, s=60, color="#9a9a9a", zorder=3, edgecolor="white")
ax.set_yticks(range(len(keys))); ax.set_yticklabels([k.rsplit(" ", 1)[0] + (" *" if k in ctrl else "") for k in keys])
for sp in ("top", "right"): ax.spines[sp].set_visible(False)
ax.set_xlabel("Bed at the gauge minus surveyed bed (m)   + = bed too high")
ax.set_title("EXP-2026-104: gauge-free carve (Manning depth at flight-day flow)\nmedian miss 0.60 → 0.42 m, but over-digs where a control holds the water up",
             loc="left", fontsize=12.5)
ax.scatter([], [], color="#9a9a9a", s=60, label="no carve (today)")
ax.plot([], [], color="#257de0", lw=2, label="after carve")
ax.plot([], [], color="#f47230", lw=2, label="after carve, worse by > 0.30 m")
ax.legend(loc="upper center", bbox_to_anchor=(0.62, 0.62), frameon=False, fontsize=9.5)
ax.text(0.99, 0.30, "* gauge with a raised control or structure\n(flume, weir) or a gauge/lidar offset (WI)\ngreen band = ±0.30 m", transform=ax.transAxes, ha="right", va="bottom", fontsize=9, color="#666666")
fig.tight_layout(); fig.savefig("carve.png", dpi=160, facecolor="white")
