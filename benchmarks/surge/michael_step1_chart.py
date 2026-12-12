"""Chart 15: Michael 2018 TEST half, edge level minus mark, gauge vs nearest USGS sensor (EXP-2026-407)."""
import csv, json, os, statistics as S, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
H = os.path.dirname(os.path.abspath(__file__)); IN = 1 / 0.0254
R = list(csv.DictReader(open(os.path.join(H, 'residuals', 'michael-step1.csv'))))
fig, (a, b) = plt.subplots(1, 2, figsize=(13, 5.5), dpi=150, gridspec_kw=dict(width_ratios=[1, 1.4]))
grp = [('bay / harbor / river\n(counts toward the line)', [r for r in R if r['wave'] == 'False']), ('open coast, wave-flagged\n(scored apart)', [r for r in R if r['wave'] == 'True'])]
x = range(len(grp)); w = 0.36
for k, (key, col, lab) in enumerate((('err_gauge', '#3b6fb6', 'NOAA gauge peak'), ('err_sensor', '#e08a00', 'nearest USGS sensor peak (>= 0.5 km)'))):
    v = [S.median(abs(float(r[key])) for r in g) * IN for _, g in grp]
    bars = a.bar([i + (k - 0.5) * w for i in x], v, w, color=col, label=lab)
    for bb, vv in zip(bars, v): a.text(bb.get_x() + bb.get_width() / 2, vv + 0.4, f'{vv:.0f} in', ha='center', fontsize=9)
a.set_xticks(list(x)); a.set_xticklabels([f'{n}\n{len(g)} marks, {len({r["cell"] for r in g})} cells' for n, g in grp], fontsize=8)
a.set_ylabel('median miss, inches'); a.legend(fontsize=8, loc='upper right', bbox_to_anchor=(1, 0.88)); a.set_title('Typical miss of each edge level', fontsize=10)
a.set_ylim(0, 30); a.text(0.5, 27.5, 'pass needed: sensor at least 2 in BELOW gauge (left pair)', fontsize=8, ha='center', color='#555')
for r in R:
    c = '#999' if r['wave'] == 'True' else '#222'
    b.plot([float(r['err_gauge']) * IN, float(r['err_sensor']) * IN], [float(r['sensor_km'])] * 2, c=c, lw=0.6, alpha=0.6)
b.scatter([float(r['err_gauge']) * IN for r in R], [float(r['sensor_km']) for r in R], s=14, c='#3b6fb6', label='gauge edge', zorder=3)
b.scatter([float(r['err_sensor']) * IN for r in R], [float(r['sensor_km']) for r in R], s=14, c='#e08a00', label='sensor edge', zorder=3)
b.axvline(0, c='k', lw=0.8); b.set_xlabel('edge level minus mark, inches (negative = edge too low)'); b.set_ylabel('distance from mark to the sensor used, km')
b.set_title('Every mark: both edges read low; sensors sit ~9-11 km away', fontsize=10); b.legend(fontsize=8)
fig.suptitle('Hurricane Michael 2018, TEST half (81 scorable marks): local sensors do NOT beat the gauge (verdict: does not hold)\n'
             'Gap: 81 of 195 TEST marks scorable; 2 of the 3 picked model boxes have no complete gauge within 60 km', fontsize=10)
fig.tight_layout(); fig.savefig(os.path.join(H, 'results', '15-surge-michael-step1.png'))
