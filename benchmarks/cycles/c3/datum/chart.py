"""EXP-2026-110 chart: datum.json -> datum.png. No pass line is drawn; the river thread scores it."""
import json, pathlib, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
H = pathlib.Path(__file__).resolve().parent; S = json.load(open(H / 'datum.json'))['sites']
S = sorted(S, key=lambda s: (s.get('D_usgs') is None, s.get('D_usgs') if s.get('D_usgs') is not None else 0))
plt.rcParams.update({'font.family': 'Segoe UI', 'font.size': 10, 'text.color': '#191919', 'axes.labelcolor': '#666666', 'xtick.color': '#666666', 'ytick.color': '#191919'})
f, a = plt.subplots(figsize=(9.5, 9.2), dpi=170); n = len(S)
for k, (key, col, mk, lab) in enumerate((('D_usgs', '#257de0', 'o', 'D: DEM low at the rating section − stage (USGS daily flow)'), ('diff_usgs_daily', '#f47230', 's', 'Lidar water at the gauge − stage (USGS daily flow)'), ('diff_flightstage', '#00b894', 'D', 'Lidar water at the gauge − stage (NWM flow, flightstage.json)'))):
    p = [(s[key], i) for i, s in enumerate(S) if s.get(key) is not None]; a.scatter([x for x, _ in p], [y for _, y in p], s=58 - 8 * k, c=col, marker=mk, edgecolors='white', linewidths=1.4, zorder=4 - k, label=lab)
for i in range(n): a.axhline(i, color='#eeeeee', lw=.8, zorder=0)
a.axvline(0, color='#999999', lw=1.2, zorder=1); a.set_yticks(range(n), [f"{s['state']} {s['site']}  ·  {s.get('alt_meth_cd')} ±{s.get('alt_acy_va_ft')} ft{'  · class 9' if (s.get('method') or '').startswith('class 9') else ''}" for s in S]); a.invert_yaxis()
a.set_xlabel('metres above (+) or below (−) the NAVD88 stage'); [a.spines[k].set_visible(False) for k in ('top', 'right', 'left')]; a.tick_params(length=0)
f.suptitle('Lidar water return against the gauge stage, ' + f"{sum(s.get('water_m') is not None for s in S)} of 23 DEV gauges", x=.02, ha='left', fontsize=14, fontweight='bold')
f.text(.02, .945, 'Sorted by D. Labels: USGS altitude method code and stated accuracy; "class 9" = classified water returns, others = lowest ground returns.', fontsize=9, color='#666666')
f.legend(*a.get_legend_handles_labels(), loc='upper left', bbox_to_anchor=(.012, .938), frameon=False, fontsize=9, ncol=1); f.subplots_adjust(left=.34, right=.98, top=.86, bottom=.06); f.savefig(H / 'datum.png')
