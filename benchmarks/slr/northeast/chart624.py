#!/usr/bin/env python3
"""Chart for EXP-2026-624/625: FloodNet sensors the 1 m map calls reached by today's daily high tide, and how often they flood."""
import os
import pandas as pd, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'results')
a = pd.read_csv(os.path.join(R, 'exp624-reached-today.csv')); b = pd.read_csv(os.path.join(R, 'exp625-reached-today.csv'))
a['open'] = a.sid.isin(b.sid); a = a.sort_values('per_yr')
fig, ax = plt.subplots(figsize=(10, 5.2), dpi=150)
col = ['#bdbdbd' if not o else ('#d62728' if p < 25 else '#2ca02c' if p >= 50 else '#ff7f0e') for o, p in zip(a.open, a.per_yr)]
ax.barh(range(len(a)), a.per_yr, color=col, edgecolor='k', lw=0.4)
ax.axvline(50, color='k', ls='--', lw=0.8); ax.axvline(25, color='k', ls=':', lw=0.8)
ax.text(51, len(a) - 0.6, 'pass line: 50 a year', fontsize=7.5); ax.text(26, len(a) - 1.3, 'fail below 25', fontsize=7.5)
lab = [s.rsplit('-', 1)[0].replace('-', ' ')[:30] for s in a.sid]
ax.set_yticks(range(len(a))); ax.set_yticklabels(lab, fontsize=7.8); ax.set_xlabel('FloodNet floods per installed year (DEV days, any weather)')
for i, (o, s) in enumerate(zip(a.open, a.S)):
    ax.text(1, i, f'S {s:.2f} m' + ('' if o else '  -> dropped by open-water seeds (625): S 1.31 m'), va='center', fontsize=7, color='#333')
ax.set_title("EXP-2026-624 FAIL / 625 PASS: streets the 1 m map (fix B) calls reached by today's daily high tide\n"
             "grey = Davenport Ct 1 and 2, a 10 m seed leak; fixed by seeding only from open water. Red = real 1 m path, rarely floods", fontsize=9.5)
fig.text(0.01, 0.005, 'Observed: FloodNet events to 22 Nov 2026 (NYC Open Data). Modelled: 1 m land spill S, 3DEP NY_CMPG_2013 / LongIsland_Z18_2014, '
         '\ntoday MHHW by water path (North Channel 1.007 m). Bars count all events; sensor outages would lower them.', fontsize=6.6)
fig.tight_layout(rect=(0, 0.05, 1, 1)); fig.savefig(os.path.join(R, 'exp624-625-reached-today.png')); print('ok')
