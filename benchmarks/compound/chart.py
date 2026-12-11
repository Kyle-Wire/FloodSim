"""Chart of a one-system sandbox results file: sag water level over time per case, FloodSim as it is against the
outfall fix, with the expected answer drawn. python benchmarks/compound/chart.py <results.json> <out.png>"""
import json, sys, textwrap
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt

R = json.load(open(sys.argv[1])); runs = {(r["case"], r["tailwater"]): r for r in R["runs"]}
TITLE = {"K1": "K1 still tide", "K2": "K2 rain, low tide", "K3": "K3 tide comes up the drain", "K4": "K4 tide, flap gate", "K5": "K5 rain, tide-locked (gate)",
         "K6": "K6 rain + high tide, open", "K7": "K7 rain, falling tide (gate)", "K8": "K8 river comes up the drain", "K9": "K9 rain, river-locked (gate)",
         "K10": "K10 rain + tide + river", "K11": "K11 river, no tide edge"}
BLUE, ORANGE, INK, GREY = "#257de0", "#f47230", "#191919", "#666666"
FT = 3.28084
FLOOR = 0.82 * FT
WHY = {"manhole head": "pipe surges at start-up", "no water": "water appears from nowhere", "SWMM": "pipe books off over 1 %", "sill": "river 16 in over the hand formula", "sag level = river": "drain ignores the river", "bowl": "drains into higher water", "channel flat": "channel not flat"}
why = lambda r: "; ".join(dict.fromkeys(next((v for k, v in WHY.items() if k in s["check"]), s["check"]) for s in r.get("score", []) if not s["pass"]))
fig, axs = plt.subplots(3, 4, figsize=(15, 10.6), dpi=150); fig.patch.set_facecolor("white")
for ax, cid in zip(axs.flat, TITLE):
    for rule, col, lab, lw, ls in (("stage", ORANGE, "FloodSim today", 2.2, "-"), ("local", BLUE, "with outfall fix", 2.2, (0, (4, 2)))):
        r = runs.get((cid, rule))
        if not r: continue
        t = [p["t"] / 3600 for p in r["series"]]; y = [p["sagLevel"] * FT if p["sagLevel"] is not None else FLOOR for p in r["series"]]
        ax.plot(t, y, color=col, lw=lw, ls=ls, label=lab, zorder=3)
        ok = r.get("pass"); mark = "pass" if ok else "FAIL (" + why(r) + ")"
        ax.text(0.0, -0.17 if rule == "stage" else -0.31, "\n".join(textwrap.wrap(f"{lab}: {mark}", 62)[:2]), transform=ax.transAxes, ha="left", va="top", fontsize=7.6, color=INK, fontweight="normal" if ok else "bold")
    r = runs.get((cid, "local")) or runs.get((cid, "stage"))
    t = [p["t"] / 3600 for p in r["series"]]
    tide = [p["tide"] * FT if p["tide"] is not None else None for p in r["series"]]
    if tide[0] is not None: ax.plot(t, tide, color=GREY, lw=1, ls=":", zorder=2); ax.text(t[-1], tide[-1], " tide", fontsize=7.5, color=GREY, va="center")
    riv = [p["outLevel"] * FT if p["outLevel"] is not None else None for p in r["series"]]
    if cid in ("K8", "K9", "K10", "K11"): ax.plot(t, [v if v is not None else float("nan") for v in riv], color=GREY, lw=1, ls="-.", zorder=2); ax.text(t[-1], riv[-1], " river", fontsize=7.5, color=GREY, va="center")
    ax.axhline(FLOOR, color=GREY, lw=0.8); ax.text(0.02, FLOOR + 0.12, "street low point (dry)", fontsize=7, color=GREY, transform=ax.get_yaxis_transform())
    ax.set_title(TITLE[cid], fontsize=10.5, loc="left", color=INK); ax.set_ylim(-3.5, 7.2); ax.set_xlim(0, t[-1] * 1.12); ax.text(1.0, -0.07, "hours", transform=ax.transAxes, ha="right", va="top", fontsize=7.5, color=GREY)
    ax.grid(True, color="#e6e6e6", lw=0.6); ax.set_axisbelow(True)
    for s in ("top", "right"): ax.spines[s].set_visible(False)
    ax.tick_params(labelsize=8, colors=GREY)
for ax in axs[:, 0]: ax.set_ylabel("water level in the street sag, ft", fontsize=8.5, color=GREY)
ax = axs.flat[11]; ax.axis("off")  # the scene, as a cross-section
xs = [0, 12, 12, 18, 18, 24, 48, 80]; zs = [-0.88, -0.88, 3.0, 3.0, 1.38, 1.38 - 0.02 * 0, 0.82, 1.44]
ax.fill_between([0, 12], [-0.88, -0.88], [-1.6, -1.6], color="#d9d9d9"); ax.fill_between([12, 18], [3.0, 3.0], [-1.6, -1.6], color="#d9d9d9")
ax.fill_between([18, 48, 80], [1.38, 0.82, 1.44], [-1.6, -1.6, -1.6], color="#d9d9d9")
ax.fill_between([0, 12], [1.5, 1.5], [-0.88, -0.88], color=BLUE, alpha=0.25)
ax.plot([5, 48], [-0.6, -0.3], color=INK, lw=3); ax.plot([48, 48], [-0.3, 0.82], color=INK, lw=3)
for x, y, s in ((6, 1.7, "channel\n(tide, river)"), (15, 3.2, "berm"), (56, 1.75, "neighborhood\n(rain falls here)"), (30, -1.0, "one storm drain"), (48, 1.0, "sag")):
    ax.text(x, y, s, ha="center", fontsize=8, color=INK)
ax.set_xlim(-2, 82); ax.set_ylim(-1.7, 4.2); ax.set_title("The scene (cross-section, not to scale)", fontsize=10.5, loc="left", color=INK)
h, l = axs.flat[0].get_legend_handles_labels(); fig.legend(h, l, loc="upper right", ncol=2, frameon=False, fontsize=10, bbox_to_anchor=(0.99, 0.995))
N = len({c for c, _ in runs}); n = lambda rule: sum(1 for (c, t_), r in runs.items() if t_ == rule and r.get("pass"))
fig.suptitle(f"One-system sandbox: do rain, drains, tide and river act on each other?   FloodSim today passes {n('stage')} of {N}, with the outfall fix {n('local')} of {N}",
             fontsize=13, x=0.01, ha="left", color=INK, y=0.995)
fig.text(0.01, 0.005, ("K12 (not drawn) is K3 with the first minutes checked for a surge in the pipe: both pass that check with the 15-minute ramp.\n" if N > 11 else "") + "Made-up scene with known answers (benchmarks/compound/CASES.md, written before the runs). CPU reference solver + SWMM. Not a real place and not a real-storm test.", fontsize=8, color=GREY)
fig.subplots_adjust(left=0.05, right=0.985, top=0.9, bottom=0.11, hspace=0.72, wspace=0.2); fig.savefig(sys.argv[2], facecolor="white")
