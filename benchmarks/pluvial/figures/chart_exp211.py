"""EXP-2026-211 chart: Wallabout modelled reading at the sensor low (trunk arms) against the FloodNet trace of 30 Oct 2025.
Usage: python -I chart_exp211.py <exp211 dir> <floodnet events json (aq7i-eu5q rows for the sensor that night)> <out png>"""
import json, sys, datetime as dt, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
D, EV, OUT = sys.argv[1:4]
t0 = dt.datetime(2025, 10, 30, 4, 4, tzinfo=dt.timezone.utc)  # model start (trunk info storm_start_utc)
fig, ax = plt.subplots(figsize=(11, 5.4))
for arm, col, ls, lab in [('w-free', '#999', '-', 'free outlets (and S, identical)'), ('w-T035', '#9ecae1', '-', 'trunk a = 0.35 m'),
                          ('w-T070', '#3182bd', '-', 'trunk a = 0.70 m'), ('w-T100', '#08306b', '-', 'trunk a = 1.00 m'), ('w-T070dry', '#e6550d', '--', 'trunk a = 0.70 m, NO rain')]:
    i = json.load(open(f'{D}/{arm}.json'))['info']['exp211']; H = i['H_in']
    ax.plot([r[0] / 3600 for r in i['trace_low']], [max(0, r[1] - H) for r in i['trace_low']], color=col, ls=ls, lw=2, label=lab + ' (MODELLED)')
tr = json.load(open(f'{D}/w-T100.json'))['info']['exp211']['trunk']
ax.axvspan(tr['peak_hour_s'][0] / 3600, tr['peak_hour_s'][1] / 3600, color='#c6dbef', alpha=.5, label=f"peak rain hour ({tr['peak_hour_mm']} mm)")
ax.axvspan(tr['rise_start_s'] / 3600, tr['fall_end_s'] / 3600, color='#fdd0a2', alpha=.25, label='imposed trunk head: rise, hold, fall')
e = json.load(open(EV))[0]; s = dt.datetime.fromisoformat(e['flood_start_time']).replace(tzinfo=dt.timezone.utc)
ts = json.loads(e['flood_profile_time_secs']); ds = json.loads(e['flood_profile_depth_inches'])
h0 = (s - t0).total_seconds() / 3600
ax.plot([h0 + x / 3600 for x in ts], ds, color='crimson', lw=2.5, label=f"FloodNet sensor, {e['max_depth_inches']} in peak (OBSERVED)")
ax.set_xlim(13, 19); ax.set_ylim(-0.5, 23); ax.grid(alpha=.3)
ax.set_xlabel('hours after 04:04 UTC, 30 Oct 2025 (15 h = 3:04 PM ET)'); ax.set_ylabel('reading at the sensor, in (FloodNet datum: depth at the low minus H 9.13 in)')
ax.set_title('EXP-2026-211, Wallabout St/Throop Ave: a backed-up sewer can make the depth, but not on time', fontsize=11)
ax.legend(fontsize=8, loc='upper right')
fig.text(0.01, 0.01, 'Modelled: FloodSim CPU solver + SWMM 5.2.4 coupled replay, real NYC DEP basins, 21 box-edge outlets given an imposed trunk head (dip low 3.116 m + a). Observed: FloodNet aq7i-eu5q. DEV storm. 16 Dec 2026.', fontsize=7)
fig.tight_layout(rect=(0, 0.03, 1, 1)); fig.savefig(OUT, dpi=130)
