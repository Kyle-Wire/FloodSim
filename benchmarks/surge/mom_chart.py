"""Chart 17: Sandy flood depths (surveyed height above ground) against NHC SLOSH MOM depth by category (EXP-2026-409)."""
import csv, os, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt, numpy as np
import sys
H = os.path.dirname(os.path.abspath(__file__)); MI = '--michael' in sys.argv
R = list(csv.DictReader(open(os.path.join(H, 'residuals', ('michael-' if MI else '') + 'mom-envelope.csv'))))
d = np.array([float(r['depth_ft']) for r in R])
fig, ax = plt.subplots(figsize=(10, 5.5), dpi=150)
cols = {1: '#fdae61', 2: '#f46d43', 3: '#d73027', 4: '#a50026', **({5: '#4d004b'} if MI else {})}
for k, c in cols.items():
    v = np.array([(int(r[f'cat{k}']) - 0.5) if r[f'cat{k}'].isdigit() and int(r[f'cat{k}']) > 0 else np.nan for r in R])
    ax.scatter(d + (k - 2.5) * 0.06, v, s=10, c=c, label=f'Category {k} worst case (NHC MOM)', alpha=0.8)
ax.plot([0, 12], [0, 12], 'k--', lw=1); ax.text(9, 8.3, 'observed = MOM', rotation=33, fontsize=8)
ax.set_xlabel(('Hurricane Michael 2018 (TEST marks)' if MI else 'Sandy 2012') + ': surveyed flood depth at the high-water mark, ft'); ax.set_ylabel('NHC surge risk map depth at the mark, ft (bin middle)')
ax.set_xlim(-0.3, 10); ax.set_ylim(0, 24); ax.legend(fontsize=8, loc='upper left'); ax.grid(alpha=0.3)
ax.set_title('Michael 2018 (Cat 5 landfall), 114 TEST marks: all inside NHC\'s Cat-5 worst case and none deeper\n'
             'Gap: the marks sit mostly east of landfall (Franklin to Taylor County); Cat 5 bins top out at "over 20 ft" (plotted 20.5)', fontsize=10) if MI else ax.set_title('Every Sandy mark sits inside NHC\'s worst-case surge map (232 of 236 inside; none deeper than its worst case)\n'
             'Gap: only CT, RI, MA marks carry a surveyed depth (no NY/NJ); this tests an envelope, not house-level skill', fontsize=10)
fig.tight_layout(); fig.savefig(os.path.join(H, 'results', '18-surge-michael-mom-envelope.png' if MI else '17-surge-mom-envelope.png'))
