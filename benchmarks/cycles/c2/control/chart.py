# control.png: long profiles at MN, NH (G3 and G36 K 1) and NY (G3). After control.py and expect.py.
import os, pickle, numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
HERE = os.path.dirname(os.path.abspath(__file__)); prof, rows, info = pickle.load(open(os.path.join(os.environ['TEMP'], 'control2.pkl'), 'rb'))
fig, ax = plt.subplots(3, 1, figsize=(14, 15))
NOTE = {'MN': [(40, 'break in our carve:\n0.8 m sill left at +40 m')], 'NH': [(400, 'our carve ends:\nbed steps back up')], 'NY': []}
for a, st in zip(ax, ('MN', 'NH', 'NY')):
    p = prof[st + ' G3']; q = prof[st + ' G36-K1']; x = p['x']; m = (x >= -1000) & (x <= (1300 if st != 'NY' else 600)) & (x >= (-1000 if st != 'NY' else -300)); t = p['top']
    a.fill_between(x[m], np.nanmin(p['bed'][m]) - 2.5, p['lidar'][m], color='#e7e5e4', lw=0); a.plot(x[m], p['lidar'][m], color='#78716c', lw=1.2, label='lidar low point (= bed in G3)')
    a.plot(x[m], p['wse'][m], color='#2563eb', lw=2, label='model water, G3')
    if st != 'NY': a.plot(x[m], q['bed'][m], color='#c2410c', lw=1.2, ls='--', label='bed after the surveyed carve (G36 K 1)'); a.plot(x[m], q['wse'][m], color='#c2410c', lw=2, label='model water, G36 K 1')
    a.axhline(t, color='#16a34a', lw=1.2, ls=':', label=f'level measured at the gauge, {t:.2f} m'); a.plot(0, t, '*', color='#16a34a', ms=16, zorder=5); a.axvline(0, color='#888', lw=.6)
    if st != 'NY':
        w = np.where((x > 0) & (q['wse'] > t))[0][-1]; a.axvspan(200, x[w], color='#fde68a', alpha=.5, lw=0); a.text((200 + x[w]) / 2, t + 1.0, f'water beyond our ±200 m\nstill above the gauge level\n(to +{x[w]:.0f} m)', ha='center', fontsize=8.5)
    lo, hi = np.nanmin(p['bed'][m]) - .8, np.nanmax(p['wse'][m]) + .4; a.set_ylim(min(lo, np.nanmin(q['bed'][m]) - .3 if st != 'NY' else lo), hi)
    for c in info[st]['crossings']:
        if x[m][0] < c['x'] < x[m][-1]: a.axvline(c['x'], color='#7c3aed', lw=1, ls='-.'); a.text(c['x'] + 6, a.get_ylim()[0] + .1, c['name'], rotation=90, fontsize=8, color='#7c3aed', va='bottom')
    for xx, s in NOTE[st]: k = int(np.argmin(abs(x - xx))); a.annotate(s, (xx, q['bed'][k] + (.8 if st == 'MN' else .1)), xytext=(xx + 130, a.get_ylim()[0] + .35), arrowprops=dict(arrowstyle='->', color='k'), fontsize=9)
    a.set_title({'MN': 'Minnesota: water 200–330 m below the gauge is higher than the level measured at the gauge; no bridge down there', 'NH': 'New Hampshire: the same out to +420 m; the first bridge below is 1.2 km away', 'NY': 'New York (G3): steep creek, each step is local; nothing far downstream reaches the gauge'}[st], loc='left', fontsize=11)
    a.set_ylabel('m NAVD88'); a.legend(fontsize=8, loc='upper right'); a.grid(alpha=.2)
ax[-1].set_xlabel('metres along the real channel, gauge = 0, downstream →')
fig.text(.01, .005, 'Gaps: no surveyed bed exists away from the gauges, so the true bed beyond ±200 m is unknown. Bed is read only where the model was wet. Level = highest step (max over the run).', fontsize=9, color='#444')
fig.tight_layout(rect=(0, .02, 1, 1)); fig.savefig(os.path.join(HERE, 'control.png'), dpi=95)
