#!/usr/bin/env python3
"""Chart for EXP-2026-616: FloodNet tide onset (observed) vs 1 m spill level and bathtub ground (modelled)."""
import json, os
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
import pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, 'results')
T = pd.read_csv(os.path.join(R, 'exp616-sensors.csv')); P = T[T.primary == 1].copy()
nb = {'QN1003': 'Hamilton Beach', 'QN1401': 'Rockaway bay side', 'QN1402': 'Rockaway bay side', 'QN1403': 'Rockaway bay side',
      'BX1003': 'Bronx (Ditmars)', 'QN1307': 'Brookville (creek)'}
col = {'Hamilton Beach': '#1f77b4', 'Rockaway bay side': '#d62728', 'Bronx (Ditmars)': '#7f7f7f', 'Brookville (creek)': '#7f7f7f'}
P['nb'] = P.nta.map(nb)
FT = 3.28084
fig, ax = plt.subplots(1, 2, figsize=(12, 5.4))
for a, col_y, ttl in [(ax[0], 'S', '1 m connected spill level (the screen)'), (ax[1], 'z_low', 'Bathtub: ground at the street low point')]:
    for k, g in P.groupby('nb'):
        a.scatter(g.z0 * FT, g[col_y] * FT, s=55, c=col[k], label=k, edgecolor='k', lw=.5)
    lo, hi = 1.5, 6.0
    a.plot([lo, hi], [lo, hi], 'k-', lw=1); a.fill_between([lo, hi], [lo - .49, hi - .49], [lo + .49, hi + .49], color='0.85', zorder=0, label='±0.5 ft (pass band)')
    a.set_xlim(2.8, 4.8); a.set_ylim(1.5, 6.3); a.set_xlabel('Observed: tide level when the street floods (ft NAVD88, at the gauge)')
    a.set_ylabel(f'Modelled: {ttl} (ft NAVD88)'); a.set_title(ttl, fontsize=11); a.grid(alpha=.3)
ax[0].legend(loc='lower right', fontsize=8)
ax[0].annotate('Rockaway bay side floods\n1-2 ft below the land path:\nwater comes up the drains', xy=(2.85, 5.62), fontsize=8, color='#d62728')
ax[0].annotate('Hamilton Beach: the land path\nsets the onset within 0.3 ft', xy=(3.95, 3.25), fontsize=8, color='#1f77b4')
r = json.load(open(os.path.join(R, 'exp616-result.json')))
fig.suptitle('EXP-2026-616 (FAIL by its line, 6 of 14 within 0.5 ft): where NYC streets flood on dry-weather high tides\n'
             'Observed: FloodNet sensors, tide onset from the tidal triage (DEV days 2021-2026). Modelled: 3DEP 1 m lidar (2013-14), '
             'FloodSim tide-reach screen, sea-level cycle 6', fontsize=10)
fig.text(0.01, 0.01, 'Sensors whose low point is in the creek itself (Brookville) or 1 in above it (Ditmars) are grey. Never-wet sensors: the screen '
         f"calls {r['negatives']['alarms']} of {r['negatives']['n_never_wet']} reached (both on Kings Point's higher tide, a gauge-choice artefact); bathtub {r['negatives']['alarms_bathtub']}.",
         fontsize=8)
plt.tight_layout(rect=(0, 0.04, 1, 0.92)); plt.savefig(os.path.join(R, 'exp616-floodnet-onset.png'), dpi=130)
