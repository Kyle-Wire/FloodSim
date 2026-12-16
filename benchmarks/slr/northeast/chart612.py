#!/usr/bin/env python3
"""Chart for EXP-2026-612 (Staten Island east-shore hollow under 2100 Intermediate tides). Reads results/exp612-*.json."""
import json, os
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import tide_ratchet as T

HERE = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(HERE, 'results')
FT = 3.281
fig, axs = plt.subplots(1, 3, figsize=(17, 5.6), facecolor='white', gridspec_kw=dict(width_ratios=[1.2, 1.2, 1]))
col = {'typical': '#3182bd', 'spring': '#e6550d'}
pts = []
for w in ['typical', 'spring']:
    r = json.load(open(os.path.join(R, f'exp612-nyc-staten-east-shore-{w}-infil0.0-theta0.7.json')))
    S, VS = r['spill_1m'], r['vol_to_S_m3']
    tt, vv, _, _ = T.tide_series('8531680', w)
    dur = 3 * 12.42 * 3600 + 6 * 3600; n = int(dur / 360) + 1
    axs[0].plot(tt[:n] / 3600, vv[:n] * FT, color=col[w], lw=2, label=f"{w} window (central high {r['central_high_utc']} UTC)")
    t = [0] + [s['t_h'] for s in r['series']]; V = [0] + [s['hollowV'] for s in r['series']]
    axs[1].plot(t, 100 * np.array(V) / VS, color=col[w], lw=2.5, label=w)
    # per-tide intake vs head
    v = vv[:n]; pk = [i for i in range(1, n - 1) if v[i] >= v[i - 1] and v[i] > v[i + 1]]
    Vt = np.interp([tt[i] / 3600 + 6 for i in pk], t, V); prev = 0
    for i, vt in zip(pk, Vt):
        if v[i] > S: pts.append((v[i] - S, vt - prev, w))
        prev = vt
axs[0].axhline(S * FT, color='k', ls='--', lw=1.5); axs[0].text(0.5, S * FT + 0.1, f'spill level of the hollow {S*FT:.2f} ft (1 m lidar)', fontsize=9)
axs[0].set_xlabel('hours from the start of the window'); axs[0].set_ylabel('tide, ft NAVD88 (NOAA prediction + 2100 Int rise)')
axs[0].set_title('Tide at Sandy Hook 8531680, July 2025 shape, raised 4.2 ft', fontsize=11); axs[0].legend(fontsize=8, loc='lower left'); axs[0].grid(alpha=0.3)
axs[1].set_xlabel('hours'); axs[1].set_ylabel('water in the hollow, % of the volume up to the spill level')
axs[1].set_title(f'Hollow fill (0.21 km², {VS/1e3:.0f}k m³ to the spill)\nlong-run ceiling = spill level; bathtub at the peak = 121-147 %', fontsize=11)
axs[1].legend(fontsize=9); axs[1].grid(alpha=0.3)
h = np.array([p[0] for p in pts]); q = np.array([p[1] for p in pts]); m = q > 0
k, lna = np.polyfit(np.log(h[m]), np.log(q[m]), 1)
for (hh, qq, w) in pts:
    axs[2].scatter(hh * 100 / 2.54, max(qq, 1), color=col[w], s=70, zorder=3)
hx = np.linspace(0.02, 0.3, 50); axs[2].plot(hx * 100 / 2.54, np.exp(lna) * hx ** k, 'k--', lw=1, label=f'fit: intake ∝ head^{k:.1f}')
axs[2].set_yscale('log'); axs[2].set_xlabel('how far the high tide tops the spill, inches'); axs[2].set_ylabel('water taken in that tide, m³')
axs[2].set_title('One tide\'s intake vs head (strongly non-linear)', fontsize=11); axs[2].legend(fontsize=9); axs[2].grid(alpha=0.3, which='both')
fig.suptitle('EXP-2026-612: a Staten Island east-shore hollow under 2100 Intermediate tides (MODELLED: independent inertial reference, 2 m cells, θ 0.7)', fontsize=13, weight='bold')
fig.text(0.5, -0.02, 'Terrain: 3DEP 1 m lidar NY_CMPG_2013 (before the East Shore seawall). Outside the hollow the tide is assumed to arrive at once (bathtub); no drains, '
         'infiltration or gates. n 0.035. Planted bowl check: level settles at the 1.00 m rim to 1 mm over 10 tides. FloodSim branch claude/project-thread-hilgeo, 16 Dec 2026.',
         ha='center', fontsize=8.5)
fig.tight_layout()
out = os.path.join(R, 'exp612-staten-island-tides.png'); fig.savefig(out, dpi=110, bbox_inches='tight'); print(out, 'k', round(k, 2), 'a', np.exp(lna))
