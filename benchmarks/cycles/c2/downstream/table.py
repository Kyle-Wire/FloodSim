# downstream.json -> downstream.csv (asked columns first, then context) and downstream.png
import json, os, csv, numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from scipy.stats import spearmanr
AB = {'Colorado': 'CO', 'South Dakota': 'SD', 'Alabama': 'AL', 'Minnesota': 'MN', 'West Virginia': 'WV', 'Pennsylvania': 'PA', 'New York': 'NY', 'New Hampshire': 'NH', 'Tennessee': 'TN', 'California': 'CA'}
HERE = os.path.dirname(os.path.abspath(__file__)); R = json.load(open(os.path.join(HERE, 'downstream.json')))
COLS = ['site', 'state', 'g3_error_m', 'bed_deficit_m', 'deficit_grade', 'hump_m', 'sill_dist_m', 'min_width_m', 'width_ratio', 'crossings_1km', 'outlet_dist_m', 'slope_break', 'g3_wse_excess_300m',
        'hump_stem_m', 'stem_low_at_gauge_m', 'adverse_rise_m', 'adverse_rise_dist_m', 'osm_ways_in_domain', 'screen_crossings_1km', 'bed_low_1km_m', 'min_width_dist_m', 'width_gauge_m', 'lidar_min_width_m', 'lidar_min_width_dist_m', 'lidar_width_gauge_m', 'lidar_width_ratio',
        'slope_up', 'slope_down', 'g3_wse_300m', 'lidar_ws_300m', 'lidar_low_m', 'outlet_how', 'gauge_off_stem_m', 'highest_step_m3s', 'stem_src', 'crossings', 'error']
with open(os.path.join(HERE, 'downstream.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(COLS)
    for o in R: w.writerow(['' if o.get(c) is None else ('; '.join(o[c]) if isinstance(o.get(c), list) else o[c]) for c in COLS])
rho = {}
for c in ('bed_deficit_m', 'hump_m', 'adverse_rise_m', 'min_width_m', 'width_ratio', 'crossings_1km', 'screen_crossings_1km', 'outlet_dist_m', 'slope_break', 'g3_wse_excess_300m', 'hump_stem_m'):
    p = [(o['g3_error_m'], o[c]) for o in R if o.get(c) is not None]
    if len(p) >= 5: r, pv = spearmanr(*zip(*p)); rho[c] = dict(n=len(p), rho=round(float(r), 2), p=round(float(pv), 3))
json.dump(rho, open(os.path.join(HERE, 'spearman.json'), 'w'), indent=1); print(json.dumps(rho))
fig, ax = plt.subplots(1, 3, figsize=(15, 4.8))
for a, c, xl in zip(ax, ('hump_m', 'adverse_rise_m', 'min_width_m'), ('hump_m: highest stem bed 5-1000 m below, above the gauge lidar low (m)', 'adverse rise: largest climb of the bed below the gauge (m)', 'min_width_m: narrowest G3 wetted width 20-1000 m below (m)')):
    for o in R:
        if o.get(c) is None: continue
        col = {'measured low-flow': '#1f618d', 'measured all-flow': '#5dade2', 'estimated': '#e67e22'}.get(o.get('deficit_grade'), '#888')
        a.scatter(o[c], o['g3_error_m'], s=60, color=col, edgecolor='k', zorder=3); a.annotate(f"{AB[o['state']]} {o['site']}", (o[c], o['g3_error_m']), fontsize=7.5, xytext=(4, 3), textcoords='offset points')
    a.axhline(0, color='#888', lw=.8); a.set_xlabel(xl, fontsize=8.5); a.set_ylabel('G3 error (m, + = model high)'); a.grid(alpha=.3)
    if c in rho: a.set_title(f"Spearman rho {rho[c]['rho']:+.2f} (p {rho[c]['p']:.2f}, n {rho[c]['n']})", fontsize=9)
from matplotlib.lines import Line2D
ax[0].legend(handles=[Line2D([], [], marker='o', ls='', color=c, markeredgecolor='k', label=l) for l, c in (('bed measured, low flow', '#1f618d'), ('bed measured, all flows', '#5dade2'), ('bed estimated (corrected)', '#e67e22'))], fontsize=7.5, title='point colour', title_fontsize=7.5)
fig.suptitle('P10 step 2: downstream of the 10 fast-loop DEV gauges, against the G3 error (n = 10: a screen, not a test)', fontsize=10.5); fig.tight_layout(); fig.savefig(os.path.join(HERE, 'downstream.png'), dpi=130)
