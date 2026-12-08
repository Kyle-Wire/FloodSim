"""BED-3b: the ungauged model, its band widening, and the export to FloodSim.
1. Retrain without channel material (unknown at an ungauged river). Same grouped 5-fold CV by state as model.py.
2. Band widening: in ln depth, [p50 - k(p50 - p10), p50 + k(p90 - p50)]. k is the smallest value (step 0.01) at which
   the 'Q2 scattered' check (each held-out gauge's Q2 times exp(N(0, 0.5)), the flow ratio kept) holds >= 80 % coverage,
   the middle of P4's 70-90 %. Coverage is reported clean and scattered at that k.
3. Final models on the whole training pool -> src/bed3-model.js (sklearn histogram-GBM trees as plain arrays, plus a
   0.1 degree run-length grid of the Fenneman divisions) and tests/data/bed3-check.json (a test table with sklearn's
   own predictions; the JS evaluator must match them to 1e-6).
   python benchmarks/rating/bed3/export.py
"""
import sys
from model import *
from build import read_physio
import model as MD

MD.FEATS = FEATS2 = ['lnA', 'lnQ2', 'lnRun', 'lnQr', 'lat', 'lon', 'altM', 'div']
OUTS = [f'lnD{q}' for q in QS] + [f'lnW{q}' for q in QS] + [f'shape{q}' for q in QS]
ROOT = RATING.parent.parent


def fit2(X, y, w, q):
    m = HistGradientBoostingRegressor(loss='quantile', quantile=q, max_iter=400, learning_rate=0.06, max_leaf_nodes=31, min_samples_leaf=40,
                                      l2_regularization=1.0, categorical_features=[FEATS2.index('div')], random_state=0)
    return m.fit(X, y, sample_weight=w)


def feats2(d):
    return MD.feats(d.assign(mat='UNSP'))[FEATS2]


def train2(d):
    X, w = feats2(d), 1.0 / d.groupby('site_no').site_no.transform('size').values
    M = {f'lnD{q}': fit2(X, np.log(d.D), w, q) for q in QS}
    M.update({f'lnW{q}': fit2(X, np.log(d.W), w, q) for q in QS})
    s = d['shape'].notna().values
    M.update({f'shape{q}': fit2(X[s], d['shape'][s], w[s], q) for q in QS})
    return M


def pred2(M, d):
    X = feats2(d); return pd.DataFrame({k: m.predict(X) for k, m in M.items()}, index=d.index)


def gauge_bands(d, P):
    b = (d.Q >= 0.5 * d.Q2) & (d.Q <= 1.5 * d.Q2); g = pd.concat([d[b][['site_no', 'state', 'D']], P[b]], axis=1)
    return g.groupby('site_no').agg(state=('state', 'first'), lnDm=('D', lambda v: np.log(np.median(v))), lo=('lnD0.1', 'median'), mid=('lnD0.5', 'median'), hi=('lnD0.9', 'median'))


def cover(G, k):
    return float(np.mean((G.lnDm >= G.mid - k * (G.mid - G.lo)) & (G.lnDm <= G.mid + k * (G.hi - G.mid))))


def export_tree_model(m):
    """One histogram-GBM regressor -> {b: baseline, p: column order, c: {column: raw categories}, t: trees}. sklearn moves
    categorical columns to the front and ordinal-encodes them (sorted raw categories -> 0..n-1, unknown -> missing);
    x' = [x[p[0]], x[p[1]], ...] with those columns encoded. Tree rows: [feature, threshold | 8-word left-category
    bitset, left, right, leaf value (shrunk), missing goes left, categorical]; a leaf has feature -1."""
    pp = m._preprocessor; perm, cats = [], {}
    if pp is None: perm = list(range(m.n_features_in_))
    else:
        for name, tr, mask in pp.transformers_:
            if name == 'remainder': continue
            cols = list(np.flatnonzero(mask))
            if name == 'encoder':
                for q, c in enumerate(cols): cats[len(perm) + q] = [float(v) for v in tr.categories_[q]]
            perm += [int(c) for c in cols]
    trees = []
    for (p,) in m._predictors:
        nd = p.nodes; rows = []
        for i in range(len(nd)):
            n = nd[i]
            if n['is_leaf']: rows.append([-1, 0, 0, 0, float(n['value']), 0, 0]); continue
            thr = [int(v) for v in p.raw_left_cat_bitsets[n['bitset_idx']]] if n['is_categorical'] else float(n['num_threshold'])
            rows.append([int(n['feature_idx']), thr, int(n['left']), int(n['right']), 0.0, int(n['missing_go_to_left']), int(n['is_categorical'])])
        trees.append(rows)
    return {'b': float(np.ravel(m._baseline_prediction)[0]), 'p': perm, 'c': {str(k): v for k, v in cats.items()}, 't': trees}


