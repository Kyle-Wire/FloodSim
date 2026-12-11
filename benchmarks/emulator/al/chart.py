import json, sys
from pathlib import Path
import matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
R = json.loads((Path(__file__).resolve().parent / "result.json").read_text()); S = R["sizes"]
fig, ax = plt.subplots(figsize=(9, 5.2), dpi=200); fig.patch.set_facecolor("white")
for k, col, lab in (("plan", "#8a8a8a", "fixed plan (first N of 81)"), ("random", "#e08a1e", "random pick (median of 3)"), ("al", "#1f6fb2", "active learning (median of 3)")):
    ax.plot(S, [R[k][str(n)]["median"] * 100 / 2.54 for n in S], "o-", color=col, lw=2.2, label=lab)
ax.axhline(R["full"]["median"] * 100 / 2.54, color="#2f8f4e", ls="--", lw=1.5); ax.text(S[0], R["full"]["median"] * 100 / 2.54 * 1.002, "all 81 plan runs", color="#2f8f4e", fontsize=9, va="bottom")
ax.set_xlabel("solver runs used to train the what-if emulator"); ax.set_ylabel("median worst-spot miss on the home lot (in)")
ax.set_title(f"Active learning on the backyard block: {R['verdict']} (everything is within 0.05 in)", loc="left", fontsize=11.5, weight="bold")
ax.set_xticks(S); ax.legend(frameon=False)
for s in ("top", "right"): ax.spines[s].set_visible(False)
fig.text(0.01, 0.01, "40 unseen test storms, 81-run pool, 124 CPU solver runs. Rule: AL at 40 within 10 % of all 81 AND beats random at 24, 32, 40.", fontsize=7.8, color="#555")
fig.tight_layout(rect=[0, 0.03, 1, 1]); fig.savefig(sys.argv[1], facecolor="white")
