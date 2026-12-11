# ratingslope.json -> ratingslope.csv and ratingslope.png
import json, os, csv, numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
HERE = os.path.dirname(os.path.abspath(__file__)); R = json.load(open(os.path.join(HERE, 'ratingslope.json')))
AB = {'Colorado': 'CO', 'South Dakota': 'SD', 'Alabama': 'AL', 'Minnesota': 'MN', 'West Virginia': 'WV', 'Pennsylvania': 'PA', 'New York': 'NY', 'New Hampshire': 'NH', 'Tennessee': 'TN', 'California': 'CA'}
COLS = ['site', 'state', 'g3_error_m', 'steps_m3s', 'step_span_x', 'model_m_per_doubling', 'meas_m_per_doubling', 'slope_ratio', 'meas_n', 'meas_window', 'meas_q_range', 'meas_fit_rmse_m',
        'step_errors_m', 'err_per_doubling', 'err_shape', 'scored_err_per_doubling', 'scored_n',
        'datum_m', 'nwis_alt_ft', 'nwis_alt_datum', 'datum_diff_m', 'datum_acy_m', 'datum_source', 'gauge_off_stem_m', 'gauge_off_nhd_line_m', 'gauge_cells_stem_s_m', 'wet_cells_at_top', 'wet_cells_min_dist_m',
        'ground_nearest5_cells_m', 'meas_level_at_top_step_m', 'g3_level_gauge_cells_m', 'scored_top_spread_m', 'level_cells_station15_m', 'station15_minus_scored_m', 'g3_wse_up60_m', 'g3_wse_stem0_m', 'g3_wse_dn60_m', 'g3_wse_fall_120m',
        'area_usgs_km2', 'nwis_drain_mi2', 'comid_gauge', 'area_nhd_gauge_km2', 'comid_inflow', 'area_nhd_inflow_km2', 'inflow_area_share', 'tributary_flag', 'nhd_tributary_lines_3km',
        'bankfull_W_m', 'n_channel_landcover_median', 'n_channel_g3_median', 'n_floodplain_g3_median', 'error']
with open(os.path.join(HERE, 'ratingslope.csv'), 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f); w.writerow(COLS)
    for o in R: w.writerow(['' if o.get(c) is None else (' '.join(str(x) for x in o[c]) if isinstance(o.get(c), list) else o[c]) for c in COLS])
fig, ax = plt.subplots(1, 2, figsize=(14, 5.6))
hi = {'AL': '#c0392b', 'CA': '#e67e22'}
for o in R:
    a = AB[o['state']]; c = hi.get(a, '#5d6d7e'); big = a in hi
    ax[0].scatter(o['meas_m_per_doubling'], o['model_m_per_doubling'], s=90 if big else 50, color=c, edgecolor='k', zorder=3)
    ax[0].annotate(f"{a} ({o['g3_error_m']:+.2f})", (o['meas_m_per_doubling'], o['model_m_per_doubling']), fontsize=8, xytext={'NH': (5, 8), 'PA': (5, -10), 'MN': (-18, 8)}.get(a, (5, 3)), textcoords='offset points', color=c if big else 'k')
    q = np.array(o['steps_m3s']); e = np.array(o['step_errors_m'])
    ax[1].plot(q, e, '-o', color=c, lw=2.4 if big else 1, ms=5 if big else 3, alpha=1 if big else .7, zorder=3 if big else 2)
    ax[1].annotate(a, (q[-1], e[-1]), fontsize=8, xytext={'WV': (4, 6), 'TN': (4, -8)}.get(a, (4, 0)), textcoords='offset points', color=c if big else 'k')
m = max(max(o['meas_m_per_doubling'], o['model_m_per_doubling']) for o in R) * 1.08
ax[0].plot([0, m], [0, m], color='#888', lw=1, label='model = measured'); ax[0].plot([0, m], [0, m / 2], ':', color='#aaa', lw=1); ax[0].plot([0, m / 2], [0, m], ':', color='#aaa', lw=1, label='2x / 0.5x')
ax[0].set_xlabel('measured stage change per doubling of flow (m)'); ax[0].set_ylabel('G3 model stage change per doubling (m)'); ax[0].set_xlim(0, m); ax[0].set_ylim(0, m); ax[0].legend(fontsize=8); ax[0].grid(alpha=.3)
ax[0].set_title('Rating slope over the scored steps (label: G3 error at the gauge)', fontsize=9.5)
ax[1].set_xscale('log'); ax[1].axhline(0, color='#888', lw=.8); ax[1].set_xlabel('step flow (m³/s, log)'); ax[1].set_ylabel('model - measured level at the step flow (m)'); ax[1].grid(alpha=.3, which='both')
ax[1].set_title('Error against flow at each step (AL red, CA orange)', fontsize=9.5)
fig.suptitle('P10 step 3: G3 rating slope at the 10 fast-loop DEV gauges (measured = fit of field measurements on log2 Q)', fontsize=10.5); fig.tight_layout(); fig.savefig(os.path.join(HERE, 'ratingslope.png'), dpi=130)