def ref_eval(E, X):
    """numpy re-evaluation of an exported model (checks the export before the JS sees it)."""
    out = np.full(len(X), E['b'])
    for r, x0 in enumerate(X):
        x = [x0[c] for c in E['p']]
        for k, cs in E['c'].items():
            v = x[int(k)]; x[int(k)] = float(cs.index(v)) if not np.isnan(v) and v in cs else np.nan
        for t in E['t']:
            i = 0
            while t[i][0] >= 0:
                f, thr, l, rr, _, ml, cat = t[i]; v = x[f]
                if np.isnan(v): i = l if ml else rr
                elif cat: c = int(v); i = l if (thr[c // 32] >> (c % 32)) & 1 else rr
                else: i = l if v <= thr else rr
            out[r] += t[i][4]
    return out


def compact(E):
    """The JS form: a leaf is its value; a split is [feature, threshold | bitset, left, right, missing-left]. Leaf values at
    10 significant digits, thresholds exact (a rounded threshold can flip a split; the tests hold the JS to sklearn within 1e-6)."""
    r = lambda v: float(f'{v:.10g}')
    return {'b': r(E['b']), 'p': E['p'], 'c': E['c'],
            't': [[r(n[4]) if n[0] < 0 else [n[0], n[1], n[2], n[3], n[5]] for n in t] for t in E['t']]}


def division_grid(step=0.1, lat0=24.0, lat1=50.0, lon0=-125.0, lon1=-66.0):
    from shapely.geometry import Point
    from shapely.strtree import STRtree
    polys = read_physio(); tree = STRtree([p for p, _ in polys]); codes = CATS['div']
    nyg, nxg = int(round((lat1 - lat0) / step)), int(round((lon1 - lon0) / step)); rows = []
    for j in range(nyg):
        lat = lat0 + (j + 0.5) * step; row = []
        for i in range(nxg):
            pt = Point(lon0 + (i + 0.5) * step, lat); hit = [q for q in tree.query(pt) if polys[q][0].covers(pt)]
            row.append(codes.index(polys[hit[0]][1]) if hit else codes.index('NA'))
        rle, a = [], 0
        while a < len(row):
            b = a
            while b < len(row) and row[b] == row[a]: b += 1
            rle.append(chr(65 + row[a]) + (str(b - a) if b - a > 1 else '')); a = b   # 'C12' = division 2 for 12 cells
        rows.append(''.join(rle))
    return {'lat0': lat0, 'lon0': lon0, 'step': step, 'nx': nxg, 'ny': nyg, 'codes': codes, 'rows': rows}


def main():
    low_priority(); out = Path(sys.argv[1]) if len(sys.argv) > 1 else OUT; out.mkdir(parents=True, exist_ok=True)
    LOGF = 'Flood--bed3b.log'
    import common; common.LOG = common.LOG.with_name(LOGF)
    d = pd.read_csv(CACHE / 'train.csv', dtype={'site_no': str}); rng = np.random.default_rng(0)
    Pc = pd.DataFrame(index=d.index, columns=OUTS, dtype=float); Pn = Pc.copy()
    for k, (tr, te) in enumerate(GroupKFold(n_splits=5).split(d, groups=d.state), 1):
        common.log(f'[1/6] ungauged CV fold {k} of 5')
        M = train2(d.iloc[tr]); t = d.iloc[te]; Pc.iloc[te] = pred2(M, t)[OUTS].values
        f = pd.Series(np.exp(rng.normal(0, 0.5, t.site_no.nunique())), index=t.site_no.unique()); fq = t.site_no.map(f).values
        Pn.iloc[te] = pred2(M, t.assign(Q2=t.Q2 * fq, Q=t.Q * fq))[OUTS].values
    Gc, Gn = gauge_bands(d, Pc), gauge_bands(d, Pn)
    sc = lambda G: {'n': int(len(G)), 'R2_ln': round(float(1 - np.sum((G.mid - G.lnDm) ** 2) / np.sum((G.lnDm - G.lnDm.mean()) ** 2)), 3),
                    'median_ln_ratio': round(float(np.median(G.mid - G.lnDm)), 3), 'median_abs_ln_ratio': round(float(np.median(np.abs(G.mid - G.lnDm))), 3)}
    ks = np.round(np.arange(1.0, 2.501, 0.01), 2); kstar = next((float(k) for k in ks if cover(Gn, k) >= 0.80), None)
    res = {'made': STAMP, 'model': 'no channel material; features ' + ', '.join(FEATS2),
           'clean': {**sc(Gc), 'coverage_k1': round(cover(Gc, 1), 3)}, 'Q2_scattered_0.5': {**sc(Gn), 'coverage_k1': round(cover(Gn, 1), 3)},
           'widening': {'rule': 'smallest k (0.01 steps) with scattered-Q2 coverage >= 80 % (middle of 70-90 %)', 'k': kstar,
                        'coverage_scattered': round(cover(Gn, kstar), 3) if kstar else None, 'coverage_clean': round(cover(Gc, kstar), 3) if kstar else None}}
    common.log(f'[2/6] ungauged: {json.dumps(res)}')
    fig, ax = plt.subplots(figsize=(6.8, 4.4))
    ax.plot(ks, [cover(Gc, k) for k in ks], label='Q2 from the gauge', color='#2a6f97'); ax.plot(ks, [cover(Gn, k) for k in ks], label='Q2 scattered ×exp(N(0,0.5))', color='#d1495b')
    ax.axhspan(0.70, 0.90, color='#999', alpha=0.15, label='P4 70–90 %'); ax.axvline(kstar or 1, color='#333', lw=0.8, ls='--')
    ax.set_xlabel('band widening k (ln depth, about p50)'); ax.set_ylabel('share of held-out gauges inside'); ax.grid(alpha=0.25); ax.legend(fontsize=8)
    ax.set_title(f'BED-3 ungauged band: k = {kstar} gives {cover(Gn, kstar):.0%} (scattered), {cover(Gc, kstar):.0%} (clean)', fontsize=9)
    fig.tight_layout(); fig.savefig(out / 'ungauged-band-widening.png', dpi=150); plt.close(fig)

    common.log('[3/6] final ungauged models on the whole pool, export')
    M = train2(d); E = {k: export_tree_model(m) for k, m in M.items()}
    # test table: 300 training rows at their own flow, 200 at bankfull, edge values (each division, missing altitude)
    T = pd.concat([d.sample(300, random_state=1), d.sample(200, random_state=2).assign(Q=lambda x: x.Q2)])
    extra = T.head(len(CATS['div'])).copy(); extra['div'] = CATS['div']; extra.iloc[0, extra.columns.get_loc('altM')] = np.nan
    T = pd.concat([T, extra]); X = feats2(T); P = pred2(M, T)
    for k in OUTS:
        err = np.max(np.abs(ref_eval(E[k], X.values.astype(float)) - P[k].values))
        if err > 1e-9: raise SystemExit(f'export check failed for {k}: {err}')
    common.log('[3/6] export re-evaluated in numpy: matches sklearn to 1e-9 on 509 rows')
    model = {'about': 'BED-3 (FloodSim benchmarks/rating/bed3): channel width, mean depth and max/mean depth shape at a flow, '
                      'learned from USGS HYDRoSWOT (CC0) at 5,747 gauges; no channel material (ungauged use). '
                      f'Trained {STAMP}. Quantiles p10/p50/p90; ln W and ln D in metres.',
             'features': FEATS2, 'divisions': CATS['div'], 'bandK': kstar, 'cv': res, 'models': {k: compact(v) for k, v in E.items()}, 'grid': division_grid()}
    js = ('// Generated by benchmarks/rating/bed3/export.py: do not edit. BED-3 learned channel model (see src/bed3.js).\n'
          'export const BED3_MODEL = ' + json.dumps(model, separators=(',', ':')) + ';\n')
    (ROOT / 'src' / 'bed3-model.js').write_text(js, encoding='utf8')
    test = {'features': FEATS2, 'rows': np.where(np.isnan(X.values), None, X.values).tolist(), 'pred': {k: P[k].tolist() for k in OUTS}}
    (ROOT / 'tests' / 'data').mkdir(exist_ok=True); (ROOT / 'tests' / 'data' / 'bed3-check.json').write_text(json.dumps(test), encoding='utf8')
    save_json(out / 'bed3-ungauged.json', res)
    common.log(f'[3/6] wrote src/bed3-model.js ({len(js) / 1e6:.2f} MB) and tests/data/bed3-check.json ({len(test["rows"])} rows)')


if __name__ == '__main__':
    main()
