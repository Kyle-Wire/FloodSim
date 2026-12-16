"""Chart for EXP-2026-215: Wallabout valley, 1 m fill-and-spill catchments vs the 600 m model box. Usage: chart_exp215.py DL S OUT.png"""
import sys, json, csv, numpy as np, matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.colors import LightSource
from pyproj import Transformer
DL, S, OUT = sys.argv[1:4]
a, b, c, d, e, f = eval(open(f"{DL}/tr.txt").read())
dem = np.load(f"{DL}/dem.npy"); bm = np.load(f"{S}/bmask.npy"); ws = np.load(f"{S}/watershed.npy")
C = json.load(open(f"{S}/exp215_catch.json")); R = json.load(open(f"{S}/exp215.json"))["rows"]
meta = {r["sensor_id"]: r for r in json.load(open(f"{DL}/meta.json"))}
to = Transformer.from_crs(4326, 26918, always_xy=True).transform
pos = {r["sensor_id"]: to(float(r["lon"]), float(r["lat"])) for r in csv.DictReader(open(f"{DL}/rows.csv"))}
ny, nx = dem.shape; ext = [0, nx / 1000, 0, ny / 1000]  # km from box SW corner
X0, Y0 = c, f + e * ny
fig, (ax, bx) = plt.subplots(1, 2, figsize=(15, 7.2), gridspec_kw=dict(width_ratios=[1.6, 1]))
z = np.clip(dem, -1, 25); ls = LightSource(315, 35)
ax.imshow(ls.hillshade(np.where(dem < -5, 0, dem), vert_exag=4), cmap="gray", extent=ext, vmin=-.2, vmax=1.3, alpha=.55)
im = ax.imshow(np.ma.masked_where(bm, z), cmap="Greys", extent=ext, vmin=-1, vmax=22, alpha=.45)
ax.imshow(np.ma.masked_where(~bm, bm), cmap="Greys", extent=ext, vmin=0, vmax=3, alpha=.35)
col = {"BK - Wallabout St/Throop Ave": "#257de0", "BK - Lee Ave/Middleton St": "#f47230", "BK - Marcy Ave/Hopkins St": "#00b894"}
lab = {k["name"]: k["label"] for k in C["rows"]}
for n, cc in col.items():
    m = (ws == lab[n]).astype(float)
    ax.contourf(m, levels=[.5, 1.5], colors=[cc], alpha=.22, extent=ext, origin="upper")
    ax.contour(m, levels=[.5], colors=[cc], linewidths=1.6, extent=ext, origin="upper")
bx0 = C["box600"]; ax.plot((np.array([bx0[0], bx0[1], bx0[1], bx0[0], bx0[0]]) - X0) / 1000,
        (np.array([bx0[2], bx0[2], bx0[3], bx0[3], bx0[2]]) - Y0) / 1000, "k--", lw=1.4)
ax.text((bx0[1] - X0) / 1000 - .02, (bx0[3] - Y0) / 1000 + .03, "600 m model box (EXP-201/211)", ha="right", fontsize=9)
for k in R:
    x, y = pos[k["sensor"]]; px, py = (x - X0) / 1000, (y - Y0) / 1000; rem = bool(meta.get(k["sensor"], {}).get("date_removed"))
    nm = k["name"].replace("BK - ", "")
    if rem: ax.plot(px, py, "x", color="#666666", ms=8, mew=2); t = f"{nm}\nremoved {meta[k['sensor']]['date_removed'][:10]}: no reading"
    elif k["wet"]: ax.plot(px, py, "o", color="#191919", ms=8, mec="white", mew=1.5); t = f"{nm}  {k['peak_in']:.1f} in"
    else: ax.plot(px, py, "o", mfc="white", mec="#191919", ms=8, mew=1.6); t = f"{nm}  dry"
    dx, dy = {"Marcy Ave/Flushing Ave": (-.62, -.26), "Marcy Ave/Hopkins St": (.05, .03), "Wallabout St/Harrison Ave": (.06, -.06),
              "Kent Ave/Wallabout St": (-.55, .07), "Wythe Ave/Wallabout St": (.03, -.09), "Lee Ave/Middleton St": (-.55, .07),
              "Walton St/Marcy Ave": (-.25, .12), "Marcy Ave/Ellery St": (.05, -.08)}.get(nm, (.03, .04))
    ax.text(px + dx, py + dy, t, fontsize=8, color="#191919", bbox=dict(fc="white", ec="none", alpha=.7, pad=1))
ax.set_xlabel("km east (UTM 18N, from E 586800)"); ax.set_ylabel("km north (from N 4504800)")
ax.set_title("Wallabout valley, 30 Oct 2025 (DEV): where each sensor's water comes from", fontsize=11, loc="left")
ax.legend(handles=[plt.Line2D([], [], color=v, lw=6, alpha=.5, label=f"catchment: {k.replace('BK - ', '')}") for k, v in col.items()] +
          [plt.Line2D([], [], marker="o", ls="", color="#191919", label="wet sensor (peak, FloodNet)"),
           plt.Line2D([], [], marker="o", ls="", mfc="white", mec="#191919", label="dry sensor"),
           plt.Line2D([], [], marker="x", ls="", color="#666666", label="not deployed that night")], loc="lower left", fontsize=8, framealpha=.9)
rows = [k for k in C["rows"] if "Vanderbilt" not in k["name"] and "Kent" not in k["name"] and "Wythe" not in k["name"]]
rows.sort(key=lambda k: k["catch_m2"]); y = np.arange(len(rows))
tot = np.array([k["catch_m2"] for k in rows]) / 1e6; inn = tot * np.array([k["catch_share_in_600m_box"] for k in rows])
bx.barh(y, tot, color="#bdbdbd", height=.6, label="outside the 600 m box")
bx.barh(y, inn, color="#257de0", height=.6, label="inside the 600 m box")
for i, k in enumerate(rows): bx.text(tot[i] + .02, i, f"{tot[i]:.2f} km², {100*k['catch_share_in_600m_box']:.0f} % in box; basins take {k['intake_mmh_2cm']:.0f} mm/h", va="center", fontsize=8)
bx.set_yticks(y, [k["name"].replace("BK - ", "") + ("" if k["wet"] else " (dry)") for k in rows], fontsize=9)
bx.set_xlim(0, 2.6); bx.set_xlabel("catchment on 1 m ground with buildings, km² \n(upper bound: every other hollow fills and spills)")
bx.axvline(0, color="#999", lw=.8); bx.legend(loc="lower right", fontsize=8); bx.spines[["top", "right"]].set_visible(False)
bx.set_title("Most of each catchment lies outside the box the model ran", fontsize=11, loc="left")
fig.text(.01, .01, "OBSERVED: FloodNet peaks and deployment dates (NYC Open Data aq7i-eu5q, kb2e-tjy3). STATIC, no solver: USGS 3DEP 1 m (NY_CMPG_2013), NYC building footprints as walls, "
         "NYC DEP catch basins (2w2g-fk3i); basin intake at 2 cm head by FloodSim's grate law, vs 29.3 mm peak-hour rain. Catchments clipped at the 3.2 x 2.6 km window. EXP-2026-215, FloodSim branch claude/project-thread-ghkhce.", fontsize=7, color="#666666", wrap=True)
plt.tight_layout(rect=[0, .04, 1, 1]); plt.savefig(OUT, dpi=110)
