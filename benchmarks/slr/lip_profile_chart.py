"""EXP-2026-603 chart: the LaPlace site's hollow at a 1.91 m lake on the 3DEP 1 m DEM, its rim and the lowest way in."""
import json, sys, numpy as np
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import ListedColormap
R = "benchmarks/slr/results/lip-profile"; d = np.load(R + "-crop.npz"); J = json.load(open(R + ".json"))
z, hol, lake, path, pour = d["z"], d["hollow"], d["lake_before"], d["path"], d["pour"]
fig = plt.figure(figsize=(13.5, 5.6), dpi=150); g = fig.add_gridspec(1, 2, width_ratios=[1.05, 1])
a = fig.add_subplot(g[0]); zz = np.where(z > 50, np.nan, z)
im = a.imshow(zz, cmap="gist_earth", vmin=0.3, vmax=2.6); fig.colorbar(im, ax=a, fraction=0.04, label="ground, m NAVD88 (3DEP 1 m, 2021)")
ov = np.zeros(z.shape + (4,)); ov[lake] = (0.12, 0.35, 0.85, 0.45); ov[hol] = (0.95, 0.45, 0.1, 0.45); a.imshow(ov)
rim = np.zeros(z.shape, bool)
for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)): rim |= hol & np.roll(np.roll(lake, dr, 0), dc, 1)
ry, rx = np.nonzero(rim); a.scatter(rx, ry, s=1.5, c="red", label=f"rim faces under the lake: {J['rim_faces_below_lake']} (crest 1.86-1.91 m)")
a.plot(path[:, 1], path[:, 0], "w-", lw=1); a.plot(pour[1], pour[0], "w*", ms=12, mec="k", label=f"lowest way in: {J['lip_level']:.3f} m (head {100*J['head']:.1f} cm)")
a.plot([], [], "s", color=(0.12, 0.35, 0.85, 0.6), label="lake water before the lip level"); a.plot([], [], "s", color=(0.95, 0.45, 0.1, 0.6), label=f"site hollow at 1.91 m: {J['hollow_area_m2']:,} m², {J['hollow_volume_m3']:,.0f} m³")
a.legend(fontsize=7, loc="lower left"); a.set_xticks([]); a.set_yticks([]); a.set_title("LaPlace site hollow at a 1.91 m lake: a long, flat rim, not a single notch", fontsize=10)
b = fig.add_subplot(g[1]); pz = np.array(J["path_z"])[::-1]; app = J["approach_lake_side"][::-1]
x1 = np.arange(len(app)) - (len(app) - 1); x2 = np.arange(len(pz))
b.plot(x1, app, color="#1f4e9a", lw=1.6, label="lake side (20 m straight on from the lip)")
b.plot(x2, pz, color="#c0392b", lw=1.6, label="minimax path into the hollow (lip to the canal)")
b.axhline(1.91, color="#1f77b4", ls="--", lw=1); b.text(2, 1.93, "L1 lake 1.91 m", color="#1f77b4", fontsize=8)
b.axhline(J["lip_level"], color="k", ls=":", lw=0.8); b.set_xlim(-20, 160); b.set_ylim(0.3, 2.1)
b.set_xlabel("metres along the path (0 = the lip)"); b.set_ylabel("ground, m NAVD88")
b.set_title(f"Step in front of the lip: {100*J['max_rise_lake_side']:.1f} cm per cell = {J['dz_over_H_lake_side']:.1f}× the head\n(FLD-E6 small here); ideal weir over the whole rim {J['rim_ideal_weir_m3s']:.1f} m³/s vs ~0.03 in L1", fontsize=10)
b.legend(fontsize=8, loc="lower right"); b.grid(alpha=0.3)
fig.text(0.01, 0.01, "EXP-2026-603 (T0, terrain only). Site = place centre's lowest cell (canal at 0.46 m), an assumption; the L1 run's own fields are on THE-COW. 4-neighbour fills at 5 mm steps from the Belle Terre / I-10 entry.", fontsize=7, color="#555")
fig.tight_layout(rect=(0, 0.03, 1, 1)); out = sys.argv[1] if len(sys.argv) > 1 else R + ".png"; fig.savefig(out); print("wrote", out)
