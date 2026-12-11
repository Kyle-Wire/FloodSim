# P10 step 1: is the estimated surveyed bed (stage - K x mean depth, K = 1.45 national HYDRoSWOT median max/mean) biased?
# At the 15 DEV gauges with HYDRoSWOT max depth, the bed is computed both ways from the same sources and filters as geo.py /
# ../bedsurvey/bedsurvey.py. -> estcheck.json, estcheck.png (FINDINGS in estcheck.md)
import json, os, statistics as st, numpy as np, pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..')); P = os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects'); FT = .3048
SITES = json.load(open(os.path.join(ROOT, 'benchmarks', 'rating', 'bed3', 'dev.json')))['sites']; G = json.load(open(os.path.join(HERE, '.cache', 'geo.json')))
hs = pd.read_csv(os.path.join(ROOT, 'benchmarks', 'rating', '.cache', 'bed3', 'hydroswot', 'SWOT_ADCP_Dataset.txt'), sep='\t', dtype={'site_no': str}, low_memory=False, encoding='latin1',
                 usecols=['site_no', 'q_meas_dt', 'q_va', 'stage_va', 'stream_wdth_va', 'xsec_area_va', 'mean_depth_va', 'max_depth_va'])
both = hs[(hs.max_depth_va > 0) & (hs.mean_depth_va > 0)]; K = float((both.max_depth_va / both.mean_depth_va).median())
chan = {}; api = os.path.join(ROOT, 'benchmarks', 'rating', '.cache', 'bed3', 'api')
for f in os.listdir(api):
    s = open(os.path.join(api, f), encoding='utf-8').read()
    if 'channel_width' not in s: continue
    try: j = json.loads(s)
    except Exception: continue
    for x in j.get('features', []):
        p = x.get('properties', {}); sid = (p.get('monitoring_location_id') or '').replace('USGS-', '')
        if p.get('channel_width') is not None: chan.setdefault(sid, {})[p.get('id') or x.get('id')] = p
