"""BED-3 steps 3-5 (PROTOCOL.md): check B on the 23 DEV gauges, the learned channel model (grouped 5-fold CV by state),
P1-P4, and the charts. Reads the table build.py made; writes benchmarks/rating/bed3/results/<UTC time>/.
   python benchmarks/rating/bed3/model.py
"""
import os
os.environ.setdefault('OMP_NUM_THREADS', '8')
import numpy as np, pandas as pd
from scipy.stats import spearmanr
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.model_selection import GroupKFold
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from common import *
from build import divisions, site_meta

STAMP = time.strftime('%Y-%m-%d_%H%M%S', time.gmtime())
OUT = HERE / 'results' / STAMP
FEATS = ['lnA', 'lnQ2', 'lnRun', 'lnQr', 'lat', 'lon', 'altM', 'div', 'mat']
CATS = {'div': ['LUP', 'APL', 'AHI', 'IPL', 'IHI', 'RMS', 'IMP', 'PMS', 'NA'],
        'mat': ['UNSP', 'SAND', 'GRVL', 'SILT', 'BLDR', 'CBLS', 'LDGE']}
QS = (0.1, 0.5, 0.9)
ABBR = {'New Hampshire': 'NH', 'Rhode Island': 'RI', 'Pennsylvania': 'PA', 'Virginia': 'VA', 'Alabama': 'AL', 'West Virginia': 'WV',
        'Kentucky': 'KY', 'Tennessee': 'TN', 'New York': 'NY', 'Ohio': 'OH', 'Indiana': 'IN', 'Illinois': 'IL', 'Missouri': 'MO',
        'Iowa': 'IA', 'Minnesota': 'MN', 'Wisconsin': 'WI', 'Michigan': 'MI', 'Georgia': 'GA', 'North Carolina': 'NC',
        'South Carolina': 'SC', 'Texas': 'TX', 'Oklahoma': 'OK', 'Kansas': 'KS', 'Colorado': 'CO', 'Maryland': 'MD',
        'Massachusetts': 'MA', 'Connecticut': 'CT', 'Vermont': 'VT', 'Maine': 'ME', 'New Jersey': 'NJ', 'Delaware': 'DE',
        'Mississippi': 'MS', 'Louisiana': 'LA', 'Arkansas': 'AR', 'Nebraska': 'NE', 'South Dakota': 'SD', 'North Dakota': 'ND',
        'Montana': 'MT', 'Wyoming': 'WY', 'Idaho': 'ID', 'Utah': 'UT', 'Nevada': 'NV', 'Arizona': 'AZ', 'New Mexico': 'NM',
        'California': 'CA', 'Oregon': 'OR', 'Washington': 'WA', 'Florida': 'FL'}


def bieger(A):  # src/bathymetry.js CURVES.USA
    return 2.70 * A ** 0.352, 0.30 * A ** 0.213


def bed1(A, q2):  # src/bathymetry.js bed1Bankfull (checked against node: A 150, Q2 40 -> W 25.350, D 1.489)
    Ac = np.clip(A, 10, 2000); r = np.log(np.clip(q2 / A, 0.03, 1.5)); W, D = bieger(A)
    return W * np.exp(0.100 + 0.185 * np.log(Ac) + 0.417 * r), D * np.exp(0.967 + 0.327 * r)


def feats(d):
    X = pd.DataFrame({'lnA': np.log(d.areaKm2), 'lnQ2': np.log(d.Q2), 'lnRun': np.log(d.Q2 / d.areaKm2), 'lnQr': np.log(d.Q / d.Q2),
                      'lat': d.lat, 'lon': d.lon, 'altM': d.altM})
    for c, levels in CATS.items():
        X[c] = pd.Categorical(d[c].where(d[c].isin(levels), levels[-1] if c == 'div' else 'UNSP'), categories=levels).codes
    return X[FEATS]


def fit(X, y, w, q):
    m = HistGradientBoostingRegressor(loss='quantile', quantile=q, max_iter=400, learning_rate=0.06, max_leaf_nodes=31,
                                      min_samples_leaf=40, l2_regularization=1.0, categorical_features=[FEATS.index('div'), FEATS.index('mat')], random_state=0)
    return m.fit(X, y, sample_weight=w)


