# P9: signed high-flow error per river, G3 -> G36 K 1 -> G36S, and Minnesota's bed and water below the gauge. -> g36s.png, scores.json
import json, os, sys, glob, pickle, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'stemsnap')); from lib_c import *
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
S = [('05063398', 'MN', 'Minnesota'), ('010965852', 'NH', 'New Hampshire'), ('01452000', 'PA', 'Pennsylvania (control)')]; V = [('G3', 'G3, no carve', '#a8a29e'), ('G36-K1', 'shorter carve (G36 K 1)', '#7c3aed'), ('G36S', 'longer carve on the corrected line (G36S)', '#16a34a')]
def err(site, v):
    _, r = run(site, v); j = json.load(open(r + '/rt2-score.json')); assert j['steady'] == 'all steps steady'; return float(np.mean([m['e'] for m in j['measurements'] if m['band'] == 'high' and m.get('e') is not None])), os.path.basename(r)
out = {st: {v: dict(zip(('err', 'run'), err(s, v))) for v, _, _ in V} for s, st, _ in S}; fig, ax = plt.subplots(1, 2, figsize=(17, 6.5))
for j, (v, lab, c) in enumerate(V):
    y = [out[st][v]['err'] for _, st, _ in S]; x = np.arange(3) + (j - 1) * .27; ax[0].bar(x, y, .25, color=c, label=lab)
    for a, b in zip(x, y): ax[0].text(a, b + (.015 if b >= 0 else -.045), f'{b:+.2f}', ha='center', fontsize=10)
ax[0].axhline(0, color='k', lw=1); ax[0].set_xticks(range(3), [n for _, _, n in S]); ax[0].set_ylabel('model - measured level at high flow (m)'); ax[0].legend(fontsize=9); m = {v: float(np.median([abs(out[st][v]['err']) for _, st, _ in S])) for v, _, _ in V}
ax[0].set_title(f"Typical miss: {m['G3']:.2f} m, {m['G36-K1']:.2f} m, then {m['G36S']:.2f} m (median of 3 rivers)", loc='left', fontsize=12)
p = pickle.load(open(os.path.join(os.environ['TEMP'], 'control2.pkl'), 'rb'))[0]['MN G36-K1']; ig, X, Y = p['ig'], p['X'], p['Y']; s = np.arange(-100, 701, 10); s = s[(ig + s // 10 >= 0) & (ig + s // 10 < len(X))]
for v, lab, c in V:
    _, r = run('05063398', v); w, x0, y1, _ = grid(r, 'max_wse'); d = grid(r, 'max_depth')[0]; z = np.where(d > .02, w - d, np.nan); q = [(int(y1 - Y[ig + k // 10]), int(X[ig + k // 10] - x0)) for k in s]
    ax[1].plot(s, [np.nanmin(z[j - 12:j + 13, i - 12:i + 13]) for j, i in q], color=c, lw=2); ax[1].plot(s, [np.nanmedian(w[j - 4:j + 5, i - 4:i + 5]) for j, i in q], color=c, lw=2, ls='--', label=lab)
ax[1].axvline(0, color='#c2410c', lw=1); ax[1].text(5, ax[1].get_ylim()[1], 'gauge', color='#c2410c', va='top'); ax[1].legend(fontsize=9); ax[1].set_xlabel('distance below the gauge (m)'); ax[1].set_ylabel('m NAVD88'); ax[1].set_title('Minnesota: water (dashed) and lowest bed within 12 m (solid), top flow', loc='left', fontsize=12)
fig.suptitle('Flood cycle 2, P9: carving to the surveyed bed for 600 m each way, along the real channel', x=.01, ha='left', fontsize=13); fig.tight_layout(); fig.savefig(os.path.join(HERE, 'g36s.png'), dpi=85)
json.dump({'sites': out, 'median_abs': m}, open(os.path.join(HERE, 'scores.json'), 'w'), indent=1); print(json.dumps(out), m)
