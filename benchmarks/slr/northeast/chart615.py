#!/usr/bin/env python3
"""EXP-2026-615 readout chart: the Eastwick / Tinicum hollow on the whole 1 m mosaic, and where its spill point is.
Reads the crop saved by the readout (SCREEN_DUMP/eastwick-crop.npz: z and f in cm, hollow mask, spill cells)."""
import os, numpy as np, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
from matplotlib.colors import LightSource
d = np.load(os.path.join(os.environ.get('SCREEN_DUMP', '/tmp/slr'), 'eastwick-crop.npz'))
z = d['z'][::4, ::4] / 100.0; H = d['H'][::4, ::4]; e0, n1 = d['origin']; sp = np.argwhere(d['sp'])
ny, nx = z.shape; ext = [e0 / 1e3, (e0 + nx * 4) / 1e3, (n1 - ny * 4) / 1e3, n1 / 1e3]
fig, ax = plt.subplots(figsize=(9, 8.5), facecolor='white')
zc = np.clip(z, -2, 5)
rgb = LightSource(315, 40).shade(zc, plt.cm.terrain, vert_exag=4, blend_mode='soft', vmin=-3, vmax=6)
rgb[z >= 4.49] = (0.93, 0.93, 0.93, 1)  # outside the 1 m domain (ground above 4 m on the 10 m DEM): not modelled here
ax.imshow(rgb, extent=ext)
ax.contourf(H.astype(float), levels=[0.5, 1.5], colors=['#e6550d'], alpha=0.45, extent=[ext[0], ext[1], ext[3], ext[2]], origin='upper')
for a, c in sp:
    ax.plot((e0 + c) / 1e3, (n1 - a) / 1e3, marker='o', ms=14, mfc='none', mec='yellow', mew=3)
    ax.annotate('1 m spill point 2.33 m NAVD88\n(lowest way in from tidal water)', ((e0 + c) / 1e3, (n1 - a) / 1e3), xytext=(25, 40),
                textcoords='offset points', color='black', fontsize=10, weight='bold', bbox=dict(fc='white', ec='none', alpha=0.85),
                arrowprops=dict(arrowstyle='->', color='black'))
ax.set_title('Eastwick / Tinicum hollow (Philadelphia) on 1 m lidar\norange = behind a spill at 2.33 m (3.5 km²); 2100 Intermediate tide 2.28 m does not reach it',
             fontsize=11.5, weight='bold')
ax.set_xlabel('UTM 18N easting (km)'); ax.set_ylabel('northing (km)')
fig.text(0.5, 0.01, 'USGS 3DEP 1 m, PA_17County_D24 + DE_DelawareValley_HD_2015 (bare earth; culverts, tide gates, pumps and levee openings not modelled). '
         'Hillshade of ground at 4 m display, colour = height (-2 to 5 m); light grey = ground above the 1 m domain (> 4 m). FloodSim EXP-2026-615 readout, 16 Dec 2026. Modelled, terrain only.', ha='center', fontsize=8, color='#444', wrap=True)
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'results', 'exp615-eastwick-spill.png'); fig.savefig(out, dpi=110, bbox_inches='tight'); print('wrote', out)
