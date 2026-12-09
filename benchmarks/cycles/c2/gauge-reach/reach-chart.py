# Chart for reach.json / profile.json (gauge-reach). python reach-chart.py → reach.png
import json, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
R = json.load(open('reach.json', encoding='utf-8')); P = {p['site']: p for p in json.load(open('profile.json', encoding='utf-8'))}
fig = plt.figure(figsize=(15, 8.5)); gs = fig.add_gridspec(2, 5, height_ratios=[1.15, 1], hspace=0.45, wspace=0.35)
ax = fig.add_subplot(gs[0, :2]); hi, lo = '#c2410c', '#2563eb'
for s in R['sites']:
    x, y = s['bed']['deficitLidar'], s['errorG3']; c = hi if s['high'] else lo
    ax.scatter(x, y, s=70, color=c, zorder=3); ax.annotate(s['state'], (x, y), textcoords='offset points', xytext=(6, 4), fontsize=10, color=c)
ax.axhline(0, color='#888', lw=0.8); ax.axvline(0, color='#888', lw=0.8)
ax.set_xlabel('bed deficit at gauge (m)\nlowest lidar ground in the gauge section − lowest measured water level'); ax.set_ylabel('G3 error at high flow (m)')
ax.set_title(f"Where the model's bed sits above water USGS has measured, the model reads high\nSpearman ρ = {R['spearman']['bed deficit, lidar (m)']['rho']} (n = 10)", fontsize=11, loc='left')
ax2 = fig.add_subplot(gs[0, 2:])
cols = [('A_model/A_meas (at measured level)', 'flow area\nat measured level'), ('W_model/W_meas', 'width'), ('V_model/V_meas', 'velocity'), ('bed deficit, lidar (m)', 'bed deficit'), ('gauge→outlet (m)', 'distance\nto outlet'), ('WSE/ground slope ratio', 'slope ratio')]
v = [R['spearman'][k]['rho'] or 0 for k, _ in cols]; ax2.bar(range(len(cols)), v, color=['#c2410c' if abs(x) >= 0.6 else '#9ca3af' for x in v])
ax2.set_xticks(range(len(cols))); ax2.set_xticklabels([l for _, l in cols], fontsize=9); ax2.axhline(0, color='#888', lw=0.8); ax2.set_ylim(-1, 1)
ax2.set_title('Spearman ρ of each gauge-reach measure with the G3 error (10 rivers; a pointer, not a test)', fontsize=11, loc='left')
for i, x in enumerate(v): ax2.text(i, x + (0.04 if x >= 0 else -0.1), f'{x:+.2f}', ha='center', fontsize=9)
for k, site in enumerate(['04276842', '010965852', '05063398', '03202750', '03431060']):
    p = P[site]; a = fig.add_subplot(gs[1, k]); d = [q['d'] for q in p['profile']]
    a.plot(d, [q['groundMin'] for q in p['profile']], color='#78716c', lw=1.4, label='lowest lidar ground')
    a.plot(d, [q['wseTop'] for q in p['profile']], color='#2563eb', lw=1.4, label='model water, top step')
    a.axhline(p['measuredTop'], color='#c2410c', ls='--', lw=1, label='measured top stage'); a.axhline(p['lowestMeasuredStage'], color='#c2410c', ls=':', lw=1, label='lowest measured stage')
    a.axvline(0, color='#111', lw=0.8); a.set_title(f"{p['state']} {site}  (error {p['errorG3']:+.2f} m)", fontsize=10, loc='left'); a.set_xlabel('m along creek from gauge (downstream +)', fontsize=8); a.tick_params(labelsize=8)
    if k == 0: a.set_ylabel('elevation (m NAVD88)', fontsize=9); a.legend(fontsize=7, loc='upper right')
fig.suptitle('Flood cycle 2: the creek at each DEV gauge (G3 runs, CPU check, 9 Dec 2026)', fontsize=13, x=0.01, ha='left')
fig.savefig('reach.png', dpi=110, bbox_inches='tight')
