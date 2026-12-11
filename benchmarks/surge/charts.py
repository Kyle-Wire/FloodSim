"""Charts for the storm surge baseline (FASTLOOP.md step 0). python benchmarks/surge/charts.py <out dir>"""
import json, math, os, sys, statistics as S
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap, TwoSlopeNorm
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else here
B = json.load(open(os.path.join(here, 'data', 'baseline.json'))); M = [m for m in B['marks'] if m['gauge2_km'] <= 60]
G = {k: g for k, g in json.load(open(os.path.join(here, 'data', 'sandy-coops-peaks.json'))).items() if g.get('navd')}
INK, MUTE, BLUE, ORANGE, GRID = '#191919', '#666666', '#257de0', '#f47230', '#e6e6e6'
plt.rcParams.update({'font.family': 'DejaVu Sans', 'font.size': 11, 'axes.edgecolor': GRID, 'text.color': INK, 'axes.labelcolor': MUTE, 'xtick.color': MUTE, 'ytick.color': MUTE})
IN = 39.3701
med = lambda r, k='err': S.median(abs(x[k]) for x in r)
def km(a, b, c, d):
    p = math.pi / 180; return 6371 * math.hypot((d - b) * p * math.cos((a + c) * p / 2), (c - a) * p)
GC = {k: g for k, g in G.items() if g['complete']}
def blend(m):
    n = sorted((km(m['lat'], m['lon'], g['lat'], g['lon']), k) for k, g in GC.items()); (d1, k1), (d2, k2) = n[0], n[1]
    return GC[k1]['peak'] + (GC[k2]['peak'] - GC[k1]['peak']) * d1 / (d1 + d2) - m['wse']
clip = [m for m in M if not m['gauge_ok']]
rows = [('All marks within 60 km of a gauge', med(M), len(M)), ('Within 20 km of the gauge', med([m for m in M if m['gauge2_km'] <= 20]), sum(m['gauge2_km'] <= 20 for m in M)),
        ('Within 10 km of the gauge', med([m for m in M if m['gauge2_km'] <= 10]), sum(m['gauge2_km'] <= 10 for m in M)), None,
        ('Bay or harbor shore', med([m for m in M if m['water'] == 'bay or harbor']), sum(m['water'] == 'bay or harbor' for m in M)),
        ('Tidal river or creek', med([m for m in M if m['water'] == 'tidal river or creek']), sum(m['water'] == 'tidal river or creek' for m in M)),
        ('Sound shore', med([m for m in M if m['water'] == 'sound']), sum(m['water'] == 'sound' for m in M)),
        ('Open ocean shore (waves: not modeled)', med([m for m in M if m['water'] == 'open ocean']), sum(m['water'] == 'open ocean' for m in M)), None,
        ('Nearest Sandy Hook: app today (gauge died early)', med(clip, 'err_app'), len(clip)),
        ('Same marks, fix S1 (skip the dead gauge)', med(clip), len(clip)), None,
        ('All marks, lead S2 (blend the two nearest gauges)', S.median(abs(blend(m)) for m in M), len(M))]
fig, ax = plt.subplots(figsize=(10, 6.2), dpi=200); y = 0; ticks = []
for r in rows:
    if r is None: y += 0.55; continue
    v = r[1] * IN; ax.barh(y, v, height=0.62, color=BLUE); ax.text(v + 0.4, y, f'{v:.1f} in', va='center', fontsize=11, color=INK)
    ticks.append((y, f'{r[0]}  (n = {r[2]})')); y += 1
