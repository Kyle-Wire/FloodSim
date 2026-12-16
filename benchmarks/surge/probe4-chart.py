"""Chart for surge probe 4 (FASTLOOP.md amendment P4): each Keyport mark, surveyed level against S4 and S5.
python benchmarks/surge/probe4-chart.py   reads results/2026-12-11-16-17.json, writes results/probe4-keyport.png"""
import json, os
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
here = os.path.dirname(os.path.abspath(__file__)); R = json.load(open(os.path.join(here, 'results', '2026-12-11-16-17.json'), encoding='utf-8'))
INK, MUTE, BLUE, ORANGE, GRID = '#191919', '#666666', '#257de0', '#f47230', '#e6e6e6'
plt.rcParams.update({'font.family': 'DejaVu Sans', 'font.size': 11, 'text.color': INK})
P = {(s['site'], s['variant'], m['id']): m for s in R for m in s['marks']}
G = [('Creek site: edge raised from 3.93 to 4.11 m', 'NJ-1348--1857', [6114, 6098, 6113]), ('Open bay: edge raised from 3.85 to 4.13 m', 'NJ-1348--1856', [6162, 6173, 6116]), ('Behind the 4.02 m seawall', 'NJ-1348--1856', [6160, 6159])]
fig, ax = plt.subplots(figsize=(10, 6.4), dpi=200); y = 0; T = []
for title, site, ids in G:
    ax.text(1.95, y, title, fontweight='bold', va='center'); y += 0.8
    for i in ids:
        a, b = P[site, 'S4', i], P[site, 'S5', i]; dry = lambda m: not m['wet']
        T.append((y, f'Mark {i}')); o = a['observed']; ax.plot([o, o], [y - 0.33, y + 0.33], color=INK, lw=3, solid_capstyle='butt', zorder=2)
        if dry(a) and dry(b): ax.text(4.55, y, f'dry in both: surveyed {abs(a["aboveGround"]):.2f} m below\nthe lidar ground', fontsize=9, color=MUTE, va='center'); y += 1; continue
        same = abs(a['model'] - b['model']) < 0.01
        ax.scatter(a['model'], y + (0.16 if same else 0), s=80, color='white' if dry(a) else BLUE, edgecolors=BLUE if dry(a) else 'white', linewidths=1.8 if dry(a) else 1.2, zorder=4)
        ax.scatter(b['model'], y - (0.16 if same else 0), s=80, color=ORANGE, edgecolors='white', linewidths=1.2, zorder=5)
        e4 = 'dry' if dry(a) else f'{a["error"]:+.2f}'; ax.text(4.55, y, f'miss {e4} to {b["error"]:+.2f} m'.replace('-', '−'), va='center', fontsize=10); y += 1
    y += 0.35
h = [plt.Line2D([], [], color=INK, lw=3, label='Surveyed flood mark'), plt.Line2D([], [], ls='', marker='o', ms=9, color=BLUE, label='Before (S4)'), plt.Line2D([], [], ls='', marker='o', ms=9, mfc='white', mec=BLUE, mew=1.8, label='Before, mark dry (nearest water)'), plt.Line2D([], [], ls='', marker='o', ms=9, color=ORANGE, label='Corrected level (S5)')]
ax.legend(handles=h, loc='upper center', bbox_to_anchor=(0.5, -0.1), ncol=4, frameon=False, fontsize=9.5, handletextpad=0.5, columnspacing=1.4)
ax.set_yticks([t[0] for t in T]); ax.set_yticklabels([t[1] for t in T]); ax.set_ylim(y - 0.2, -0.6); ax.set_xlim(1.9, 5.45); ax.set_xticks([2, 2.5, 3, 3.5, 4, 4.5]); ax.set_xlabel('Peak water level, m NAVD88', color=MUTE)
ax.xaxis.grid(True, color=GRID); ax.set_axisbelow(True); ax.tick_params(length=0, colors=MUTE); [ax.spines[s].set_visible(False) for s in ax.spines]
fig.suptitle('Keyport, Sandy: the corrected level overshoots three of the four shore marks\nand leaves the marks behind the seawall 1.7 m short', x=0.02, ha='left', fontsize=13, fontweight='bold')
fig.tight_layout(rect=(0, 0, 1, 0.98)); fig.savefig(os.path.join(here, 'results', 'probe4-keyport.png'), facecolor='white')
