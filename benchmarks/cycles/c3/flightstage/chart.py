import json, matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
d = json.load(open("flightstage.json"))["sites"]
ab = {"New Hampshire":"NH","Rhode Island":"RI","Virginia":"VA","West Virginia":"WV","Tennessee":"TN","New York":"NY","Wisconsin":"WI","Iowa":"IA","South Dakota":"SD","Missouri":"MO","Oklahoma":"OK","Wyoming":"WY","Utah":"UT","California":"CA","Idaho":"ID"}
r = []
for o in d:
    D = o.get("D_loc", o.get("D_fit"))
    if D is None: continue
    lab = ab[o["state"]] + (" " + o["site"][-4:] if o["state"] == "Tennessee" else "")
    r.append((lab, o["deficit"], D, o["deficit"] - D, o.get("unc_loc", o.get("unc"))))
r.sort(key=lambda t: t[1])
BLUE, ORANGE, INK, INK2 = "#257de0", "#f47230", "#191919", "#666666"
fig, ax = plt.subplots(figsize=(11, 6.8)); y = range(len(r))
ax.axvline(0, color="#bbbbbb", lw=1)
for i, (s, de, D, dep, u) in enumerate(r):
    ax.plot([D - u, D + u], [i, i], color=BLUE, alpha=.35, lw=6, solid_capstyle="round")
    ax.scatter(D, i, s=80, color=BLUE, edgecolor="white", lw=1.5, zorder=3)
    ax.scatter(dep, i, s=80, marker="s", color=ORANGE, edgecolor="white", lw=1.5, zorder=3)
    ax.scatter(de, i, s=70, marker="|", color=INK, lw=2.5, zorder=4)
ax.set_yticks(list(y)); ax.set_yticklabels([t[0] for t in r])
for sp in ("top", "right"): ax.spines[sp].set_visible(False)
ax.scatter([], [], color=BLUE, s=80, label="DEM low minus flight-day water level (band = its uncertainty)")
ax.scatter([], [], color=ORANGE, marker="s", s=80, label="Flight-day water depth (water level minus surveyed bed)")
ax.scatter([], [], color=INK, marker="|", s=70, lw=2.5, label="Bed deficit used in cycle 2 (= sum of the two)")
ax.legend(loc="lower right", frameon=False, fontsize=9.5)
ax.set_xlabel("metres   (+ = DEM sits above the water / bed)")
ax.text(1.55, 12.9, "NY, VA: DEM bridges the channel\n0.8-1.2 m ABOVE the water", fontsize=9.5, color=INK, va="top")
ax.text(1.6, 7.9, "DEM's lowest cell sits BELOW the gauge's\nwater level at 10 sites: on a slope the\nsection minimum falls downstream\n(likely a measuring artefact)", fontsize=9.5, color=INK2, va="top")
ax.set_xlim(-2.0, 3.0)
ax.set_title("EXP-2026-101: what the lidar DEM shows at 16 DEV gauges (sorted by bed deficit)", loc="left", color=INK, fontsize=13)
fig.tight_layout(); fig.savefig("flightstage.png", dpi=160, facecolor="white")
