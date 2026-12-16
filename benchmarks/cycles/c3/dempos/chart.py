"""dempos.png: the numbers in dempos.json, drawn. No pass/fail lines (the river thread scores EXP-2026-103)."""
import json, pathlib
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
H = pathlib.Path(__file__).resolve().parent; S = json.load(open(H / 'dempos.json'))['sites']
fs = {o['site']: o for o in json.load(open(H.parent / 'flightstage' / 'flightstage.json'))['sites']}
fig, ax = plt.subplots(1, 2, figsize=(14, 7.5))
r = [o for o in S]; y = range(len(r)); lab = [f"{o['state'][:13]} {o['site']}{' (window)' if o.get('r1_kind') == 'window' else ''}" for o in r]
ax[0].axvline(0, color='#888', lw=1)
ax[0].scatter([fs.get(o['site'], {}).get('D_loc') for o in r], y, marker='s', facecolor='none', edgecolor='#7f8c8d', s=42, label='D at NWM flight-day flow (EXP-101 local fit)')
ax[0].scatter([o.get('D_usgs') for o in r], y, color='#c0392b', s=46, zorder=3, label='D_usgs = lidarLow - USGS flight-day stage')
ax[0].set_yticks(list(y)); ax[0].set_yticklabels(lab, fontsize=8); ax[0].invert_yaxis(); ax[0].set_xlabel('D (m); + = DEM low above the water'); ax[0].legend(fontsize=8, loc='lower left'); ax[0].grid(axis='x', alpha=.3)
ax[0].set_title('R1: D with USGS flight-day flow/stage', fontsize=10)
d = [o for o in S if o.get('diff_median_m') is not None]; y2 = range(len(d))
ax[1].axvline(0, color='#888', lw=1)
for k, o in enumerate(d):
    ax[1].hlines(k, o['diff_min_bankcorr_m'], o['diff_median_bankcorr_m'], color='#2471a3', lw=1.2, alpha=.6)
ax[1].scatter([o['diff_median_bankcorr_m'] for o in d], y2, color='#2471a3', s=46, zorder=3, label='median over 41 stations')
ax[1].scatter([o['diff_min_bankcorr_m'] for o in d], y2, marker='v', color='#1b4f72', s=40, zorder=3, label='min over stations')
for k, o in enumerate(d):
    ax[1].annotate(f"gaps {o['n_no_return']}, bank {o['bank_offset_med_m']:+.2f}", (max(o['diff_median_bankcorr_m'], 0.05) + 0.03, k), fontsize=7, va='center', color='#555')
ax[1].set_yticks(list(y2)); ax[1].set_yticklabels([f"{o['state'][:13]} {o['site']}" for o in d], fontsize=8); ax[1].invert_yaxis(); ax[1].set_xlim(-0.6, 0.9)
ax[1].set_xlabel('lowest class 2/9 return - DEM low (m), bank-offset corrected'); ax[1].legend(fontsize=8, loc='upper right'); ax[1].grid(axis='x', alpha=.3)
ax[1].set_title('Detector: point cloud vs 1 m DEM in the bankfull strip (+-100 m)', fontsize=10)
fig.suptitle('EXP-2026-103 data (23 DEV gauges; 14 with an EPT cloud). Not scored here.', fontsize=11); fig.tight_layout(); fig.savefig(H / 'dempos.png', dpi=120)