ax.axvline(12, color=INK, lw=1, ls=(0, (4, 3))); ax.text(12.2, -0.75, 'pass line: 1 ft', fontsize=10, color=INK, va='center')
ax.set_yticks([t[0] for t in ticks]); ax.set_yticklabels([t[1] for t in ticks], color=INK); ax.invert_yaxis(); ax.set_xlim(0, 30)
ax.set_xlabel('Median miss, inches'); ax.xaxis.grid(True, color=GRID); ax.set_axisbelow(True)
for s in ('top', 'right', 'left'): ax.spines[s].set_visible(False)
ax.tick_params(length=0)
fig.suptitle('Hurricane Sandy: nearest tide gauge peak against the surveyed flood marks', x=0.02, ha='left', fontsize=13, fontweight='bold')
fig.text(0.02, 0.005, 'No flood model here: this is the water level FloodSim would hold on its tidal edge.\nUSGS high-water marks, NOAA tide gauges. Sandy is a spent tuning event.', fontsize=8.5, color=MUTE)
fig.tight_layout(rect=(0, 0.06, 1, 0.95)); fig.savefig(os.path.join(out, '01-surge-baseline-bars.png'), facecolor='white'); plt.close(fig)

# map: error at each mark (diverging: orange = the water stood higher than the gauge, blue = lower)
cm = LinearSegmentedColormap.from_list('d', ['#0f4a96', BLUE, '#d9d9d9', ORANGE, '#a8430f'])
fig, axs = plt.subplots(1, 2, figsize=(12.5, 6.4), dpi=200, gridspec_kw={'width_ratios': [1.55, 1]})
for ax, (w, e, s, n), title in ((axs[0], (-74.6, -69.8, 39.2, 42.2), 'New Jersey to Cape Cod'), (axs[1], (-74.35, -73.55, 40.35, 40.95), 'New York Harbor (zoom)')):
    mm = [m for m in M if w <= m['lon'] <= e and s <= m['lat'] <= n]
    sc = ax.scatter([m['lon'] for m in mm], [m['lat'] for m in mm], c=[-m['err'] * 3.28084 for m in mm], cmap=cm, norm=TwoSlopeNorm(0, -4, 4), s=26, edgecolors='white', linewidths=0.6, zorder=3)
    for k, g in G.items():
        if not (w <= g['lon'] <= e and s <= g['lat'] <= n): continue
        ok = g.get('complete'); ax.scatter([g['lon']], [g['lat']], marker='^', s=110, c=INK if ok else 'white', edgecolors=INK, linewidths=1.4, zorder=4)
        ax.annotate(f"{g['name']}\n{g['peak'] * 3.28084:.1f} ft" + ('' if ok else ' (stopped early)'), (g['lon'], g['lat']), xytext=(7, 7), textcoords='offset points', fontsize=8, color=INK, zorder=5,
                    bbox=dict(boxstyle='round,pad=0.2', fc='white', ec='none', alpha=0.85))
    ax.set_xlim(w, e); ax.set_ylim(s, n); ax.set_aspect(1 / math.cos(math.radians((s + n) / 2))); ax.set_title(title, loc='left', fontsize=11, color=INK)
    ax.grid(True, color=GRID); ax.set_axisbelow(True); ax.tick_params(length=0, labelsize=8)
    for sp in ax.spines.values(): sp.set_color(GRID)
cb = fig.colorbar(sc, ax=axs, orientation='horizontal', fraction=0.045, pad=0.08, aspect=50); cb.outline.set_visible(False)
cb.set_label('Mark minus gauge peak, feet   (orange: the water stood higher than the gauge said; blue: lower; gray: within a few inches)')
fig.suptitle('Hurricane Sandy: where the nearest tide gauge is a good stand-in for the flood, and where it is not', x=0.02, ha='left', fontsize=13, fontweight='bold')
fig.text(0.02, 0.012, 'Dots: 836 USGS high-water marks. Triangles: NOAA tide gauges with their peak (NAVD88); the hollow one, Sandy Hook, stopped reporting before the peak. No coastline is drawn: the marks trace the shore.', fontsize=8.5, color=MUTE)
fig.savefig(os.path.join(out, '02-surge-baseline-map.png'), facecolor='white', bbox_inches='tight'); plt.close(fig)
print('ok')
