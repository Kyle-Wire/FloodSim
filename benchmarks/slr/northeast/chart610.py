#!/usr/bin/env python3
"""Chart for EXP-2026-610 (northeast tide-on-land screen). Reads results/exp610-*.json and *-map.npz."""
import json, os
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import ListedColormap

HERE = os.path.dirname(os.path.abspath(__file__))
R = os.path.join(HERE, 'results')
LEV = ['today-2026', 'Intermediate-2050', 'Intermediate-Low-2100', 'Intermediate-2100', 'Intermediate-High-2100', 'High-2100']
LAB = ['Today\n(2026)', '2050\nInt', '2100\nInt-Low', '2100\nInt', '2100\nInt-High', '2100\nHigh']
SQKM_TO_ACRE = 247.105

d = {b: json.load(open(os.path.join(R, f'exp610-{b}.json'))) for b in ['phl-camden', 'nyc']}
c1 = json.load(open(os.path.join(R, 'exp610-check1m.json')))
regs = [('philadelphia-pa', 'phl-camden', 'Philadelphia, PA'), ('camden-nj', 'phl-camden', 'Camden County, NJ'), ('nyc-ny', 'nyc', 'New York City, NY')]

fig = plt.figure(figsize=(16, 11), facecolor='white')
gs = fig.add_gridspec(2, 3, height_ratios=[1.25, 1], hspace=0.32, wspace=0.18)
cmap = ListedColormap(['#f2f2f2', '#9ecae1', '#3182bd', '#e6550d', '#bdbdbd'])
views = {'phl-camden': [(-75.30, -74.92, 39.84, 40.06), (-75.15, -74.85, 39.84, 40.02)], 'nyc': [(-74.27, -73.70, 40.49, 40.92)]}
picks = {'philadelphia-pa': ['phl-eastwick', 'phl-south-delaware'], 'camden-nj': ['camden-cooper-mouth', 'camden-pennsauken'],
         'nyc-ny': ['nyc-staten-east-shore', 'nyc-broad-channel']}
for k, (rid, box, title) in enumerate(regs):
    ax = fig.add_subplot(gs[0, k])
    m = np.load(os.path.join(R, f'exp610-{box}-map.npz'))
    cls = m['cls'].astype(int); cls[(cls == 0) & (m['creg'] == 0)] = 0
    c, a, f, e = m['transform']
    ny, nx = cls.shape
    ext = [c, c + nx * a, f + ny * e, f]
    ax.imshow(cls, cmap=cmap, vmin=-0.5, vmax=4.5, extent=ext, interpolation='nearest')
    v = views[box][0 if rid != 'camden-nj' else 1] if box == 'phl-camden' else views[box][0]
    ax.set_xlim(v[0], v[1]); ax.set_ylim(v[2], v[3]); ax.set_aspect(1 / np.cos(np.radians((v[2] + v[3]) / 2)))
    ax.set_title(title, fontsize=13, weight='bold')
    ax.tick_params(labelsize=8)
    for p in picks[rid]:
        h = c1[p]['hollow_10m']; r = c1[p]['check_1m']; r = r.get('second', r)
        ok = abs(r['diff_m']) <= 0.15
        ax.plot(h['lon'], h['lat'], marker='o', ms=11, mfc='none', mec='k', mew=2)
        ax.annotate(f"{p.split('-', 1)[1].replace('-', ' ')}\nspill 10 m {h['spill_m']*3.281:.1f} ft, 1 m {r['spill_1m']*3.281:.1f} ft"
                    + ('' if ok else '  (1 m differs)'), (h['lon'], h['lat']), xytext=(8, 8), textcoords='offset points', fontsize=8,
                    bbox=dict(fc='white', ec='k' if ok else 'red', alpha=0.9))
    if k == 0:
        from matplotlib.patches import Patch
        fig.legend(handles=[Patch(color=cmap(1), label="Tidal water / below today's high tide"), Patch(color=cmap(2), label='Land the tide reaches (open)'),
                           Patch(color=cmap(3), label='Land reached only over a spill (hollow)'), Patch(color=cmap(4), label='Bathtub-only: low but not connected')],
                  loc='upper center', bbox_to_anchor=(0.5, 0.955), ncol=4, fontsize=10, framealpha=0.95)
    ax = fig.add_subplot(gs[1, k])
    rr = d[box]['regions'][rid]
    x = np.arange(len(LEV))
    op = [rr[l]['reached_km2'] - rr[l]['behind_km2'] for l in LEV]
    be = [rr[l]['behind_km2'] for l in LEV]
    bo = [rr[l]['bathtub_only_km2'] for l in LEV]
    ax.bar(x, op, color=cmap(2), label='reached, open')
    ax.bar(x, be, bottom=op, color=cmap(3), label='reached over a spill')
    ax.bar(x, bo, bottom=np.add(op, be), color=cmap(4), label='bathtub-only (not reached)')
    for i in range(len(LEV)):
        tot = op[i] + be[i] + bo[i]
        ax.text(i, tot, f'{op[i]+be[i]:.1f}', ha='center', va='bottom', fontsize=9, weight='bold')
    ax.set_xticks(x); ax.set_xticklabels(LAB, fontsize=9)
    ax.set_ylabel('land above today\'s high tide, km²  (1 km² = 247 acres)', fontsize=9)
    ax.grid(axis='y', alpha=0.3)
    lv = d[box]['levels']['Intermediate-2100']
    ax.set_title('Area by sea level (bold = land the tide reaches, km²)\n2100 Int high tide: ' + ', '.join(f"{v*3.281:.1f} ft" for v in lv.values()) + ' NAVD88',
                 fontsize=9)
    if k == 0:
        ax.legend(fontsize=8, loc='upper left')
fig.suptitle('EXP-2026-610: where the daily high tide reaches land in northeast-1 as the sea rises (MODELLED terrain screen, not a flood run)', fontsize=14, weight='bold')
fig.text(0.5, 0.015, "Terrain: USGS 3DEP 1/3 arc-second (~10 m) DEM, top-row circles re-measured on 3DEP 1 m lidar (PA_17County_D24 / DE_DelawareValley_HD_2015 / NY_CMPG_2013). "
         "Water: NOAA CO-OPS MHHW (1983-2001 epoch) + 2022 Interagency rise at Philadelphia 8545240, Battery 8518750, Kings Point 8516945, Sandy Hook 8531680. "
         "Connected fill from tidal water (no levees, tide gates, culverts or drains known to the DEM). Maps at 2100 Intermediate. FloodSim branch claude/project-thread-hilgeo, 16 Dec 2026.",
         ha='center', fontsize=8, wrap=True)
out = os.path.join(R, 'exp610-northeast-screen.png')
fig.savefig(out, dpi=110, bbox_inches='tight')
print(out)
