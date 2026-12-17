"""EXP-2026-116 map: northeast-1 river gauges by bucket (metadata only)."""
import json, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from inventory import REGIONS
d = json.load(open('gauges.json'))['gauges']
fig, ax = plt.subplots(figsize=(9, 10), dpi=110)
for rid, r in REGIONS.items():
    x0, y0, x1, y1 = r['bbox']; ax.add_patch(plt.Rectangle((x0, y0), x1 - x0, y1 - y0, fill=False, lw=1.6, ec='#444'))
    ax.text(x0, y1 + 0.02, rid, fontsize=10, weight='bold', color='#222')
sty = {'DEV': ('o', '#1f77b4', 'DEV (non-tidal, USGS id)'), 'TEST': ('s', '#d62728', 'TEST (held out, not read)'),
       'unused (tidal or no USGS id)': ('x', '#888', 'tidal or no USGS id (not a river test)')}
for b, (m, c, lab) in sty.items():
    p = [g for g in d if g['bucket'] == b]
    ax.scatter([g['lon'] for g in p], [g['lat'] for g in p], marker=m, c=c, s=34 if b != 'DEV' else 26, label=f'{lab}: {len(p)}', zorder=3)
for g in d:
    if g['region'] != 'vd-river-ne' and g['bucket'] in ('DEV', 'TEST'):
        ax.annotate(g['name'].split(' at ')[0].split(' near ')[0][:22], (g['lon'], g['lat']), fontsize=7, xytext=(4, 3), textcoords='offset points')
ax.set_xlabel('longitude'); ax.set_ylabel('latitude'); ax.set_aspect(1 / 0.77); ax.grid(alpha=.3)
ax.set_title('River gauges for the northeast-1 river test (EXP-2026-116)\nNWS NWPS gauge metadata, read 16 Dec 2026; boxes = region bounding boxes (approx.); band = 40 km', fontsize=10)
ax.legend(loc='lower right', fontsize=8, framealpha=.9)
plt.tight_layout(); plt.savefig('inventory.png')
