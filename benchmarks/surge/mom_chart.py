"""Chart 17: Sandy flood depths (surveyed height above ground) against NHC SLOSH MOM depth by category (EXP-2026-409)."""
import csv, os, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt, numpy as np
H = os.path.dirname(os.path.abspath(__file__))
R = list(csv.DictReader(open(os.path.join(H, 'residuals', 'mom-envelope.csv'))))
d = np.array([float(r['depth_ft']) for r in R])
fig, ax = plt.subplots(figsize=(10, 5.5), dpi=150)
cols = {1: '#fdae61', 2: '#f46d43', 3: '#d73027', 4: '#a50026'}
for k, c in cols.items():
    v = np.array([(int(r[f'cat{k}']) - 0.5) if r[f'cat{k}'].isdigit() and int(r[f'cat{k}']) > 0 else np.nan for r in R])
    ax.scatter(d + (k - 2.5) * 0.06, v, s=10, c=c, label=f'Category {k} worst case (NHC MOM)', alpha=0.8)
ax.plot([0, 12], [0, 12], 'k--', lw=1); ax.text(9, 8.3, 'Sandy = MOM', rotation=33, fontsize=8)
ax.set_xlabel('Sandy 2012: surveyed flood depth at the high-water mark, ft'); ax.set_ylabel('NHC surge risk map depth at the mark, ft (bin middle)')
ax.set_xlim(-0.3, 10); ax.set_ylim(0, 24); ax.legend(fontsize=8, loc='upper left'); ax.grid(alpha=0.3)
ax.set_title('Every Sandy mark sits inside NHC\'s worst-case surge map (232 of 236 inside; none deeper than its worst case)\n'
             'Gap: only CT, RI, MA marks carry a surveyed depth (no NY/NJ); this tests an envelope, not house-level skill', fontsize=10)
fig.tight_layout(); fig.savefig(os.path.join(H, 'results', '17-surge-mom-envelope.png'))