med = lambda v: float(np.median(v)) if len(v) else None; out = []
for s in SITES:
    sid = s['id']; rt1 = json.load(open(os.path.join(P, f'RT-3 {sid} A', 'rt1.json'), encoding='utf-8')); datum = rt1['datum']; rows = []
    for _, r in hs[hs.site_no == sid].iterrows():
        if not (r.stage_va > -50): continue
        md = r.mean_depth_va if r.mean_depth_va > 0 else (r.xsec_area_va / r.stream_wdth_va if r.stream_wdth_va > 0 and r.xsec_area_va > 0 else None)
        rows.append({'src': 'HYDRoSWOT', 'date': str(r.q_meas_dt)[:10], 'q': r.q_va * FT ** 3, 'stage': datum + r.stage_va * FT, 'meanD': md * FT if md else None, 'maxD': r.max_depth_va * FT if r.max_depth_va > 0 else None, 'mdFromA': not (r.mean_depth_va > 0)})
    vis = {m.get('visit'): m for m in rt1.get('measurements', [])}
    for p in chan.get(sid, {}).values():
        m = vis.get(p.get('field_visit_id'))
        if not m or not (float(p.get('channel_area') or 0) > 0 and float(p.get('channel_width') or 0) > 0): continue
        W, A = float(p['channel_width']) * FT, float(p['channel_area']) * FT * FT; rows.append({'src': 'channel-meas', 'date': (m.get('time') or '')[:10], 'q': m['q'], 'stage': datum + m['gh'], 'meanD': A / W, 'maxD': None, 'chName': p.get('channel_name'), 'mdFromA': True})
    qs = sorted(r['q'] for r in rows if r['q'] and r['q'] > 0); q25 = qs[max(0, int(0.25 * (len(qs) - 1)))] if qs else None
    low = [r for r in rows if q25 is not None and r['q'] <= q25]; mx = [r for r in low if r['maxD']]; usedAll = len(mx) < 3
    if usedAll: mx = [r for r in rows if r['maxD']]
    bm = med([r['stage'] - r['maxD'] for r in mx]) if mx else None
    pair = [r for r in rows if r['maxD'] and r['meanD'] and not r['mdFromA']]; Ks = med([r['maxD'] / r['meanD'] for r in pair]) if pair else None
    est = [r for r in low if r['meanD']]; be = med([r['stage'] - K * r['meanD'] for r in est]) if est else None; bs = med([r['stage'] - Ks * r['meanD'] for r in est]) if est and Ks else None
    estH = [r for r in est if r['src'] == 'HYDRoSWOT']; estC = [r for r in est if r['src'] != 'HYDRoSWOT']
    # same-row test (HYDRoSWOT rows that have both): how far K x mean depth falls short of the measured max depth
    allE = [r for r in rows if r['meanD']]; beAll = med([r['stage'] - K * r['meanD'] for r in allE]) if allE else None
    hiE = [r for r in rows if r['meanD'] and q25 is not None and r['q'] > q25]; beHi = med([r['stage'] - K * r['meanD'] for r in hiE]) if hiE else None
    same = med([(r['stage'] - K * r['meanD']) - (r['stage'] - r['maxD']) for r in pair])
    lid = G[sid]['lidar_low_m']
    o = dict(site=sid, state=s['state'], how=G[sid]['survey_how'][:3], nRows=len(rows), q25=q25, nLow=len(low), bedMax=bm, nMax=len(mx), maxFromAllFlows=usedAll, maxQoverQ25=med([r['q'] / q25 for r in mx]) if mx else None,
             bedEst=be, nEst=len(est), nEstHydroswot=len(estH), nEstChannel=len(estC), bedEstOwnK=bs, Kown=Ks, nPair=len(pair), estMinusMax=None if bm is None or be is None else be - bm, ownKminusMax=None if bm is None or bs is None else bs - bm,
             sameRowEstMinusMax=same, estAllFlowsMinusMax=None if bm is None or beAll is None else beAll - bm, estAboveQ25MinusMax=None if bm is None or beHi is None else beHi - bm, deficitEstAllFlows=None if beAll is None else lid - beAll, lidarLow=lid, deficitMax=None if bm is None else lid - bm, deficitEst=None if be is None else lid - be,
             estHydroswotMinusMax=None if bm is None or not estH else med([r['stage'] - K * r['meanD'] for r in estH]) - bm, estChannelMinusMax=None if bm is None or not estC else med([r['stage'] - K * r['meanD'] for r in estC]) - bm,
             lowMeanD=med([r['meanD'] for r in est]), lowStageMinusLidar=med([r['stage'] - lid for r in est]))
    out.append({k: (round(v, 3) if isinstance(v, float) else v) for k, v in o.items()})
    print({k: v for k, v in out[-1].items()}, flush=True)
M = [o for o in out if o['how'] == 'max']; E = [o for o in out if o['how'] != 'max']
d = [o['estMinusMax'] for o in M if o['estMinusMax'] is not None]; d2 = [o['ownKminusMax'] for o in M if o['ownKminusMax'] is not None]
summ = dict(K=K, n=len(d), estMinusMax_median=med(d), estMinusMax_mean=float(np.mean(d)), estMinusMax_iqr=[float(np.percentile(d, 25)), float(np.percentile(d, 75))], estMinusMax_range=[min(d), max(d)],
            ownK_n=len(d2), ownKminusMax_median=med(d2), ownKminusMax_iqr=[float(np.percentile(d2, 25)), float(np.percentile(d2, 75))] if d2 else None,
            sameRow_median=med([o['sameRowEstMinusMax'] for o in M if o['sameRowEstMinusMax'] is not None]), estAllFlowsMinusMax_median=med([o['estAllFlowsMinusMax'] for o in M if o['estAllFlowsMinusMax'] is not None]), estAboveQ25MinusMax_median=med([o['estAboveQ25MinusMax'] for o in M if o['estAboveQ25MinusMax'] is not None]), estChannelMinusMax_median=med([o['estChannelMinusMax'] for o in M if o['estChannelMinusMax'] is not None]), estHydroswotMinusMax_median=med([o['estHydroswotMinusMax'] for o in M if o['estHydroswotMinusMax'] is not None]), Kown_median=med([o['Kown'] for o in out if o['Kown']]))
json.dump({'summary': summ, 'sites': out}, open(os.path.join(HERE, 'estcheck.json'), 'w'), indent=1); print(json.dumps(summ, indent=1))

