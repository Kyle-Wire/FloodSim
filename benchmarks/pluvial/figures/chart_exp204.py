import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
sites = ["Bell", "Wallabout", "Linden"]
sensor = [11.1, 18.1, 0.0]
C = [0.05, 0.05, 5.84]; P = [9.84, 5.49, 14.61]
fig, ax = plt.subplots(figsize=(10, 5))
x = range(3); w = 0.26
cC, cP, cS = "#2a6fdb", "#e07b39", "#333333"
ax.bar([i - w for i in x], C, w, color=cC, label="Full-size pipes (control)")
ax.bar(list(x), P, w, color=cP, label="Every pipe half size")
ax.bar([i + w for i in x], sensor, w, color="white", edgecolor=cS, hatch="///", label="Street sensor")
for i in x:
    ax.text(i - w, C[i] + 0.3, f"{C[i]:.1f}", ha="center", fontsize=9)
    ax.text(i, P[i] + 0.3, f"{P[i]:.1f}", ha="center", fontsize=9)
    ax.text(i + w, sensor[i] + 0.3, f"{sensor[i]:.1f}" if sensor[i] else "0\n(unconfirmed)", ha="center", fontsize=9)
ax.set_xticks(list(x)); ax.set_xticklabels(["Bell Blvd\n(sensor too dry in model)", "Wallabout\n(sensor too dry in model)", "Linden Blvd\n(model too deep)"])
ax.set_ylabel("Peak water at the sensor, inches")
ax.spines[["top", "right"]].set_visible(False)
ax.legend(frameon=False, loc="upper left")
ax.set_title("EXP-2026-204: a smaller sewer wets Bell, but not Wallabout, and floods Linden: FAIL", fontsize=12)
fig.text(0.01, 0.01, "October 2025 storm, CPU replay with real NYC catch basins coupled to pipes (SWMM); Linden includes the tide. "
         "Pass needed Bell and Wallabout within 4 in with Linden at or under 8 in.", fontsize=8, color="#444")
fig.tight_layout(rect=[0, 0.04, 1, 1]); fig.savefig("12-exp204-sewer-state.png", dpi=150)
