"""Stated river-level range for unsurveyed rivers, from the 23 RT-3 DEV gauges (champion = RT-3 configuration A, no carve).
Split-conformal style: the range is set by order statistics of (model - measured) at the high-flow step."""
import csv, json, math, pathlib, statistics as st
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
H = pathlib.Path(__file__).resolve().parent
rows = list(csv.DictReader(open(H.parents[1] / "c2/bedproxy/rows.csv")))
e = sorted((float(r["error_rt3a_m"]), r["state"], r["survey_how"].startswith("max")) for r in rows)
v = [x[0] for x in e]; n = len(v)
def q(p_lo, p_hi): return v[max(math.floor(p_lo * (n + 1)) - 1, 0)], v[min(math.ceil(p_hi * (n + 1)) - 1, n - 1)]
out = dict(n=n, median=st.median(v), share_high=sum(x > 0 for x in v) / n, band80=q(0.10, 0.90), band50=q(0.25, 0.75), max=v[-1], min=v[0])
json.dump(out, open(H / "range.json", "w"), indent=1); print(out)
fig, ax = plt.subplots(figsize=(10, 3.6))
lo80, hi80 = out["band80"]; lo50, hi50 = out["band50"]
ax.axvspan(lo80, hi80, color="#dbe9fa", label=f"8 in 10 rivers: {lo80:+.2f} to {hi80:+.2f} m")
ax.axvspan(lo50, hi50, color="#a9cbf2", label=f"half of rivers: {lo50:+.2f} to {hi50:+.2f} m")
ax.axvline(0, color="#888888", lw=1)
for i, (x, s, m) in enumerate(e):
    ax.scatter(x, 0.5 + 0.12 * ((i % 3) - 1), s=60, color="#257de0" if m else "white", edgecolor="#257de0", lw=1.8, zorder=3)
ax.annotate("RI: man-made structure", (v[-1], 0.5), xytext=(-150, 22), textcoords="offset points", fontsize=9, color="#666666", arrowprops=dict(arrowstyle="-", color="#999999"))
ax.set_yticks([]); ax.set_ylim(0, 1)
for sp in ("top", "right", "left"): ax.spines[sp].set_visible(False)
ax.set_xlabel("Model river level minus measured, at the high-flow step (m)   + = model too high")
ax.set_title("River level range for unsurveyed rivers: 23 practice gauges, today's model (no bed fix)", loc="left", fontsize=12)
ax.scatter([], [], s=60, color="#257de0", label="gauge (bed measured)"); ax.scatter([], [], s=60, color="white", edgecolor="#257de0", lw=1.8, label="gauge (bed estimated)")
ax.legend(loc="upper right", frameon=False, fontsize=9.5)
fig.tight_layout(); fig.savefig(H / "range.png", dpi=160, facecolor="white")
