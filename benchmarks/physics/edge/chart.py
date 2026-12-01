"""Edge sandbox chart: 2D CPU solver against the 1D hand answers, and the size of each suspect."""
import json, sys
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

here = Path(__file__).parent
ref = json.loads(Path(sys.argv[1]).read_text())
raw = {c: json.loads((here / "raw" / f"{c}.json").read_text()) for c in ("B1", "B2", "B3", "B4", "B5")}
fig, (a, b) = plt.subplots(1, 2, figsize=(13, 5.2), gridspec_kw={"width_ratios": [1.35, 1]})
cols = {"B1": "#2b6cb0", "B2": "#c05621", "B3": "#6b46c1", "B4": "#2f855a", "B5": "#b7791f"}
lab = {"B1": "edge held at the right level", "B2": "edge held 1 m too high", "B3": "edge left free",
       "B4": "floodplain roughness 0.12 (not 0.06)", "B5": "2 m of channel hidden under lidar water"}
xs1 = [x for x, _ in ref["B2_backwater_1m"]]
hand = {"B1": [ref["normal_depth"]["fp006"]] * 5, "B2": [v for _, v in ref["B2_backwater_1m"]],
        "B3": [v for _, v in ref["B3_free_edge_critical"]], "B4": [ref["normal_depth"]["fp012"]] * 5,
        "B5": [ref["normal_depth"]["channel_missing_2m"]] * 5}
for c, r in raw.items():
    a.plot([x / 1000 for x in xs1], hand[c], "-", color=cols[c], lw=2, alpha=0.55)
    a.plot([x / 1000 for x in r["xs"]], r["ws_above_bedline"], "o", color=cols[c], ms=7, label=lab[c])
a.set_xlabel("distance upstream of the box's downstream edge (km)")
a.set_ylabel("river level above the channel bed (m)")
a.set_title("Held edge: FloodSim (dots) matches hand hydraulics (lines) within 1.2 cm")
a.legend(fontsize=8.5, loc="upper right", frameon=False)
a.grid(alpha=0.25)
eff = [("edge 1 m too high,\nfelt 1 km upstream", ref["C_edge_error_left"][2][1]),
       ("floodplain roughness\n0.06 → 0.12", ref["roughness_effect_m"]),
       ("2 m of channel\nhidden under lidar water", ref["missing_channel_effect_m"]),
       ("free edge,\nfelt 1 km upstream", raw["B3"]["ws_above_bedline"][2] - ref["normal_depth"]["fp006"])]
y = range(len(eff))
b.barh(list(y), [v for _, v in eff], color=["#c05621", "#2f855a", "#b7791f", "#6b46c1"])
for i, (_, v) in enumerate(eff):
    b.text(v + (0.02 if v >= 0 else -0.02), i, f"{v:+.2f} m", va="center", ha="left" if v >= 0 else "right", fontsize=10)
b.set_yticks(list(y)); b.set_yticklabels([t for t, _ in eff], fontsize=9)
b.axvspan(0.40, 1.3, color="#e53e3e", alpha=0.08); b.axvspan(-1.3, -0.40, color="#e53e3e", alpha=0.08)
b.text(0.8, 3.45, "size of the real-town\nmisses (0.4 to 1.3 m)", ha="center", fontsize=8.5, color="#9b2c2c")
b.axvline(0, color="#444", lw=0.8); b.set_xlim(-1.0, 1.3); b.invert_yaxis()
b.set_xlabel("change in the town's flood level (m)")
b.set_title("Each suspect alone is big enough")
b.grid(axis="x", alpha=0.25)
fig.text(0.01, 0.01, "Made-up valley: 40 m channel 3 m deep, 620 m floodplain, slope 1 in 2,000, 600 m³/s, 10 m cells, CPU solver, 4 h runs. "
         "Sandbox result, not a real town.", fontsize=8, color="#555")
fig.tight_layout(rect=(0, 0.03, 1, 1))
fig.savefig(sys.argv[2], dpi=150)
print("wrote", sys.argv[2])
