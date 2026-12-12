"""EXP-2026-113 (T1, cloud CPU, DEV): model level at observed USGS flood peaks inside each saved RT-3 run's stepped flow range,
vs the gauge's median scored error near bankfull. Writes peakerr.json and peakerr.png."""
import json, math, pathlib, statistics as st
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
H = pathlib.Path(__file__).resolve().parent; B = H.parents[2]
P = json.load(open(H.parent / "peaks/peaks.json")); rows = []
for sid, v in P.items():
    if sid == "14046890": continue
    d = json.load(open(B / f"rating/rt3/results/{sid}.json"))
    ms = [m for m in d.get("measurements", []) if m.get("e") is not None]
    lv = sorted((l["q"], l["z"]) for l in d["levels"]); qlo, qhi = lv[0][0], lv[-1][0]
    pk = [p for p in v["peaks"] if p["gh_m"] is not None and p["q_over_q2"] and p["q_over_q2"] >= 2
          and not (p["props"][0] or {}).get("qualifier") and qlo <= p["q_m3s"] <= qhi]
    if not pk or not ms: continue
    def zm(q):
        for (q0, z0), (q1, z1) in zip(lv, lv[1:]):
            if q0 <= q <= q1: return z0 + (z1 - z0) * (math.log(q) - math.log(q0)) / (math.log(q1) - math.log(q0))
    pe = [round(zm(p["q_m3s"]) - p["stage_navd88"], 3) for p in pk]
    e_b = st.median(m["e"] for m in ms); e_p = st.median(pe)
    rows.append(dict(site=sid, n_peaks=len(pk), q_over_q2=[p["q_over_q2"] for p in pk], peak_errors=pe, peak_err=round(e_p, 3),
                     bankfull_err=round(e_b, 3), diff=round(e_p - e_b, 3), over=abs(e_p - e_b) > 0.30))
n = len(rows); k = sum(r["over"] for r in rows)
verdict = "NO VERDICT (< 6 gauges)" if n < 6 else ("H3 SUPPORTED" if k >= n / 3 else "H3 NOT SUPPORTED")
json.dump(dict(rows=rows, n=n, n_over=k, verdict=verdict), open(H / "peakerr.json", "w"), indent=1)
for r in rows: print(r["site"], r["q_over_q2"], "peak", r["peak_err"], "bankfull", r["bankfull_err"], "diff", r["diff"])
print(n, "gauges,", k, "differ > 0.30 m ->", verdict)
fig, ax = plt.subplots(figsize=(6.5, 6))
for r in rows:
    ax.scatter(r["bankfull_err"], r["peak_err"], color="#c0392b" if r["over"] else "#1f4e79", s=45, zorder=3)
    ax.annotate(r["site"][-4:], (r["bankfull_err"], r["peak_err"]), fontsize=7, xytext=(4, 3), textcoords="offset points")
lim = [-1, 3]; ax.plot(lim, lim, "k-", lw=0.8); ax.fill_between(lim, [x - 0.3 for x in lim], [x + 0.3 for x in lim], color="#dde4ea", zorder=0)
ax.set_xlim(lim); ax.set_ylim(lim); ax.set_xlabel("error near bankfull (m, median of measurements)"); ax.set_ylabel("error at observed flood peaks ≥ 2× typical yearly peak (m)")
ax.set_title(f"River model error at flood peaks vs near bankfull\n{n} practice gauges; grey band = within 0.30 m; red = outside ({k})", fontsize=9)
fig.tight_layout(); fig.savefig(H / "peakerr.png", dpi=150)
