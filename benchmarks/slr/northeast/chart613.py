#!/usr/bin/env python3
"""Chart for EXP-2026-613 / 615: tide reach on 1 m lidar vs the 10 m screen (EXP-610), northeast-1.

Reads results/exp610-{nyc,phl-camden}.json, results/exp613-nyc-1m.json, results/exp615-phl-camden-1m.json and the 8 m
class maps reach1m-<box>-cls8.npz (SCREEN_DUMP, scratch). Writes results/exp613-615-tide-reach-1m.png.
"""
import json, os
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import ListedColormap
from matplotlib.patches import Patch

HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, 'results')
DUMP = os.environ.get('SCREEN_DUMP', '/tmp/slr')
LEV = ['today-2026', 'Intermediate-2050', 'Intermediate-2100', 'High-2100']
LAB = ['Today (2026)', '2050 Int', '2100 Int', '2100 High']
S10 = {b: json.load(open(os.path.join(R, f'exp610-{b}.json')))['regions'] for b in ['nyc', 'phl-camden']}
S1 = {'nyc': json.load(open(os.path.join(R, 'exp613-nyc-1m.json')))['regions']}
if os.path.exists(os.path.join(R, 'exp615-phl-camden-1m.json')):
    S1['phl-camden'] = json.load(open(os.path.join(R, 'exp615-phl-camden-1m.json')))['regions']
regs = [('philadelphia-pa', 'phl-camden', 'Philadelphia, PA'), ('camden-nj', 'phl-camden', 'Camden County, NJ'), ('nyc-ny', 'nyc', 'New York City, NY')]

fig = plt.figure(figsize=(17, 10.5), facecolor='white')
gs = fig.add_gridspec(2, 3, height_ratios=[1.35, 1], hspace=0.3, wspace=0.2)
cmap = ListedColormap(['#f4f4f4', '#9ecae1', '#3182bd', '#e6550d', '#a6a6a6'])
views = {'philadelphia-pa': (476000, 500000, 4407000, 4434000), 'camden-nj': (484000, 504000, 4404000, 4428000),
         'nyc-ny': (562000, 608000, 4480000, 4532000)}
for k, (rid, box, title) in enumerate(regs):
    ax = fig.add_subplot(gs[0, k])
    f = os.path.join(DUMP, f'reach1m-{box}-cls8.npz')
    if os.path.exists(f):
        m = np.load(f); cls = m['cls']; res = int(m['res']); e0, n1 = int(m['e_min']), int(m['n_max'])
        ny, nx = cls.shape
        ax.imshow(cls, cmap=cmap, vmin=-0.5, vmax=4.5, extent=[e0 / 1e3, (e0 + nx * res) / 1e3, (n1 - ny * res) / 1e3, n1 / 1e3], interpolation='nearest')
    v = views[rid]; ax.set_xlim(v[0] / 1e3, v[1] / 1e3); ax.set_ylim(v[2] / 1e3, v[3] / 1e3); ax.set_aspect('equal')
    ax.set_title(f'{title}: 2100 Intermediate on 1 m lidar', fontsize=12, weight='bold')
    ax.set_xlabel('UTM 18N easting (km)', fontsize=9); ax.set_ylabel('northing (km)', fontsize=9); ax.tick_params(labelsize=8)
    ax.text(0.02, 0.02, 'map shows the whole 1 m box (neighbouring\ncounties too); km² below count this region only',
            transform=ax.transAxes, fontsize=7.5, color='#444', va='bottom', bbox=dict(fc='white', ec='none', alpha=0.8))
fig.legend(handles=[Patch(color='#9ecae1', label="tidal water today (at or below today's MHHW)"),
                    Patch(color='#3182bd', label='land reached by the daily high tide, open ground'),
                    Patch(color='#e6550d', label='land reached, behind a spill (fills only over the rim)'),
                    Patch(color='#a6a6a6', label='low ground the tide cannot reach over land (bathtub only)')],
           loc='upper center', ncol=4, fontsize=10, frameon=False, bbox_to_anchor=(0.5, 0.965))
for k, (rid, box, title) in enumerate(regs):
    ax = fig.add_subplot(gs[1, k])
    x = np.arange(len(LEV)); w = 0.38
    a = [S10[box][rid][ln]['reached_km2'] for ln in LEV]
    ax.bar(x - w / 2, a, w, color='#bdbdbd', label='10 m DEM screen (EXP-610)')
    if box in S1:
        b = [S1[box][rid][ln]['reached_km2'] for ln in LEV]; bb = [S1[box][rid][ln]['behind_km2'] for ln in LEV]
        ax.bar(x + w / 2, b, w, color='#3182bd', label='1 m lidar (this cycle)')
        ax.bar(x + w / 2, bb, w, color='#e6550d', label='of which behind a spill (1 m)')
        for i in range(len(LEV)):
            ax.text(x[i] + w / 2, b[i], f'{b[i]:.1f}', ha='center', va='bottom', fontsize=8.5)
    for i in range(len(LEV)):
        ax.text(x[i] - w / 2, a[i], f'{a[i]:.1f}', ha='center', va='bottom', fontsize=8.5, color='#555')
    ax.set_xticks(x); ax.set_xticklabels(LAB, fontsize=9); ax.set_ylabel('land reached (km²)', fontsize=9)
    ax.set_title(f'{title}: land the daily high tide reaches', fontsize=11)
    ax.spines[['top', 'right']].set_visible(False)
    if k == 0:
        ax.legend(fontsize=8.5, frameon=False, loc='upper left')
fig.suptitle('Where the daily high tide reaches land in northeast-1: 1 m lidar against the 10 m screen  (modelled, terrain only)',
             fontsize=14, weight='bold', y=0.995)
fig.text(0.5, 0.005, "Connected fill (priority flood) on USGS 3DEP 1 m lidar: NYC NY_CMPG_2013 + NY_LongIsland_Z18_2014; Philadelphia PA_17County_D24; "
         "Camden DE_DelawareValley_HD_2015. Water level = NOAA MHHW (1983-2001 epoch, NAVD88) + 2022 Interagency rise at the nearest gauge. "
         "No levees, tide gates, pumps or drains beyond what the bare-earth lidar shows. FloodSim EXP-2026-613/615, 16 Dec 2026.",
         ha='center', fontsize=8, color='#444', wrap=True)
out = os.path.join(R, 'exp613-615-tide-reach-1m.png')
fig.savefig(out, dpi=110, bbox_inches='tight'); print('wrote', out)