# step 4: corrected deficits at the 8 estimated gauges = estimated deficit + median offset (deficit grows when the bed drops)
off = summ['estMinusMax_median']; lo, hi = summ['estMinusMax_iqr']
for o in E: o['deficitCorrected'] = round(o['deficitEst'] + off, 3); o['deficitCorrectedIQR'] = [round(o['deficitEst'] + lo, 3), round(o['deficitEst'] + hi, 3)]
summ['correctedEst_mean'] = float(np.mean([o['deficitCorrected'] for o in E])); summ['correctedEst_median'] = med([o['deficitCorrected'] for o in E])
summ['max_mean'] = float(np.mean([o['deficitMax'] for o in M])); summ['max_median'] = med([o['deficitMax'] for o in M])
json.dump({'summary': summ, 'sites': out}, open(os.path.join(HERE, 'estcheck.json'), 'w'), indent=1)
print(json.dumps(summ, indent=1)); [print(o['state'], o['site'], o['deficitEst'], '->', o['deficitCorrected'], o['deficitCorrectedIQR']) for o in E]
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
fig, ax = plt.subplots(1, 2, figsize=(13, 5.6), gridspec_kw={'width_ratios': [1.25, 1]})
Ms = sorted(M, key=lambda o: o['estMinusMax']); y = np.arange(len(Ms)); lab = [f"{o['state']} {o['site']}" for o in Ms]
ax[0].axvline(0, color='#888', lw=1); ax[0].axvline(off, color='#c0392b', ls='--', lw=1.2, label=f'median low-flow estimate - measured = +{off:.2f} m')
ax[0].scatter([o['estMinusMax'] for o in Ms], y, color='#c0392b', s=46, zorder=3, label='estimate on low-flow rows (as used for the 8)')
ax[0].scatter([o['estAllFlowsMinusMax'] for o in Ms], y, marker='s', facecolor='none', edgecolor='#2471a3', s=40, zorder=3, label='estimate on all flows')
ax[0].scatter([o['sameRowEstMinusMax'] for o in Ms], y, marker='^', color='#27ae60', s=40, zorder=3, label='same rows (K x mean vs max, rows with both)')
ax[0].set_yticks(y); ax[0].set_yticklabels(lab, fontsize=8); ax[0].set_xlabel('estimated bed - measured bed (m); + = estimate reads the bed too high')
ax[0].set_title('15 gauges with measured max depth', fontsize=10); ax[0].legend(fontsize=7.5, loc='lower right'); ax[0].grid(axis='x', alpha=.3)
Es = sorted(E, key=lambda o: o['deficitEst']); y2 = np.arange(len(Es))
ax[1].axvline(0, color='#888', lw=1)
ax[1].hlines(y2, [o['deficitCorrectedIQR'][0] for o in Es], [o['deficitCorrectedIQR'][1] for o in Es], color='#e59866', lw=5, alpha=.6, label='corrected, IQR of offset')
ax[1].scatter([o['deficitEst'] for o in Es], y2, color='#7f8c8d', s=40, zorder=3, label='estimated deficit (rows.csv)')
ax[1].scatter([o['deficitCorrected'] for o in Es], y2, color='#c0392b', s=46, zorder=3, label=f'corrected (+{off:.2f} m)')
ax[1].axvline(summ['max_median'], color='#2471a3', ls=':', lw=1.2, label=f"median measured deficit, 15 gauges = {summ['max_median']:.2f} m")
ax[1].set_yticks(y2); ax[1].set_yticklabels([f"{o['state']} {o['site']}" for o in Es], fontsize=8); ax[1].set_xlabel('surveyed deficit = lidar low - bed (m)')
ax[1].set_title('8 gauges with estimated bed only', fontsize=10); ax[1].legend(fontsize=7.5, loc='lower right'); ax[1].grid(axis='x', alpha=.3)
fig.suptitle('P10 step 1: the estimated bed reads high because it uses different (low-flow, wading) rows, not because of the 1.45 ratio', fontsize=10.5)
fig.tight_layout(); fig.savefig(os.path.join(HERE, 'estcheck.png'), dpi=130)