def train_all(d):
    X, w = feats(d), 1.0 / d.groupby('site_no').site_no.transform('size').values
    M = {f'lnD{q}': fit(X, np.log(d.D), w, q) for q in QS}
    M.update({f'lnW{q}': fit(X, np.log(d.W), w, q) for q in QS})
    s = d['shape'].notna().values
    M['shape'] = fit(X[s], d['shape'][s], w[s], 0.5)
    return M


def predict(M, d):
    X = feats(d); P = pd.DataFrame(index=d.index)
    for k, m in M.items(): P[k] = m.predict(X)
    return P


def gauge_table(d, P):
    """Gauge medians over measurements at 0.5-1.5 x Q2 (PROTOCOL: metrics on gauge medians)."""
    b = (d.Q >= 0.5 * d.Q2) & (d.Q <= 1.5 * d.Q2); dd, pp = d[b], P[b]; rows = []
    for sid, g in dd.groupby('site_no'):
        p = pp.loc[g.index]; A, q2 = g.areaKm2.iloc[0], g.Q2.iloc[0]
        Wb, Db = bieger(A); W1, D1 = bed1(A, q2)
        rows.append({'id': sid, 'state': g.state.iloc[0], 'div': g['div'].iloc[0], 'areaKm2': A, 'Q2': q2, 'n': len(g),
                     'Dm': float(np.median(g.D)), 'Wm': float(np.median(g.W)),
                     'D3': float(np.exp(np.median(p['lnD0.5']))), 'D3lo': float(np.exp(np.median(p['lnD0.1']))), 'D3hi': float(np.exp(np.median(p['lnD0.9']))),
                     'W3': float(np.exp(np.median(p['lnW0.5']))), 'Db': Db, 'Wb': Wb, 'D1': D1, 'W1': W1,
                     'shapeM': float(np.nanmedian(g['shape'])) if g['shape'].notna().any() else None, 'shape3': float(np.median(p['shape']))})
    return pd.DataFrame(rows)


def scores(G, k, meas='Dm'):
    e = np.log(G[k] / G[meas]); y = np.log(G[meas]); r2 = 1 - np.sum((np.log(G[k]) - y) ** 2) / np.sum((y - y.mean()) ** 2)
    yl = G[meas]; r2lin = 1 - np.sum((G[k] - yl) ** 2) / np.sum((yl - yl.mean()) ** 2)
    return {'n': int(len(G)), 'R2_ln': round(float(r2), 3), 'R2_linear': round(float(r2lin), 3), 'median_ln_ratio': round(float(np.median(e)), 3),
            'median_abs_ln_ratio': round(float(np.median(np.abs(e))), 3)}


def cm_rows(sid):
    """DEV gauge channel-measurements from the cached API replies, in m and m3/s."""
    url = f'https://api.waterdata.usgs.gov/ogcapi/v0/collections/channel-measurements/items?monitoring_location_id=USGS-{sid}&limit=10000&f=json'
    rows = []
    for f in get_all(url):
        p = f['properties']
        try: Q, W, A = float(p['channel_flow']), float(p['channel_width']), float(p['channel_area'])
        except (TypeError, ValueError): continue
        if not (Q > 0 and W > 0 and A > 0): continue
        fq = CFS if 'ft' in str(p.get('channel_flow_unit', 'ft')) else 1; fw = FT if 'ft' in str(p.get('channel_width_unit', 'ft')) else 1
        fa = FT * FT if 'ft' in str(p.get('channel_area_unit', 'ft')) else 1
        mat = {'s': 'SAND', 'g': 'GRVL', 'si': 'SILT', 'b': 'BLDR', 'c': 'CBLS', 'l': 'LDGE', 'be': 'LDGE'}
        m = str(p.get('channel_material') or '').lower(); code = 'UNSP'
        for key, v in (('silt', 'SILT'), ('sand', 'SAND'), ('gravel', 'GRVL'), ('boulder', 'BLDR'), ('cobble', 'CBLS'), ('ledge', 'LDGE'), ('bedrock', 'LDGE')):
            if key in m: code = v; break
        rows.append({'Q': Q * fq, 'W': W * fw, 'A': A * fa, 'year': int(str(p['time'])[:4]), 'mat': code})
    return pd.DataFrame(rows)


