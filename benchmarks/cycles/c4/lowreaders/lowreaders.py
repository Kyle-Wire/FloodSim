"""c4 D1 (post hoc, DEV): RT-3 config A median error per gauge against the model's own level spread over the +-50 m it is read along
the channel (step nearest the median measured flow), sorted by slope. Writes lowreaders.json and lowreaders.png."""
import json, glob, pathlib, statistics as st
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
H = pathlib.Path(__file__).resolve().parent; R = H.parents[2] / "rating/rt3/results"
AB = {"Colorado":"CO","South Dakota":"SD","New York":"NY","California":"CA","Idaho":"ID","Rhode Island":"RI","West Virginia":"WV","New Hampshire":"NH","North Dakota":"ND","Wyoming":"WY","Utah":"UT","Minnesota":"MN","Pennsylvania":"PA","Alabama":"AL","Nebraska":"NE","Tennessee":"TN","Iowa":"IA","Oklahoma":"OK","Virginia":"VA","Wisconsin":"WI","Kentucky":"KY","Missouri":"MO","Oregon":"OR"}
rows = []
for f in sorted(glob.glob(str(R / "*.json"))):
    if f.endswith("rt1.json"): continue
    d = json.load(open(f)); r = json.load(open(f.replace(".json", ".rt1.json")))
    ms = [m for m in d.get("measurements", []) if m.get("e") is not None]
    if not ms: continue
    qm = st.median(m["q"] for m in ms); L = min(d["levels"], key=lambda l: abs(l["q"] - qm))
    e = st.median(m["e"] for m in ms); lo, hi = L["spread"][0] - L["z"], L["spread"][1] - L["z"]
    rows.append(dict(site=d["site"], state=r["region"] if "region" in r else r["site"].get("region"), slope=r["slope"], e=round(e, 3),
                     obs_minus_model_lo=round(-hi, 3), obs_minus_model_hi=round(-lo, 3), inside=-hi <= e <= -lo, pos30=round(r["slope"] * 30, 2)))
rows.sort(key=lambda o: -o["slope"])
json.dump(rows, open(H / "lowreaders.json", "w"), indent=1)
fig, ax = plt.subplots(figsize=(10, 5.5)); x = range(len(rows))
for i, o in enumerate(rows):
    ax.plot([i, i], [o["obs_minus_model_lo"], o["obs_minus_model_hi"]], color="#b9c4d0", lw=7, solid_capstyle="butt", zorder=1)
    ax.scatter(i, o["e"], color="#c0392b" if o["e"] < 0 else "#1f4e79", s=40, zorder=3)
ax.axhline(0, color="k", lw=0.8)
ax.set_xticks(list(x)); ax.set_xticklabels([f'{AB.get(o["state"], "?")} {o["site"][-4:]}\nS {o["slope"]*1000:.1f}' for o in rows], fontsize=7, rotation=90)
ax.set_ylabel("model minus measured level (m)"); ax.set_ylim(-2.2, 4.0)
ax.set_title("River gauges, steepest left: error (dot) vs the model's own level range within ±50 m of the gauge (grey bar)\n"
             "Dot inside the bar = the test can't tell the error from where the gauge sits. RT-3 config A, 23 practice (DEV) gauges", fontsize=9)
ax.text(0.99, 0.02, "S = slope, m per km. CO and SD: low reading sits inside the bar. CA: real low (flume).", transform=ax.transAxes, ha="right", fontsize=8)
fig.tight_layout(); fig.savefig(H / "lowreaders.png", dpi=150)
print(sum(o["inside"] for o in rows), "inside of", len(rows))
