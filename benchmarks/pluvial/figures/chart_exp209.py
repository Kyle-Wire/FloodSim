"""Chart for EXP-2026-209: DEP Moderate stormwater flood map around Wallabout St/Throop Ave with FloodNet 30 Oct 2025 peaks,
and peak by DEP class over all non-tidal FloodNet sensors. Usage: python -I chart_exp209.py <gdb root> <exp209 dir> <out png>"""
import glob, json, os, sys
import numpy as np, pyogrio, shapely, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
from pyproj import Transformer
SRC, D, OUT = sys.argv[1:4]
FT = 0.3048
rows = json.load(open(os.path.join(D, 'exp209-rows.json')))
tr = Transformer.from_crs('EPSG:4326', 'EPSG:2263', always_xy=True)
w = [r for r in rows if r['name'] == 'BK - Wallabout St/Throop Ave'][0]
cx, cy = tr.transform(w['lon'], w['lat']); R = 1600 / FT
g = glob.glob(os.path.join(SRC, '*Moderate*Current*/*.gdb'))[0]
df = pyogrio.read_dataframe(g, bbox=(cx - R, cy - R, cx + R, cy + R))
fig, ax = plt.subplots(1, 2, figsize=(14, 6.6), gridspec_kw={'width_ratios': [1.25, 1]})
a = ax[0]
for geom, c in zip(df.geometry, df['Flooding_Category']):
    for p in getattr(shapely.force_2d(geom), 'geoms', [geom]):
        x, y = p.exterior.xy
        a.fill((np.array(x) - cx) * FT, (np.array(y) - cy) * FT, color='#9ecae1' if c == 1 else '#2171b5', lw=0)
near = []
for r in rows:
    x, y = tr.transform(r['lon'], r['lat']); dx, dy = (x - cx) * FT, (y - cy) * FT
    if abs(dx) < 1600 and abs(dy) < 1600:
        near.append(r)
        sc = a.scatter(dx, dy, s=90, c=[r['peak_oct30_in']], cmap='YlOrRd', vmin=0, vmax=20, edgecolor='k', zorder=5)
        if r['peak_oct30_in'] > 0 or r['name'] == 'BK - Morgan Ave/Johnson Ave':
            off = {'BK - Lee Ave/Middleton St': (-60, 14), 'BK - Walton St/Marcy Ave': (20, -40), 'BK - Wythe Ave/Wallabout St': (-10, 14), 'BK - Kent Ave/Wallabout St': (-30, -24)}.get(r['name'], (6, 4))
            a.annotate(f"{r['name'].split(' - ')[1]} {r['peak_oct30_in']:.1f} in", (dx, dy), xytext=off, textcoords='offset points', fontsize=7.5, arrowprops=dict(arrowstyle='-', lw=0.6, color='k'))
a.text(-1550, -1500, 'unlabelled dots: FloodNet sensors that read 0 in that night', fontsize=7.5)
a.set_xlim(-1600, 1600); a.set_ylim(-1600, 1600); a.set_aspect('equal')
a.set_xlabel('m east of Wallabout St/Throop Ave'); a.set_ylabel('m north')
a.set_title('DEP Moderate stormwater map (2.13 in/hr, current sea level; MODELLED)\nlight = 4 in-1 ft, dark = 1 ft+; dots = FloodNet peak 30 Oct 2025 (OBSERVED)', fontsize=9.5)
plt.colorbar(sc, ax=a, label='FloodNet peak depth, in (30 Oct 2025)', shrink=0.8)
b = ax[1]
nt = [r for r in rows if not r['tidal']]
labels = ['outside DEP flooding', 'DEP 4 in-1 ft', 'DEP 1 ft+']
for c in (0, 1, 2):
    v = np.array([r['peak_oct30_in'] for r in nt if r['moderate_15m'] == c])
    jit = np.random.default_rng(c).uniform(-0.25, 0.25, len(v))
    b.scatter(c + jit, v, s=12, alpha=0.6, color=['#999', '#9ecae1', '#2171b5'][c])
    b.text(c, 30.5, f'n={len(v)}\nwet>=4 in: {np.mean(v >= 4):.0%}', ha='center', fontsize=8.5)
dev = [r for r in nt if r['dev10']]
for r in dev:
    b.scatter(r['moderate_15m'], r['peak_oct30_in'], s=60, facecolor='none', edgecolor='crimson', lw=1.5)
b.set_xticks([0, 1, 2], labels); b.set_ylim(-1, 34); b.set_ylabel('FloodNet peak depth, in (30 Oct 2025, OBSERVED)')
b.set_title(f'{len(nt)} non-tidal FloodNet sensors installed before 30 Oct 2025\nDEP class within 15 m; red rings = our 10 DEV sensors', fontsize=9.5)
fig.suptitle('EXP-2026-209: the city\'s full-sewer model floods Wallabout 1 ft+, but floods most FloodNet sites (they are placed at flood spots)', fontsize=11)
fig.text(0.01, 0.01, 'Sources: NYC DEP Stormwater Flood Maps (NYC Open Data 9i7c-xyvv, 2024; model output); FloodNet sensors kb2e-tjy3 and events aq7i-eu5q (observed). FloodSim ponding cycle 3, 16 Dec 2026. DEV storm only.', fontsize=7.5)
fig.tight_layout(rect=(0, 0.03, 1, 0.95)); fig.savefig(OUT, dpi=130)
print('near', [(r['name'], r['peak_oct30_in'], r['moderate_15m']) for r in near])
