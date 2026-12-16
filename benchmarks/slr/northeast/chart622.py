#!/usr/bin/env python3
"""Chart for EXP-2026-622: held-out FloodNet sensors, the rule's range [z_low, S] and each dry flood's gauge high water."""
import os
import numpy as np, pandas as pd, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, 'results')
O = pd.read_csv(os.path.join(R, 'exp622-events.csv')); H = pd.read_csv(os.path.join(R, 'exp622-residuals.csv')); H = H[H.set == 'H1']
H = H.sort_values('S').reset_index(drop=True)
fig, ax = plt.subplots(figsize=(11, 6.2), dpi=150)
for i, r in H.iterrows():
    ax.add_patch(plt.Rectangle((i - 0.3, r.z_low), 0.6, r.S - r.z_low, color='#9ecae1', alpha=0.8, lw=0))
    ax.plot([i - 0.3, i + 0.3], [r.z_low] * 2, color='#08519c', lw=1.2); ax.plot([i - 0.3, i + 0.3], [r.S] * 2, color='#08519c', lw=1.2, ls='--')
    e = O[O.sid == r.sid]
    big = e.pct >= 90
    ax.scatter(np.full(big.sum(), i), e.H[big], s=34, color='#d62728', zorder=3, edgecolor='k', lw=0.4)
    ax.scatter(np.full((~big).sum(), i), e.H[~big], s=26, facecolor='white', edgecolor='#555', zorder=3, lw=0.9)
lab = [s.split('-1')[0].split('-2')[0].replace('-', ' ')[:26] for s in H.sid]
ax.set_xticks(range(len(H))); ax.set_xticklabels(lab, rotation=60, ha='right', fontsize=7.5)
ax.set_ylabel('level, m NAVD88')
ax.set_ylim(0.2, 3.4); ax.grid(axis='y', alpha=0.3)
ax.set_title('EXP-2026-622 (FAIL as written): rule fix A range on 17 held-out NYC FloodNet sensors, DEV days\n'
             'blue box = range (solid: street ground z_low, dashed: 1 m land spill S); dots = gauge high water at each dry-weather flood', fontsize=9.5)
from matplotlib.lines import Line2D
ax.legend(handles=[Line2D([], [], marker='o', ls='', color='#d62728', mec='k', label='flood at a top-10 % high tide (20 of 23 inside the range)'),
                   Line2D([], [], marker='o', ls='', mfc='white', mec='#555', label='flood at an ordinary tide (median 56th pct, ~1 in deep: not tide-driven?)')],
          loc='upper right', fontsize=8, frameon=False)
fig.text(0.01, 0.005, 'Observed: FloodNet events (NYC Open Data aq7i-eu5q, to 22 Nov 2026), NOAA CO-OPS high waters. Modelled: z_low, S (terrain screen, reach1m.py, GAUGE_BY=water). '
         'Bronx Tier St sits on 3 m ground: its floods are not tidal.', fontsize=6.8)
fig.tight_layout(rect=(0, 0.02, 1, 1)); fig.savefig(os.path.join(R, 'exp622-heldout-range.png')); print('ok')