def main():
    low_priority(); OUT.mkdir(parents=True, exist_ok=True)
    d = pd.read_csv(CACHE / 'train.csv', dtype={'site_no': str})
    dv_h = pd.read_csv(CACHE / 'dev-hydroswot.csv', dtype={'site_no': str})
    meta, q2 = site_meta(); dev = dev_sites()

    # ---- check B (DEV channel check) -----------------------------------------------------------------------------
    log('[3/6] check B on the 23 DEV gauges')
    B, devrows = [], []
    dl = [s for s in dev]; dvdiv = divisions([meta.get(s['id'], {}).get('lon') or np.nan for s in dl], [meta.get(s['id'], {}).get('lat') or np.nan for s in dl])
    for s, dvd in zip(dl, dvdiv):
        sid, m = s['id'], meta.get(s['id'], {}); Q2 = q2.get(sid)
        cm = cm_rows(sid); src = 'api'
        if not len(cm):
            h = dv_h[dv_h.site_no == sid]; cm = pd.DataFrame({'Q': h.Q, 'W': h.W, 'A': h.W * h.D, 'year': h.year, 'mat': h.mat}); src = 'hydroswot'
        hs = dv_h[dv_h.site_no == sid]
        rec = {'id': sid, 'state': s['state'], 'error': s['error'], 'areaKm2': s['areaKm2'], 'Q2': Q2, 'source': src, 'nAll': int(len(cm))}
        if Q2 and len(cm):
            ib = cm[cm.Q <= 0.8 * Q2]; ib2 = ib[ib.year >= 2000]; ib = ib2 if len(ib2) else ib
            if len(ib):
                rec.update({'nInBank': int(len(ib)), 'since2000': bool(len(ib2)), 'Wm': float(np.median(ib.W)), 'Am': float(np.median(ib.A))})
                rec['Dm'] = rec['Am'] / rec['Wm']
            hib = hs[hs.Q <= 0.8 * Q2]
            if hib.Dmax.notna().any(): rec['DmaxM'] = float(np.nanmedian(hib.Dmax))
            Wb, Db = bieger(s['areaKm2']); W1, D1 = bed1(s['areaKm2'], Q2); rec.update({'Wb': Wb, 'Db': Db, 'W1': W1, 'D1': D1})
            # DEV rows for P3 (0.5-1.5 x Q2), features for the trained model
            mat = cm.mat.mode().iloc[0] if 'mat' in cm and len(cm) else 'UNSP'
            for _, r in cm.iterrows():
                devrows.append({'site_no': sid, 'state': s['state'], 'div': dvd, 'lat': m.get('lat'), 'lon': m.get('lon'), 'altM': (m.get('altFt') or np.nan) * FT,
                                'areaKm2': s['areaKm2'], 'Q2': Q2, 'Q': r.Q, 'W': r.W, 'D': r.A / r.W, 'shape': np.nan, 'mat': r.mat if r.mat != 'UNSP' else mat})
        B.append(rec)
    B = pd.DataFrame(B); Bs = B.dropna(subset=['Dm'])
    rho, pv = spearmanr(Bs.error, Bs.Dm)
    rhoW, _ = spearmanr(Bs.error, Bs.Wm)
    verdict = 'pass (hidden channel explains the high misses)' if rho >= 0.4 else ('fail: rho < 0.2, roughness or structures lead' if rho < 0.2 else 'fail: between 0.2 and 0.4, inconclusive')
    checkB = {'made': STAMP, 'rule': 'B1: Spearman rho(error, D_m) >= 0.4 passes; < 0.2 says the hidden channel does not explain the misses',
              'n': int(len(Bs)), 'rho_error_Dm': round(float(rho), 3), 'p': round(float(pv), 4), 'rho_error_Wm': round(float(rhoW), 3), 'B1': verdict,
              'sites': json.loads(B.to_json(orient='records'))}
    log(f'[3/6] check B: n {len(Bs)}, rho(error, D_m) {rho:.3f} -> {verdict}')

    fig, ax = plt.subplots(figsize=(7.5, 5.2))
    ax.scatter(Bs.Dm, Bs.error, s=36, color='#2a6f97', zorder=3)
    for _, r in Bs.iterrows(): ax.annotate(ABBR.get(r.state, r.state[:2]), (r.Dm, r.error), xytext=(4, 3), textcoords='offset points', fontsize=8, color='#333')
    ax.axhline(0, color='#999', lw=0.8); ax.set_xscale('log')
    ax.set_xlabel('Measured in-bank mean depth D_m (m, flow ≤ 0.8 × Q2)'); ax.set_ylabel('RT-3 intermediate error (m, model − gauge)')
    ax.set_title(f'Check B: DEV error vs hidden channel depth (n={len(Bs)}, Spearman ρ={rho:.2f}; pass ≥ 0.4)', fontsize=10)
    ax.grid(alpha=0.25); fig.tight_layout(); fig.savefig(OUT / 'checkB-error-vs-depth.png', dpi=150); plt.close(fig)

    # ---- BED-3 grouped CV by state ---------------------------------------------------------------------------------
    states = np.array(sorted(d.state.unique())); gkf = GroupKFold(n_splits=5)
    P = pd.DataFrame(index=d.index, columns=[f'lnD{q}' for q in QS] + [f'lnW{q}' for q in QS] + ['shape'], dtype=float)
    for k, (tr, te) in enumerate(gkf.split(d, groups=d.state), 1):
        log(f'[4/6] CV fold {k} of 5: {d.iloc[te].state.nunique()} states held out, {d.iloc[tr].site_no.nunique()} training gauges')
        M = train_all(d.iloc[tr]); P.iloc[te] = predict(M, d.iloc[te]).values
    G = gauge_table(d, P)
    cv = {k: scores(G, k) for k in ('D3', 'Db', 'D1')}
    cvW = {k: scores(G, k, 'Wm') for k in ('W3', 'Wb', 'W1')}
    s3, s1 = cv['D3'], cv['D1']
    cover = float(np.mean((G.Dm >= G.D3lo) & (G.Dm <= G.D3hi)))
    P1 = s3['R2_ln'] >= 0.5 and abs(s3['median_ln_ratio']) <= 0.1
    P2 = s3['median_abs_ln_ratio'] <= 0.75 * s1['median_abs_ln_ratio']
    P4 = 0.70 <= cover <= 0.90
    sh = G.dropna(subset=['shapeM'])
    res_cv = {'made': STAMP, 'split': 'GroupKFold(5) by state', 'gauges_scored': int(len(G)), 'states': int(G.state.nunique()),
              'depth': cv, 'width': cvW, 'band_p10_p90_coverage': round(cover, 3),
              'shape': {'n': int(len(sh)), 'median_measured': round(float(sh.shapeM.median()), 3), 'median_pred': round(float(sh.shape3.median()), 3),
                        'median_abs_ln_ratio': round(float(np.median(np.abs(np.log(sh.shape3 / sh.shapeM)))), 3) if len(sh) else None},
              'P1': {'rule': 'state-held-out depth R2 >= 0.5 and |median ln(Dpred/Dmeas)| <= 0.1 (R2 on ln D over gauges)', 'R2_ln': s3['R2_ln'], 'R2_linear': s3['R2_linear'],
                     'median_ln_ratio': s3['median_ln_ratio'], 'pass': bool(P1)},
              'P2': {'rule': 'median |ln(Dpred/Dmeas)| at least 25 % below the BED-1 law', 'bed3': s3['median_abs_ln_ratio'], 'bed1': s1['median_abs_ln_ratio'],
                     'reduction': round(1 - s3['median_abs_ln_ratio'] / s1['median_abs_ln_ratio'], 3), 'pass': bool(P2)},
              'P4': {'rule': 'p10-p90 band contains the measured depth at 70-90 % of held-out gauges', 'coverage': round(cover, 3), 'pass': bool(P4)},
              'gauges': json.loads(G.round(4).to_json(orient='records'))}
    save_json(OUT / 'bed3-cv.json', res_cv)
    log(f'[4/6] CV: {len(G)} gauges; BED-3 {s3}; BED-1 {s1}; Bieger {cv["Db"]}; coverage {cover:.3f}')

    # ---- DEV (P3): train on the whole pool, predict the 23 ---------------------------------------------------------
    log('[5/6] final model on the whole training pool, DEV check')
    M = train_all(d)
    DV = pd.DataFrame(devrows)
    if len(DV):
        DV['mat'] = DV.mat.fillna('UNSP'); PD = predict(M, DV); GD = gauge_table(DV, PD)
    else:
        GD = pd.DataFrame()
    dev3, dev1, devb = (scores(GD, k) if len(GD) else None for k in ('D3', 'D1', 'Db'))
    P3 = bool(len(GD) and dev3['median_abs_ln_ratio'] < dev1['median_abs_ln_ratio'])
    # B2: bankfull (Q = Q2) BED-3 depth at each DEV gauge beside D_m and the curves
    if len(DV):
        bf = DV.drop_duplicates('site_no').copy(); bf['Q'] = bf.Q2; Pb = predict(M, bf)
        bfm = dict(zip(bf.site_no, np.exp(Pb['lnD0.5']))); B['D3_bankfull'] = B.id.map(bfm)
        checkB['sites'] = json.loads(B.to_json(orient='records'))
    save_json(OUT / 'checkB.json', checkB)
    save_json(OUT / 'bed3-dev.json', {'made': STAMP, 'gauges_scored': int(len(GD)), 'rule': 'P3: DEV median |ln(Dpred/Dmeas)| below the BED-1 law',
                                      'depth': {'D3': dev3, 'D1': dev1, 'Db': devb}, 'P3': {'pass': P3},
                                      'gauges': json.loads(GD.round(4).to_json(orient='records')) if len(GD) else []})
    log(f'[5/6] DEV: {len(GD)} gauges in the 0.5-1.5 Q2 band; BED-3 {dev3}; BED-1 {dev1}; P3 {"pass" if P3 else "fail"}')

    # ---- charts --------------------------------------------------------------------------------------------------
    fig, axs = plt.subplots(1, 3, figsize=(14, 4.8), sharex=True, sharey=True)
    for ax, (k, name) in zip(axs, (('D3', 'BED-3 (learned)'), ('Db', 'Bieger nationwide'), ('D1', 'BED-1 law'))):
        sc = cv[k]; ax.scatter(G.Dm, G[k], s=6, alpha=0.35, color='#2a6f97')
        if len(GD): ax.scatter(GD.Dm, GD[k], s=26, color='#d1495b', label='DEV 23 (not in CV)', zorder=3)
        lo, hi = 0.05, 30; ax.plot([lo, hi], [lo, hi], color='#333', lw=0.8); ax.set_xscale('log'); ax.set_yscale('log'); ax.set_xlim(lo, hi); ax.set_ylim(lo, hi)
        ax.set_title(f'{name}\nR²(ln) {sc["R2_ln"]}, median |ln ratio| {sc["median_abs_ln_ratio"]}, bias {sc["median_ln_ratio"]}', fontsize=9)
        ax.set_xlabel('Measured mean depth (m, gauge median at 0.5–1.5 × Q2)'); ax.grid(alpha=0.25, which='both')
    axs[0].set_ylabel('Predicted mean depth (m)'); axs[0].legend(fontsize=8, loc='upper left')
    fig.suptitle(f'Depth at held-out states (grouped 5-fold CV by state, {len(G)} gauges)', fontsize=11); fig.tight_layout()
    fig.savefig(OUT / 'pred-vs-measured-depth.png', dpi=150); plt.close(fig)

    Gs = G.sort_values('D3').reset_index(drop=True); inside = (Gs.Dm >= Gs.D3lo) & (Gs.Dm <= Gs.D3hi)
    fig, ax = plt.subplots(figsize=(11, 4.6)); x = np.arange(len(Gs))
    ax.fill_between(x, Gs.D3lo, Gs.D3hi, color='#9ecae1', alpha=0.6, step='mid', label='BED-3 p10–p90')
    ax.scatter(x[inside], Gs.Dm[inside], s=4, color='#2a6f97', label=f'measured, inside ({inside.mean():.0%})')
    ax.scatter(x[~inside], Gs.Dm[~inside], s=6, color='#d1495b', label=f'measured, outside ({(~inside).mean():.0%})')
    ax.set_yscale('log'); ax.set_xlabel('Held-out gauges, sorted by predicted depth'); ax.set_ylabel('Mean depth (m)')
    ax.set_title(f'Band coverage at held-out states: {cover:.1%} (P4 passes at 70–90 %)', fontsize=10); ax.legend(fontsize=8); ax.grid(alpha=0.25)
    fig.tight_layout(); fig.savefig(OUT / 'band-coverage.png', dpi=150); plt.close(fig)

    summary = {'checkB': {k: checkB[k] for k in ('n', 'rho_error_Dm', 'rho_error_Wm', 'B1')}, 'P1': res_cv['P1'], 'P2': {k: v for k, v in res_cv['P2'].items()},
               'P3': {'bed3': dev3 and dev3['median_abs_ln_ratio'], 'bed1': dev1 and dev1['median_abs_ln_ratio'], 'n': int(len(GD)), 'pass': P3}, 'P4': res_cv['P4']}
    save_json(OUT / 'summary.json', summary)
    log(f'[6/6] results in benchmarks/rating/bed3/results/{STAMP}: ' + json.dumps(summary))


if __name__ == '__main__':
    main()
