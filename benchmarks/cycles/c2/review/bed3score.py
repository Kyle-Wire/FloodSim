# Review check B, step 3: BED-3 / measured for width, mean depth and area, by flow band, and whether the errors line up with
# the model's level errors. Fixed before scoring: median ratio per site and band; bands low <= site q25 (as bedsurvey),
# bankfull 0.5-1.5 x Q2; duplicates of one visit in the two sources (dates within a day, flow within 2 %) counted once (HYDRoSWOT
# kept); "lines up" = |Spearman rho| >= 0.65 (p about 0.05 at n 10), quoted with the number of pairings tried.
#   order: bed3meas.py, bed3pred.mjs, bed3score.py -> review-B.json, bed3.png
import json, os, glob, numpy as np, pandas as pd, statistics as st
from scipy.stats import spearmanr
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
HERE = os.path.dirname(os.path.abspath(__file__)); J = json.load(open(os.path.join(os.environ['TEMP'], 'reviewB-pred.json'))); P = os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects')
G3 = {s['site']: s['errG3'] for s in json.load(open(os.path.join(HERE, 'review-A.json')))['sites']}; BS = {s['site']: s for s in json.load(open(os.path.join(HERE, '..', 'bedsurvey', 'bedsurvey.json')))['sites']}
def err(site, cfg):
    f = sorted(x for x in glob.glob(os.path.join(P, f'C2 {site} {cfg}', 'runs', '2*', 'rt2-score.json')))
    if not f: return None
    s = json.load(open(f[-1])); e = [m['e'] for m in s['measurements'] if m.get('band') == 'high' and m.get('e') is not None]; return round(float(np.mean(e)), 3) if e and s['steady'] == 'all steps steady' else None
day = lambda r: pd.to_datetime(r['date'].split()[0])  # the sources write dates differently (4/26/2011 and 2011-04-26)
out = []
for s in J['sites']:
    rows = []
    for r in sorted(s['rows'], key=lambda r: r['src'] != 'HYDRoSWOT'):
        if not (r['q'] and r['q'] > 0 and r['W'] and r['A']): continue
        if any(abs((day(q) - day(r)).days) <= 1 and abs(q['q'] / r['q'] - 1) < .02 for q in rows): continue
        rows.append(r)
    q25 = BS[s['site']]['q25']; B = {'low': [r for r in rows if r['q'] <= q25], 'bankfull': [r for r in rows if .5 <= r['q'] / s['q2'] <= 1.5], 'all': rows}; o = dict(site=s['site'], state=s['state'], errG3=G3[s['site']], errG13=err(s['site'], 'G13'), errG1=err(s['site'], 'G1'), trueDeficit=BS[s['site']]['trueDeficit'], q2=round(s['q2'], 2), bed3_bankfull=dict(W=round(s['bf']['W'], 1), D=round(s['bf']['D'], 2), A=round(s['bf']['W'] * s['bf']['D'], 1)))
    for b, R in B.items():
        if not R: o[b] = {'n': 0}; continue
        md = lambda v: float(np.median(v)); o[b] = dict(n=len(R), q_over_q2=round(md([r['q'] / s['q2'] for r in R]), 3), W=round(md([r['W'] for r in R]), 1), D=round(md([r['A'] / r['W'] for r in R]), 2), A=round(md([r['A'] for r in R]), 1), rW=round(md([r['pW'] / r['W'] for r in R]), 2), rD=round(md([r['pD'] / (r['A'] / r['W']) for r in R]), 2), rA=round(md([r['pW'] * r['pD'] / r['A'] for r in R]), 2), in_band=round(float(np.mean([r['pBand'][0] <= r['A'] / r['W'] <= r['pBand'][1] for r in R])), 2))
        mx = [r for r in R if r['maxD']]; o[b].update(nMax=len(mx), rMax=round(md([r['pMax'] / r['maxD'] for r in mx]), 2) if mx else None, dMiss=round(md([r['A'] / r['W'] - r['pD'] for r in R]), 2))
    s['use'] = rows; out.append(o); print(o['state'], 'G3', o['errG3'], 'G13', o['errG13'], 'BF', o['bed3_bankfull'], '| low', o['low'], '| bf', o['bankfull'], flush=True)
