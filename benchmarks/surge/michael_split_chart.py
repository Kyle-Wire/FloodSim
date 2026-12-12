"""Chart 14: Michael 2018 location-only split and the picked boxes (no elevations exist in the inputs)."""
import json, os, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from matplotlib.patches import Rectangle
H = os.path.dirname(os.path.abspath(__file__))
L = json.load(open(os.path.join(H, 'data', 'michael-marks-loc.json'), encoding='utf-8'))['marks']
S = json.load(open(os.path.join(H, 'sites-michael.json')))['sites']
SEN = [s for s in json.load(open(os.path.join(H, 'data', 'storm2-counts.json')))['storms']['2018 Michael']['sensors'] if s['state'] == 'FL' and s['kind'] == 'water level' and s['data_files']]
fig, ax = plt.subplots(figsize=(12, 6.5), dpi=150)
for b, c, lab in (('SEALED', '#c9c9c9', 'SEALED mark (unread, final exam)'), ('TEST', '#3b6fb6', 'TEST mark')):
    m = [x for x in L if x['bucket'] == b]; ax.scatter([x['lon'] for x in m], [x['lat'] for x in m], s=9, c=c, label=f'{lab}: {len(m)}', zorder=2)
ax.scatter([s['lon'] for s in SEN], [s['lat'] for s in SEN], marker='^', s=40, c='#e08a00', edgecolor='k', lw=0.4, label='USGS water-level sensor with data file', zorder=3)
for c in S:
    w, s_, e, n = c['box']; col = '#1a9850' if c['fast'] else ('#7b3294' if c['eligible'] else None)
    if not col: continue
    ax.add_patch(Rectangle((w, s_), e - w, n - s_, fill=False, ec=col, lw=2.2, zorder=4))
    ax.annotate(f"{c['id']}\n{c['water'].split(',')[0]}, {c['marks']} marks{' (waves)' if c['wave_flag'] else ''}" + ('' if c['fast'] else '\neligible, not picked'),
                (e, n) if c['id'] != 'FL-999--2111' else (w, s_), xytext=(8, 8) if c['id'] != 'FL-999--2111' else (-150, -40), textcoords='offset points', fontsize=8, color=col, zorder=5)
ax.plot([], [], c='#1a9850', lw=2.2, label='picked box (model runs)'); ax.plot([], [], c='#7b3294', lw=2.2, label='eligible, not picked')
ax.set_xlabel('longitude'); ax.set_ylabel('latitude'); ax.set_aspect(1 / 0.87)
ax.set_title('Hurricane Michael 2018, Florida: high-water marks split by location before any level was read\n'
             'Split unit = 3 x 4 km cell (seed 31). Only 4 TEST boxes have a sensor within 5 km; only 2 of them are not open coast', fontsize=10)
ax.text(0.01, 0.01, 'Gap: open-coast (wave-flagged) marks dominate; the physics pass line rests on 2 boxes (sound, river).\nAll picked boxes share one NOAA gauge (Apalachicola 8728690, 38-89 km away).',
        transform=ax.transAxes, fontsize=8, va='bottom', bbox=dict(fc='white', ec='#999'))
ax.legend(loc='upper right', fontsize=8); ax.grid(alpha=0.3)
fig.tight_layout(); fig.savefig(os.path.join(H, 'results', '14-surge-michael-split.png'))
