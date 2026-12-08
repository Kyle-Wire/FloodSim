"""BED-3 sensitivity (reported, no pass line): how much of the CV skill an ungauged river would keep.
(a) no channel material (unknown at an ungauged river); (b) (a) plus Q2 with regression-like error: each held-out
gauge's Q2 multiplied by exp(N(0, 0.5)) at prediction time (StreamStats regional regressions carry roughly 40-60 %
standard error; 0.5 in ln is an assumption, not a measured value). Same folds as model.py.
   python benchmarks/rating/bed3/sens.py <results dir>
"""
import sys
from model import *


def run(d, noisy, nomat, seed=0):
    d = d.copy()
    if nomat: d['mat'] = 'UNSP'
    rng = np.random.default_rng(seed); P = pd.DataFrame(index=d.index, columns=[f'lnD{q}' for q in QS] + [f'lnW{q}' for q in QS] + ['shape'], dtype=float)
    for tr, te in GroupKFold(n_splits=5).split(d, groups=d.state):
        M = train_all(d.iloc[tr]); t = d.iloc[te].copy()
        if noisy:
            f = pd.Series(np.exp(rng.normal(0, 0.5, t.site_no.nunique())), index=t.site_no.unique()); t['Q2p'] = t.Q2 * t.site_no.map(f).values
            t2 = t.copy(); t2['Q2'] = t2.Q2p; t2['Q'] = t.Q / t.Q2 * t2.Q2p   # same flow ratio, wrong Q2 level
            P.iloc[te] = predict(M, t2).values
        else:
            P.iloc[te] = predict(M, t).values
    G = gauge_table(d, P)
    return {'depth': scores(G, 'D3'), 'coverage': round(float(np.mean((G.Dm >= G.D3lo) & (G.Dm <= G.D3hi))), 3)}


def main():
    low_priority(); out = Path(sys.argv[1]); d = pd.read_csv(CACHE / 'train.csv', dtype={'site_no': str})
    res = {'no_material': run(d, False, True), 'no_material_Q2_noise_0.5': run(d, True, True)}
    save_json(out / 'sensitivity.json', res); log(f'[6/6] sensitivity: {json.dumps(res)}')


if __name__ == '__main__':
    main()