co = {}
for b in ('low', 'bankfull'):
    for k in ('rW', 'rD', 'rA', 'dMiss'):
        v = [(np.log(o[b][k]) if k != 'dMiss' else o[b][k], o['errG3']) for o in out if o[b]['n'] >= 1]; c = spearmanr(*zip(*v)); co[f'{b} {k} vs G3'] = dict(rho=round(float(c[0]), 2), p=round(float(c[1]), 2), n=len(v))
v = [(o['trueDeficit'], o['errG3']) for o in out]; c = spearmanr(*zip(*v)); co['(reference) true deficit vs G3'] = dict(rho=round(float(c[0]), 2), p=round(float(c[1]), 3), n=10); v = [(np.log(o['bankfull']['rD']), o['trueDeficit']) for o in out]; c = spearmanr(*zip(*v)); co['(reference) bankfull rD vs true deficit'] = dict(rho=round(float(c[0]), 2), p=round(float(c[1]), 2), n=10)
[print(k, w) for k, w in co.items()]
tot = {b: {k: round(float(np.exp(np.median([abs(np.log(o[b][k])) for o in out]))), 2) for k in ('rW', 'rD', 'rA')} | {k + '_med': round(float(np.median([o[b][k] for o in out])), 2) for k in ('rW', 'rD', 'rA')} for b in ('low', 'bankfull')}; print(tot)
json.dump({'sites': out, 'spearman': co, 'typical': tot}, open(os.path.join(HERE, 'review-B.json'), 'w'), indent=1)
A = json.load(open(os.path.join(HERE, 'review-A.json'))); json.dump({'A_spinup': A, 'B_bed3': {'sites': out, 'spearman': co, 'typical': tot}}, open(os.path.join(HERE, 'review.json'), 'w'), indent=1)
fig, ax = plt.subplots(1, 3, figsize=(20, 6.6)); o = sorted(out, key=lambda s: -s['errG3']); i = np.arange(10); lab = [f"{s['state']}\n{s['errG3']:+.2f}" for s in o]
for a, b, t in zip(ax[:2], ('bankfull', 'low'), ('Near bankfull (0.5-1.5 x the 2-year flood)', 'Low flow (lowest quarter of measurements)')):
    for d, (k, c, n) in enumerate((('rW', '#0891b2', 'width'), ('rD', '#7c3aed', 'mean depth'), ('rA', '#a8a29e', 'area'))):
        a.bar(i + (d - 1) * .27, [s[b][k] - 1 for s in o], .27, bottom=1, color=c, label=n)
    a.set_yscale('log'); a.set_yticks([.25, .5, 1, 2, 4, 8], ['0.25', '0.5', '1', '2', '4', '8']); a.minorticks_off(); a.set_ylim(.2, 14); a.axhline(1, color='k', lw=1); a.axhspan(.8, 1.25, color='#dcfce7', zorder=0); a.set_xticks(i, lab); a.set_xlabel('river, with its G3 error (m); highest readers on the left'); a.set_ylabel('BED-3 / measured'); a.legend(fontsize=9, loc='upper left'); a.set_title(t, loc='left', fontsize=12)
    for j, s in enumerate(o): a.text(j, .215, f"n {s[b]['n']}", ha='center', fontsize=8, color='#b91c1c' if s[b]['n'] < 5 else '#57534e')
a = ax[2]; a.axhline(0, color='#999', lw=.8); a.axvline(1, color='#999', lw=.8)
for s in out: a.scatter(s['bankfull']['rD'], s['errG3'], s=90, color='#c2410c' if s['errG3'] > 0 else '#2563eb'); a.annotate(s['state'], (s['bankfull']['rD'], s['errG3']), textcoords='offset points', xytext=(7, 4))
c = co['bankfull rD vs G3']; a.set_xscale('log'); a.set_xticks([.5, .75, 1, 1.5, 2], ['0.5', '0.75', '1', '1.5', '2']); a.minorticks_off(); a.set_xlabel('BED-3 / measured mean depth near bankfull'); a.set_ylabel('G3 error (m)'); a.set_title(f"Do the depth errors line up with the level errors?\nSpearman {c['rho']:+.2f} (p {c['p']}, n 10)", loc='left', fontsize=12)
fig.suptitle('Review check B: BED-3 channel size against USGS field measurements', x=.01, ha='left', fontsize=13); fig.tight_layout(); fig.savefig(os.path.join(HERE, 'bed3.png'), dpi=80)
