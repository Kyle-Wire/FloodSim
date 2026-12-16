# Check A, part 2: is the settling test reading the inlet or the bed? Window sensitivity, a null test (the same rule started
# from every 100 m station well below the inlet), the straight-line inflow-gauge distance, and the sign and size the
# missing momentum could give. Reads reviewA.json from spinup.py; writes review-A.json and spinup.png.
import json, os, numpy as np
from pyproj import Transformer
from scipy.stats import spearmanr
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
HERE = os.path.dirname(os.path.abspath(__file__)); A = json.load(open(os.path.join(os.environ['TEMP'], 'reviewA.json'))); P = os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects')
def lsu(x, z, start, win, Sr, end):
    h = win / 2; c = x[(x >= start + h) & (x <= end - h)]
    for v in c:
        k = np.abs(x - v) <= h + .1
        if abs(-np.polyfit(x[k], z[k], 1)[0] / Sr - 1) <= .1: return float(v - start)
    return None
for s in A:
    rt = json.load(open(os.path.join(P, f"C2 {s['site']} G3", 'rt1.json'), encoding='utf-8')); q = Transformer.from_crs(4326, 32600 + rt['zone'], always_xy=True).transform(*rt['inflowAt'])
    s['straight_m'] = round(float(np.hypot(q[0] - rt['gaugeXY'][0], q[1] - rt['gaugeXY'][1]))); s['gauge_off_nhd'] = round(rt['gaugeOffLineM']); x, z = np.array(s['prof']['x']), np.array(s['prof']['wse']); end = min(1500, x[-1] - 100); Sr = s['S_reach']
    s['L_su_by_window'] = {w: lsu(x, z, 0, w, Sr, end) for w in (50, 100, 150, 200)}
    nul = [lsu(x, z, a, s['window'], Sr, end) for a in np.arange(400, end - 400, 50)]; nul = [v if v is not None else 9999 for v in nul]; s['null_L_median'] = float(np.median(nul)) if nul else None; s['null_share_ge'] = round(float(np.mean([v >= s['L_su'] for v in nul])), 2) if nul else None; s['null_n'] = len(nul)
    s['rule'] = 'TRIGGERED' if s['state'] in ('SD', 'CO', 'PA') and s['L_su'] > s['up'] and s['errG3'] < 0 else 'not triggered' if s['state'] in ('SD', 'CO', 'PA') else 'n/a'
    print(s['state'], 'err', s['errG3'], 'plan', round(s['up_plan']), 'up', s['up'], 'straight', s['straight_m'], 'off nhd', s['gauge_off_nhd'], 'Lsu', s['L_su'], s['L_su_by_window'], 'null median', s['null_L_median'], 'share null>=', s['null_share_ge'], 'n', s['null_n'], s['rule'])
rho = spearmanr([s['up'] for s in A], [s['errG3'] for s in A]); r2 = spearmanr([s['up_over_Lsu'] for s in A], [s['errG3'] for s in A]); r3 = spearmanr([s['up_over_Lmom95'] for s in A], [s['errG3'] for s in A]); print('rho up', rho, 'up/Lsu', r2, 'up/Lmom', r3)
json.dump({'sites': [{k: v for k, v in s.items() if k != 'prof'} for s in A], 'spearman_errG3': {'up': [round(float(v), 2) for v in rho], 'up_over_Lsu': [round(float(v), 2) for v in r2], 'up_over_Lmom95': [round(float(v), 2) for v in r3]}}, open(os.path.join(HERE, 'review-A.json'), 'w'), indent=1)
fig, ax = plt.subplots(2, 3, figsize=(19, 9.5), gridspec_kw={'height_ratios': [1.5, 1]}); by = {s['state']: s for s in A}
for a, st, nm in zip(ax[0], ('SD', 'CO', 'PA'), ('South Dakota', 'Colorado', 'Pennsylvania')):
    s = by[st]; p = s['prof']; x = np.array(p['x']); m = (x >= -20) & (x <= 800); b = np.array([np.nan if v is None else v for v in p['bed']]); z = np.array(p['wse'])
    a.fill_between(x[m], b[m], z[m], color='#bfdbfe'); a.plot(x[m], z[m], color='#1d4ed8', lw=2, label='water surface, G3 top flow'); a.plot(x[m], b[m], color='#78716c', lw=1.3, label='model bed')
    a.plot(x[m], z[np.argmin(abs(x))] - s['S_reach'] * x[m], 'k--', lw=.9, label='reach-average slope'); a.axvline(s['up'], color='#c2410c', lw=2); a.axvline(s['L_su'], color='#16a34a', lw=2, ls=':'); t = a.get_ylim()
    a.text(s['up'] + 8, t[1] - .06 * (t[1] - t[0]), f"gauge, {s['up']} m", color='#c2410c', fontsize=10); a.text(s['L_su'] + 8, t[1] - .13 * (t[1] - t[0]), f"rule's settling point, {s['L_su']:.0f} m", color='#15803d', fontsize=10)
    a.set_title(f"{nm}: G3 reads {s['errG3']:+.2f} m; {'rule triggered' if s['rule'] == 'TRIGGERED' else 'rule not triggered'}", loc='left', fontsize=12); a.set_xlabel('distance below the inflow along the channel (m)'); a.set_ylabel('m NAVD88'); a.legend(fontsize=8, loc='lower left')
o = sorted(A, key=lambda s: s['up']); n = [s['state'] for s in o]; i = np.arange(10)
ax[1][0].bar(i - .27, [s['up'] for s in o], .27, color='#c2410c', label='inflow to gauge'); ax[1][0].bar(i, [s['L_su'] for s in o], .27, color='#16a34a', label="rule's settling length"); ax[1][0].bar(i + .27, [s['L_mom95'] for s in o], .27, color='#7c3aed', label='momentum spin-up, 95 % (physics)'); ax[1][0].set_xticks(i, n); ax[1][0].legend(fontsize=8); ax[1][0].set_ylabel('m'); ax[1][0].set_title('Distances', loc='left', fontsize=11)
ax[1][1].bar(i, [100 * s['far10'] for s in o], color='#0891b2'); ax[1][1].set_xticks(i, n); ax[1][1].set_ylim(0, 100); ax[1][1].set_ylabel('% of windows'); ax[1][1].set_title('Far below the inlet, how often is the slope within 10 %? Rarely:\nthe test mostly reads bed steps, not the inlet', loc='left', fontsize=11)
ax[1][2].bar(i - .2, [s['errG3'] for s in o], .4, color=['#c2410c' if s['errG3'] > 0 else '#2563eb' for s in o], label='G3 error'); ax[1][2].bar(i + .2, [s['velocity_head'] for s in o], .4, color='#7c3aed', label='most the missing momentum could add (raises the level)'); ax[1][2].axhline(0, color='k', lw=.8); ax[1][2].set_xticks(i, n); ax[1][2].set_ylabel('m'); ax[1][2].legend(fontsize=8); ax[1][2].set_title('Size and sign: spin-up pushes the level up, not down', loc='left', fontsize=11)
fig.suptitle('Review check A: does the short inflow distance explain the low readings?', x=.01, ha='left', fontsize=13); fig.tight_layout(); fig.savefig(os.path.join(HERE, 'spinup.png'), dpi=80)
