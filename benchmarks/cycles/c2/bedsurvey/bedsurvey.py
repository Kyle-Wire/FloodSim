# Cycle 2 P8 step 0: the surveyed bed at each DEV gauge from USGS field measurements, against the lidar low point and
# the BED-3 (G13) carve. CPU only, open data:
#   - HYDRoSWOT (ScienceBase 57435ae5e4b07e28b660af55, CC0), cached by BED-3 in benchmarks/rating/.cache/bed3
#   - USGS Water Data API channel measurements (cached by BED-3) joined to rt1's field measurements (stage) by visit
# Bed = gage datum (rt1.datum: alt_va × 0.3048, NAVD88 at all ten, gauge-reach/sites.rdb) + stage − depth.
#   thalweg: stage − max depth (HYDRoSWOT, where measured);
#   estimated thalweg: stage − k × mean depth, k = national HYDRoSWOT median max/mean depth (flagged 'est').
# Low flow = measurements at or below the site's 25th percentile discharge (all with max depth if fewer than 3).
#   py -3 bedsurvey.py   → bedsurvey.json, FINDINGS table lines on stdout (bedsurvey.png by chart in the same script)
import json, os, statistics as st, datetime
import pandas as pd
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
PROJ = os.environ.get('FLOODSIM_PROJECTS', os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects'))
LOG = r'C:\Users\kylew\sparc-live\logs\Flood--c2-bedsurvey.log'
FT = 0.3048
SITES = [('09143000', 'CO'), ('06402430', 'SD'), ('0242354750', 'AL'), ('05063398', 'MN'), ('03202750', 'WV'), ('01452000', 'PA'), ('04276842', 'NY'), ('010965852', 'NH'), ('03431060', 'TN'), ('10265150', 'CA')]
def log(s):
    with open(LOG, 'a', encoding='utf-8') as f: f.write(f"{datetime.datetime.now(datetime.timezone.utc):%Y-%m-%dT%H:%M:%SZ}  {s}\n")
reach = {s['site']: s for s in json.load(open(os.path.join(HERE, '..', 'gauge-reach', 'reach.json'), encoding='utf-8'))['sites']}
carve = {}
for f in ('reach-G13.json', 'reach-G1.json'):
    p = os.path.join(HERE, '..', 'gauge-reach', f)
    if os.path.exists(p):
        for s in json.load(open(p, encoding='utf-8'))['sites']:
            carve.setdefault(s['site'], {'depth': round(s['bed']['minLidarSection'] - s['bed']['minGroundModelSection'], 2), 'from': f.split('-')[1].split('.')[0]})
hs = pd.read_csv(os.path.join(ROOT, 'benchmarks', 'rating', '.cache', 'bed3', 'hydroswot', 'SWOT_ADCP_Dataset.txt'), sep='\t', dtype={'site_no': str}, low_memory=False, encoding='latin1',
                 usecols=['site_no', 'q_meas_dt', 'q_va', 'stage_va', 'stream_wdth_va', 'xsec_area_va', 'mean_depth_va', 'max_depth_va'])
both = hs[(hs.max_depth_va > 0) & (hs.mean_depth_va > 0)]
K = float((both.max_depth_va / both.mean_depth_va).median())
# cached channel measurements (Water Data API) by site
api = os.path.join(ROOT, 'benchmarks', 'rating', '.cache', 'bed3', 'api'); chan = {}
for f in os.listdir(api):
    s = open(os.path.join(api, f), encoding='utf-8').read()
    if 'channel_width' not in s: continue
    try: j = json.loads(s)
    except Exception: continue
    for x in j.get('features', []):
        p = x.get('properties', {}); sid = (p.get('monitoring_location_id') or '').replace('USGS-', '')
        if p.get('channel_width') is not None: chan.setdefault(sid, {})[p.get('id') or x.get('id')] = p
out = []
for i, (sid, stt) in enumerate(SITES, 1):
    rt1 = json.load(open(os.path.join(PROJ, f'C2 {sid} G3', 'rt1.json'), encoding='utf-8')); datum = rt1['datum']
    rows = []
    h = hs[hs.site_no == sid]
    for _, r in h.iterrows():
        if not (r.stage_va > -50): continue
        md = r.mean_depth_va if r.mean_depth_va > 0 else (r.xsec_area_va / r.stream_wdth_va if r.stream_wdth_va > 0 and r.xsec_area_va > 0 else None)
        rows.append({'src': 'HYDRoSWOT', 'date': str(r.q_meas_dt)[:10], 'q': r.q_va * FT ** 3, 'stage': datum + r.stage_va * FT, 'W': r.stream_wdth_va * FT if r.stream_wdth_va > 0 else None,
                     'A': r.xsec_area_va * FT * FT if r.xsec_area_va > 0 else None, 'meanD': md * FT if md else None, 'maxD': r.max_depth_va * FT if r.max_depth_va > 0 else None})
    vis = {m.get('visit'): m for m in rt1.get('measurements', [])}
    for p in chan.get(sid, {}).values():
        m = vis.get(p.get('field_visit_id'))
        if not m or not (float(p.get('channel_area') or 0) > 0 and float(p.get('channel_width') or 0) > 0): continue
        W, A = float(p['channel_width']) * FT, float(p['channel_area']) * FT * FT
        rows.append({'src': 'channel-meas', 'date': (m.get('time') or '')[:10], 'q': m['q'], 'stage': datum + m['gh'], 'W': W, 'A': A, 'meanD': A / W, 'maxD': None})
    for r in rows:
        r['bedMax'] = r['stage'] - r['maxD'] if r['maxD'] else None
        r['bedEst'] = r['stage'] - K * r['meanD'] if r['meanD'] else None
    qs = sorted(r['q'] for r in rows if r['q'] and r['q'] > 0)
    q25 = qs[max(0, int(0.25 * (len(qs) - 1)))] if qs else None
    low = [r for r in rows if q25 is not None and r['q'] <= q25]
    mx = [r for r in low if r['bedMax'] is not None]
    if len(mx) < 3: mx = [r for r in rows if r['bedMax'] is not None]
    est = [r for r in low if r['bedEst'] is not None]
    if mx: bed, how, n, spread = st.median(r['bedMax'] for r in mx), 'max depth (HYDRoSWOT)', len(mx), [min(r['bedMax'] for r in mx), max(r['bedMax'] for r in mx)]
    elif est: bed, how, n, spread = st.median(r['bedEst'] for r in est), f'est: stage − {K:.2f} × mean depth', len(est), [min(r['bedEst'] for r in est), max(r['bedEst'] for r in est)]
    else: bed, how, n, spread = None, 'no usable measurement', 0, None
    lw = [r['W'] for r in low if r['W']]; la = [r['A'] for r in low if r['A']]
    R = reach.get(sid, {}); lid = R.get('bed', {}).get('minLidarSection'); cv = carve.get(sid, {})
    td = round(lid - bed, 2) if (lid is not None and bed is not None) else None
    o = {'site': sid, 'state': stt, 'errorG3': R.get('errorG3'), 'datumM': round(datum, 3), 'nRows': len(rows), 'nHydroswot': int(len(h)), 'nMaxDepth': sum(1 for r in rows if r['maxD']),
         'q25': round(q25, 3) if q25 else None, 'bedSurveyed': round(bed, 2) if bed is not None else None, 'bedHow': how, 'bedN': n, 'bedSpread': [round(v, 2) for v in spread] if spread else None,
         'lowFlowW': round(st.median(lw), 1) if lw else None, 'lowFlowA': round(st.median(la), 2) if la else None, 'lidarLow': lid,
         'trueDeficit': td, 'carveDepth': cv.get('depth'), 'carveFrom': cv.get('from'), 'deficitMinusCarve': round(td - cv['depth'], 2) if (td is not None and cv.get('depth') is not None) else None,
         'oldDeficit': R.get('bed', {}).get('deficitLidar')}
    out.append(o); log(f"[{i}/10] {stt} {sid}: bed {o['bedSurveyed']} ({how}, n {n}), lidar low {lid}, true deficit {td}, G13 carve {o['carveDepth']}")
def rank(v):
    s = sorted(range(len(v)), key=lambda i: v[i]); r = [0.0] * len(v); i = 0
    while i < len(s):
        j = i
        while j + 1 < len(s) and v[s[j + 1]] == v[s[i]]: j += 1
        for k in range(i, j + 1): r[s[k]] = (i + j) / 2 + 1
        i = j + 1
    return r
def spear(a, b):
    p = [(x, y) for x, y in zip(a, b) if x is not None and y is not None]
    if len(p) < 4: return None, len(p)
    ra, rb = rank([x for x, _ in p]), rank([y for _, y in p]); n = len(p); ma, mb = sum(ra) / n, sum(rb) / n
    c = sum((x - ma) * (y - mb) for x, y in zip(ra, rb)); return round(c / ((sum((x - ma) ** 2 for x in ra) * sum((y - mb) ** 2 for y in rb)) ** 0.5), 2), n
rho, n = spear([o['trueDeficit'] for o in out], [o['errorG3'] for o in out])
rhoMax, nMax = spear([o['trueDeficit'] if o['bedHow'].startswith('max') else None for o in out], [o['errorG3'] for o in out])
four = [o['deficitMinusCarve'] for o in out if o['state'] in ('NY', 'NH', 'WV', 'MN') and o['deficitMinusCarve'] is not None]
fourTD = [o['trueDeficit'] for o in out if o['state'] in ('NY', 'NH', 'WV', 'MN') and o['trueDeficit'] is not None]
med4 = round(st.median(four), 2) if four else None
go = rho is not None and rho >= 0.6 and med4 is not None and med4 >= 0.3
res = {'made': datetime.datetime.now(datetime.timezone.utc).isoformat(), 'K_maxOverMean': round(K, 3), 'rule': 'GO only if Spearman(true deficit, G3 error) >= 0.6 AND median(true deficit - G13 carve) at NY, NH, WV, MN >= 0.3 m',
       'spearman': {'all': {'rho': rho, 'n': n}, 'maxDepthOnly': {'rho': rhoMax, 'n': nMax}}, 'median4': {'trueDeficit': round(st.median(fourTD), 2) if fourTD else None, 'deficitMinusCarve': med4},
       'verdict': 'GO' if go else 'NO-GO', 'sites': out}
json.dump(res, open(os.path.join(HERE, 'bedsurvey.json'), 'w', encoding='utf-8'), indent=1)
# chart
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
fig, ax = plt.subplots(1, 2, figsize=(14, 6))
for o in out:
    x, y = o['trueDeficit'], o['errorG3']; hi = (y or 0) > 0.3
    if x is None: ax[0].annotate(f"{o['state']}: no bed data", (0.02, 0.02 + 0.05 * out.index(o)), xycoords='axes fraction', fontsize=8, color='#888'); continue
    mk = 'o' if o['bedHow'].startswith('max') else 's'; c = '#c2410c' if hi else '#2563eb'
    ax[0].scatter(x, y, marker=mk, s=80, color=c, facecolors=c if mk == 'o' else 'none', zorder=3)
    ax[0].annotate(f"{o['state']} (n {o['bedN']}{'' if mk == 'o' else ', est'})", (x, y), textcoords='offset points', xytext=(6, 4), fontsize=9, color=c)
ax[0].axhline(0, color='#888', lw=.8); ax[0].axvline(0, color='#888', lw=.8)
ax[0].set_xlabel('true bed deficit (m) = lidar low point at gauge − surveyed bed\n(filled: HYDRoSWOT max depth; open square: estimated from mean depth × %.2f)' % K)
ax[0].set_ylabel('G3 error at high flow (m)'); ax[0].set_title(f'Surveyed bed vs model error: Spearman ρ = {rho} (n = {n}); max-depth sites only ρ = {rhoMax} (n = {nMax})', fontsize=10, loc='left')
lab = [o['state'] for o in out]; xs = range(len(out))
ax[1].bar([i - .2 for i in xs], [o['trueDeficit'] or 0 for o in out], .4, color='#78716c', label='true deficit (lidar − surveyed bed)')
ax[1].bar([i + .2 for i in xs], [o['carveDepth'] or 0 for o in out], .4, color='#2563eb', label='BED-3 carve at gauge (G13; CO/SD from G1)')
for i, o in enumerate(out):
    if o['trueDeficit'] is None: ax[1].text(i - .2, .05, 'no data', rotation=90, fontsize=8, ha='center', color='#888')
ax[1].set_xticks(list(xs)); ax[1].set_xticklabels(lab); ax[1].axhline(0, color='#888', lw=.8); ax[1].legend(fontsize=8)
ax[1].set_title(f"Median (true deficit − carve) at NY, NH, WV, MN = {med4} m (GO needs ≥ 0.3)   →   {res['verdict']}", fontsize=10, loc='left'); ax[1].set_ylabel('m')
fig.suptitle('Flood cycle 2 P8 step 0: the surveyed bed at the 10 DEV gauges (USGS HYDRoSWOT + field measurements)', x=.01, ha='left'); fig.tight_layout()
fig.savefig(os.path.join(HERE, 'bedsurvey.png'), dpi=110)
for o in out: print(o['state'], o['site'], 'err', o['errorG3'], 'bed', o['bedSurveyed'], o['bedHow'], 'n', o['bedN'], 'spread', o['bedSpread'], 'lidar', o['lidarLow'], 'TD', o['trueDeficit'], 'old', o['oldDeficit'], 'carve', o['carveDepth'], 'W', o['lowFlowW'], 'A', o['lowFlowA'], 'q25', o['q25'])
print('K', round(K, 3), 'rho', rho, n, 'rhoMax', rhoMax, nMax, 'median4 TD', res['median4'], res['verdict'])
log(f"bed survey done: rho {rho} (n {n}), median(true deficit - carve) at NY/NH/WV/MN {med4} m -> {res['verdict']}")
