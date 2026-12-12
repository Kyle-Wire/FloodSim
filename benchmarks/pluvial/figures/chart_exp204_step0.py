import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
fig, axes = plt.subplots(1, 3, figsize=(12, 4.2))
c_gpu, c_cpu = "#2a6fdb", "#e07b39"
def pair(ax, labels, gpu, cpu, unit, title, tol=None):
    x = range(len(labels)); w = 0.36
    ax.bar([i-w/2 for i in x], gpu, w, color=c_gpu, label="GPU model run")
    ax.bar([i+w/2 for i in x], cpu, w, color=c_cpu, label="CPU replay with pipes")
    for i,(g,c) in enumerate(zip(gpu,cpu)):
        ax.text(i-w/2, g, f"{g:g}", ha="center", va="bottom", fontsize=9)
        ax.text(i+w/2, c, f"{c:g}", ha="center", va="bottom", fontsize=9)
    ax.set_xticks(list(x)); ax.set_xticklabels(labels); ax.set_ylabel(unit); ax.set_title(title, fontsize=11)
    ax.spines[["top","right"]].set_visible(False)
pair(axes[0], ["Bell", "Linden"], [7.13, 12.09], [7.14, 11.94], "inches", "Peak water at the sensor\n(rule: within 1.5 in)")
pair(axes[1], ["J103 head above street"], [0.344], [0.346], "metres", "Bell's backed-up pipe\n(rule: within 0.1 m)")
pair(axes[2], ["J103", "J22", "J118"], [2366, 956, 884], [2376, 1010, 944], "seconds", "Time pipes overflowed at Bell\n(rule: J103 >= 1,000 s)")
axes[2].axhline(1000, color="#555", ls="--", lw=1); axes[2].text(0.75, 1150, "1,000 s line", fontsize=8, ha="center", color="#555")
axes[0].legend(frameon=False, loc="upper left", fontsize=9)
fig.suptitle("EXP-2026-204 step 0: the CPU replay with pipes matches the GPU model (pass on all three checks)", fontsize=12)
fig.text(0.01, 0.01, "Assumed drains, Oct 2025 storm, offline. Linden: one node far from the sensor differs by 2.77 m (likely missing culverts); nodes near the sensor agree within 3 mm.", fontsize=8, color="#444")
fig.tight_layout(rect=[0,0.04,1,0.93]); fig.savefig("11-exp204-step0-reproduction.png", dpi=150)
