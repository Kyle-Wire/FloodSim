"""EXP-2026-605 chart: real LaPlace hollow fill behind a held rim, CPU reference, against L1 (GPU) and still water."""
import glob, json, sys
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
R = "benchmarks/slr/sandbox/results/"
A = json.load(open(sorted(glob.glob(R + "hollow-A-n0.035-2026-12-12T21*.json"))[-1])); B = json.load(open(sorted(glob.glob(R + "hollow-B-n0.035-2026-12-12T21*.json"))[-1]))
fig, ax = plt.subplots(1, 2, figsize=(12.5, 4.8), dpi=150)
a = ax[0]
for r, c, lab in ((A, "#2471a3", "CPU, rim held, no soaking (case A)"), (B, "#e67e22", "CPU, rim held, 1.8 mm/h soaking (case B)")):
    a.plot([s["t"] / 3600 for s in r["series"]], [s["hollowV"] for s in r["series"]], "-o", color=c, label=lab)
a.plot([0, 12], [0, 1316], "--", color="#c0392b", label="L1 on the GPU: 1,316 m³ at 12 h (straight line, only the end is known)")
a.fill_between([0, 2], [0, 0], [3950, 3950], color="#d9ead3", alpha=0.0)
a.axhline(3950, color="#27ae60", ls=":", lw=1); a.text(0.05, 4050, "'solver moves the water' line at 2 h (3,950 m³)", fontsize=7.5, color="#27ae60")
a.axhline(440, color="#c0392b", ls=":", lw=1); a.text(0.05, 520, "'slow flow stands' line at 2 h (440 m³)", fontsize=7.5, color="#c0392b")
a.set_xlim(0, 3); a.set_ylim(0, 4600); a.set_xlabel("hours with the lake held at 1.91 m"); a.set_ylabel("water in the hollow, m³ (still water holds 20,391)")
a.set_title("The real hollow fills as slowly on the CPU as in L1,\nwith or without soaking", fontsize=10); a.legend(fontsize=7.5, loc="center right"); a.grid(alpha=0.3)
b = ax[1]; labs = ["0-2", "2-5", "5-10", "10-20", "20-30", "30-60", "60+"]
x = range(len(labs)); w = 0.38
b.bar([i - w / 2 for i in x], A["series"][-1]["wetByBand"], w, color="#2471a3", label="case A at 2 h")
b.bar([i + w / 2 for i in x], B["series"][-1]["wetByBand"], w, color="#e67e22", label="case B at 2 h")
b.set_xticks(list(x)); b.set_xticklabels(labs); b.set_xlabel("metres behind the rim"); b.set_ylabel("share of hollow cells wet (> 1 cm)"); b.set_ylim(0, 1)
b.set_title("Water piles up just behind the rim and creeps\nacross the flat field (L1 showed the same: 95 % to 17 %)", fontsize=10); b.legend(fontsize=8); b.grid(alpha=0.3, axis="y")
fig.text(0.01, 0.01, "EXP-2026-605, CPUSolver fp64, champion defaults (thin-film fix off), Manning 0.035, 3DEP 1 m 2021, rim cells held at 1.91 m. Sandbox on real terrain, no observations.", fontsize=7, color="#555")
fig.tight_layout(rect=(0, 0.03, 1, 1)); out = sys.argv[1]; fig.savefig(out); print("wrote", out)
