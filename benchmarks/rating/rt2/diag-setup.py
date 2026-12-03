# RT-2 setup diagnosis picture (no level read): hillshade of 3DEP ground, the run's wet extent (max depth > 5 cm, as a
# mask), the main stem, inflow point, gauge and outlet sections, the domain polygon; and the wet cells on each box edge
# (where the water leaves). Usage: python diag-setup.py <outdir> <id>
import json, sys, os
import numpy as np
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt

out, id_ = sys.argv[1], sys.argv[2]
m = json.load(open(os.path.join(out, f"{id_}.json"), encoding="utf-8"))
d = m["dem"]; z = np.fromfile(os.path.join(out, f"{id_}.dem.f32"), dtype="<f4").reshape(d["ny"], d["nx"]); z[z < -1000] = np.nan
g = m["depthGrid"]; h = np.fromfile(m["depth"], dtype="<f4").reshape(g["ny"], g["nx"]); wet = h > 0.05
# hillshade
gy, gx = np.gradient(np.nan_to_num(z, nan=np.nanmean(z)), d["dx"]); az, alt = np.radians(315), np.radians(45)
sl = np.pi / 2 - np.arctan(np.hypot(gx, gy)); asp = np.arctan2(-gx, gy)
hs = np.sin(alt) * np.sin(sl) + np.cos(alt) * np.cos(sl) * np.cos(az - asp)
ext_dem = [d["x0"], d["x0"] + d["nx"] * d["dx"], d["y1"] - d["ny"] * d["dx"], d["y1"]]
ext_w = [g["x0"], g["x0"] + g["nx"] * g["cs"], g["y0"], g["y0"] + g["ny"] * g["cs"]]
# wet cells along each edge of the run's grid (the cells the water can leave by)
edges = {"north": wet[0, :], "south": wet[-1, :], "west": wet[:, 0], "east": wet[:, -1]}
edge_wet = {k: int(v.sum()) for k, v in edges.items()}
fig, ax = plt.subplots(figsize=(10, 9), dpi=110)
ax.imshow(hs, extent=ext_dem, cmap="gray", vmin=-0.2, vmax=1.0, origin="upper")
ax.imshow(np.ma.masked_where(~wet, wet), extent=ext_w, cmap="winter", alpha=0.55, origin="upper", interpolation="nearest")
s = np.array(m["stem"]); ax.plot(s[:, 0], s[:, 1], "-", color="#ffcc00", lw=1.4, label="main stem (NLDI)")
if m["ring"]: r = np.array(m["ring"]); ax.plot(r[:, 0], r[:, 1], "--", color="#ff6699", lw=1, label="domain polygon")
for sec in m["sections"]:
    xy = np.array(sec["xy"]); ax.plot(xy[:, 0], xy[:, 1], "-", lw=2.2, color="#ff3300" if "gauge" in sec["name"] else "#cc66ff", label=sec["name"])
ax.plot(*m["inflow"], "o", ms=9, mfc="none", mec="#00ff66", mew=2, label="inflow point")
ax.plot(*m["gauge"], "^", ms=9, color="#ff3300", label="gauge")
ax.set_xlim(ext_w[0], ext_w[1]); ax.set_ylim(ext_w[2], ext_w[3]); ax.set_aspect("equal")
L = {l["name"]: l["volume"] for l in m["lines"]}; b = m["books"]
ax.set_title(f"RT-2 {id_} A  {m['name'][:48]}\nwet extent (max depth > 5 cm) · wet cells on edges {edge_wet}\n"
             f"books: in {b['inflow']/1e3:.0f}k, out {b['outflow']/1e3:.0f}k, stored {b['stored']/1e3:.0f}k, start {b['initial']/1e3:.0f}k m³ · "
             f"through gauge section {L.get('gauge section', 0)/1e3:.0f}k, outlet section {L.get('outlet section', 0)/1e3:.0f}k m³", fontsize=8)
ax.legend(loc="lower left", fontsize=7); ax.tick_params(labelsize=6)
fig.tight_layout(); fig.savefig(os.path.join(out, f"{id_}.png")); print(id_, "edges", edge_wet, "wet cells", int(wet.sum()))
