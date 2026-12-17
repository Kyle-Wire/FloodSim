"""EXP-2026-420 arm c chart: Michael DEV gauge peak misses, 1/96 deg (EXP-418 rule R) vs 1/192 deg, plus the 1/192 deg
water level at each core gauge against the CO-OPS record. Modelled (FloodSim regional surge, forcing H) vs observed.
  python benchmarks/surge/regional/chart_420c.py <michael-regional-H-R-192.json> <out.png>
"""
import sys, json, datetime as dt
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt, matplotlib.dates as mdates
r = json.load(open(sys.argv[1])); G = r['gauges']; core = ['8727520', '8728690', '8729108', '8729210']
base = {'8727520': 0.06, '8728690': -0.67, '8729108': -0.61, '8729210': -0.41}  # EXP-418 R / 420 B x1, 1/96 deg
fig = plt.figure(figsize=(14, 8.5)); ax = fig.add_axes([0.06, 0.58, 0.40, 0.34])
x = range(4); w = 0.38
ax.bar([i - w / 2 for i in x], [base[c] for c in core], w, color='#9aa5b1', label='1/96 deg (~1 km), EXP-418 R')
ax.bar([i + w / 2 for i in x], [G[c]['miss'] for c in core], w, color='#1f6feb', label='1/192 deg (~500 m), arm c')
for i, c in enumerate(core): ax.text(i + w / 2, G[c]['miss'] + (0.03 if G[c]['miss'] >= 0 else -0.06), f"{G[c]['miss']:+.2f}", ha='center', fontsize=9)
ax.axhline(0, color='k', lw=0.8); ax.axhspan(-0.30, 0.30, color='#2da44e', alpha=0.08, label='pass line: median |miss| <= 0.30 m')
ax.set_xticks(list(x)); ax.set_xticklabels([G[c]['name'] for c in core]); ax.set_ylabel('model peak minus observed peak (m)')
s = r['summary']['core']; ax.set_title(f"Peak miss at the DEV gauges. Median |miss| 1/96: 0.510 m, 1/192: {s['model_median_abs']:.3f} m ({r['summary']['verdict']})", fontsize=10)
ax.legend(fontsize=8, loc='lower left')
P = lambda t: dt.datetime.fromisoformat(t.replace('Z', '+00:00').replace(' ', 'T') + ('' if ('+' in t or 'Z' in t) else '+00:00'))
for q, c in enumerate(core):
    a = fig.add_axes([0.53 + (q % 2) * 0.24, 0.58 - (q // 2) * 0.46 + (0 if q < 2 else 0), 0.21, 0.34]) if q < 2 else fig.add_axes([0.06 + (q - 2) * 0.47, 0.08, 0.40, 0.36])
    g = G[c]; sr = g['series']
    a.plot([P(t) for t in sr['obs_t']], sr['obs'], color='k', lw=1.2, label='observed (CO-OPS)')
    a.plot([P(t) for t in sr['t']], sr['model'], color='#1f6feb', lw=1.2, label='modelled 1/192 deg')
    a.set_xlim(P('2018-10-09T00:00Z'), P('2018-10-11T06:00Z')); a.set_title(f"{g['name']}: miss {g['miss']:+.2f} m, cell {g['cell_km']} km, bed {g['bed']} m", fontsize=9)
    a.xaxis.set_major_locator(mdates.HourLocator(byhour=[0, 12])); a.xaxis.set_major_formatter(mdates.DateFormatter('%d Oct %HZ'))
    a.set_ylabel('water level (m NAVD88)', fontsize=8); a.tick_params(labelsize=7); a.grid(alpha=0.3)
    if q == 0: a.legend(fontsize=7)
fig.text(0.06, 0.965, 'Hurricane Michael 2018, FloodSim regional surge (our model), EXP-2026-420 arm c: only the grid changes', fontsize=12, weight='bold')
fig.text(0.06, 0.01, 'Modelled: FloodSim regional surge, forcing H (Holland vortex from HURDAT2 + ERA5, blend R), bed from NOAA STOFS-3D-Atl mesh; plus NOAA predicted tide and pre-storm offset. '
         'Observed: NOAA CO-OPS 6-min. DEV gauges only. 9-11 Oct 2018 UTC.', fontsize=7.5)
fig.savefig(sys.argv[2], dpi=110)
