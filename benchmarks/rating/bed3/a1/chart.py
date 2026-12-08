"""BED-3 A1: per-site errors A vs O vs L (grouped bars) with the O1 lines.  python chart.py a1.json out.png"""
import sys, json
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
d = json.load(open(sys.argv[1], encoding='utf8')); rows = d['sites']
lab = [f"{r['id']}\n{(r['state'] or '')[:12]}" for r in rows]; x = np.arange(len(rows)); w = 0.26
fig, ax = plt.subplots(figsize=(9, 4.8), dpi=150)
for i, (k, name, c) in enumerate([('A', 'A: no carve (RT-3)', '#9aa0a6'), ('O', 'O: measured channel', '#1f6feb'), ('L', 'L: BED-3 learned', '#e8710a')]):
    v = [r[k] if r[k] is not None else np.nan for r in rows]
    ax.bar(x + (i - 1) * w, v, w, label=name, color=c)
    for xi, vi in zip(x, v):
        if np.isfinite(vi): ax.text(xi + (i - 1) * w, vi + (0.04 if vi >= 0 else -0.04), f'{vi:+.2f}', ha='center', va='bottom' if vi >= 0 else 'top', fontsize=7)
for y in (0.30, -0.30): ax.axhline(y, color='#2da44e', lw=0.8, ls='--')
ax.axhline(0, color='black', lw=0.6)
ax.set_xticks(x, lab, fontsize=8); ax.set_ylabel('high-flow level error, model − measured (m)')
m = d['medianAbs']; ax.set_title(f"BED-3 A1: median |error| A {m['A']}, O {m['O']}, L {m['L']} m  (dashed ±0.30 m = O1 line)", fontsize=9)
ax.legend(fontsize=8, frameon=False); ax.spines[['top', 'right']].set_visible(False)
fig.tight_layout(); fig.savefig(sys.argv[2]); print('wrote', sys.argv[2])
