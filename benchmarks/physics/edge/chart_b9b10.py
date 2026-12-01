"""Edge sandbox B9 (a second valley beyond a ridge) and B10 (rapids between the edge and the town): chart."""
import json, sys
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

here = Path(__file__).parent
R = {c: json.loads((here / "raw" / f"{c}.json").read_text()) for c in ("B9", "B10a", "B10b")}
d1 = json.loads((here / "raw" / "B9-1d.json").read_text())
fig, (a, b) = plt.subplots(1, 2, figsize=(13, 5.2))
# B9
a.axhline(4.335, color="#2b6cb0", lw=2, alpha=.5, label="hand answer: normal depth 4.335 m")
a.plot([x / 1000 for x in R["B9"]["xs"]], R["B9"]["ws_above_bedline"], "o", color="#2b6cb0", ms=8, label="FloodSim 2D (truth here)")
for k, c, l in (("all_panels", "#c53030", "1D as the gauge test built it (all water below the surface counts)"),
                ("connected", "#2f855a", "1D fixed (only water joined to the river counts)")):
    xs, ws = zip(*d1[k]["ws"]); a.plot([x / 1000 for x in xs], ws, "s--", color=c, ms=7, label=l)
a.set_ylim(3.0, 4.6); a.set_xlabel("distance upstream of the held edge (km)"); a.set_ylabel("river level above the channel bed (m)")
a.set_title("B9: a dry valley beyond a ridge made the 1D river ~1 m too low"); a.legend(fontsize=8.5, frameon=False, loc="lower left"); a.grid(alpha=.25)
# B10
xs = [x / 1000 for x in R["B10a"]["xs"]]
b.axvspan(1.0, 1.1, color="#999", alpha=.25); b.text(1.15, 4.75, "rapids\n(3 m ramp)", ha="left", fontsize=8.5, color="#444")
b.plot(xs, R["B10a"]["ws_above_bedline"], "o-", color="#c05621", ms=7, label="edge held 1 m high")
b.plot(xs, R["B10b"]["ws_above_bedline"], "s--", color="#2b6cb0", ms=6, label="edge held at normal")
hx = [1.6, 2.1, 3.1]; hv = [4.034, 4.174, 4.279]
b.plot(hx, hv, "x", color="#000", ms=9, mew=2, label="hand answer above the rapids (critical control)")
b.set_xlabel("distance upstream of the held edge (km)"); b.set_ylabel("river level above the local channel bed (m)")
b.set_title("B10: above the rapids the edge level does not matter"); b.legend(fontsize=8.5, frameon=False, loc="upper right"); b.grid(alpha=.25)
fig.suptitle("Flood sandbox: the 2D solver is right; the 1D reach builder counted water that isn't flowing", fontsize=12)
fig.text(0.01, 0.01, "Made-up valley (as B1), 10 m cells, CPU solver, 4 h runs. Sandbox result, not a real town.", fontsize=8, color="#555")
fig.tight_layout(rect=(0, 0.03, 1, 0.95)); fig.savefig(sys.argv[1], dpi=150); print("wrote", sys.argv[1])
