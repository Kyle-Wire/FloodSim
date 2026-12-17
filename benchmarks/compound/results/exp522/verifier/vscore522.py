"""EXP-2026-522 independent verifier (CPU only, saved files only).
Runs: TB522 / CB522 (startStage on, f5001d2) vs the EXP-520 twins TB520 / CB520 (startStage off, e0054b5).
A5 method copied from EXP-520's vscore_step1.py: per watch record, median WSE over the wet cells (depth > 0) among the
19 single 2 m cells within 5 m of the sensor (points named c*), minus point lidar 1.212 m NAVD88, floored at 0, inches.
UTC = summary.storm.startUTC + watch t. Onset = first record with A5 >= 2 in.
Logged values (onset 18:59Z, peak 10.67 in) are read from EXP-520's verifier res.json only (no FloodNet data read here).
"""
import json, csv, math, re, hashlib, difflib, datetime as dt
import numpy as np

B520 = 'C:/Users/kylew/sparc-scratch/compound-probe/exp520/'
B522 = 'C:/Users/kylew/sparc-scratch/compound-probe/exp522/'
RUNS = {
    'TB520': B520 + 'projects/TIDE-edgemere-2025-10-30-TB520/runs/2026-12-16_034126_Compound-replay-Existing-condi/',
    'CB520': B520 + 'projects/TIDE-edgemere-2025-10-30-CB520/runs/2026-12-16_030557_Compound-replay-Existing-condi/',
    'TB522': B522 + 'projects/TIDE-edgemere-2025-10-30-TB522/runs/2026-12-16_060451_Compound-replay-Existing-condi/',
    'CB522': B522 + 'projects/TIDE-edgemere-2025-10-30-CB522/runs/2026-12-16_065524_Compound-replay-Existing-condi/',
}
OUT = B522 + 'verifier/'
LIDAR, IN = 1.212, 0.0254
SENSOR = (-73.7678, 40.5966)  # as EXP-520 vscore.py
U = lambda x: dt.datetime.fromisoformat(x.replace('Z', '+00:00'))
J = lambda p: json.load(open(p, encoding='utf-8'))

# logged values: EXP-520 verifier only
r520 = J(B520 + 'verifier/res.json')
LOG_ONSET = U(r520['step2_4']['logged']['onset_utc'])
LOG_PEAK = r520['step2_4']['logged']['peak_in']

S = {k: J(p + 'summary.json') for k, p in RUNS.items()}
NET = {k: J(p + 'network.json') for k, p in RUNS.items()}
HGL = {k: J(p + 'hgl.json') for k, p in RUNS.items()}
INL = {k: J(p + 'inlets.json') for k, p in RUNS.items()}
RPT = {k: open(p + 'swmm_report.rpt', encoding='utf-8', errors='replace').read() for k, p in RUNS.items()}
INP = {k: open(p + 'network.inp', encoding='utf-8').read() for k, p in RUNS.items()}
res = {'logged_from': 'EXP-520 verifier res.json step2_4.logged', 'logged': {'onset_utc': LOG_ONSET.isoformat(), 'peak_in': LOG_PEAK}}


def dist(ll):
    la = math.radians(SENSOR[1])
    return math.hypot((ll[0] - SENSOR[0]) * 111320 * math.cos(la), (ll[1] - SENSOR[1]) * 110574)


# ---------------- step 1: identity
def find_str(o, pat, pre=''):
    out = []
    if isinstance(o, dict):
        for k, v in o.items():
            if re.search(pat, k, re.I): out.append((pre + '.' + k, v))
            out += find_str(v, pat, pre + '.' + k)
    elif isinstance(o, list):
        for i, v in enumerate(o[:60]): out += find_str(v, pat, f'{pre}[{i}]')
    elif isinstance(o, str) and re.search(pat, o, re.I): out.append((pre, o))
    return out


ident = {}
for k, s in S.items():
    ident[k] = {'commit': s['commit'], 'settings.inputs.startStage': s['settings']['inputs'].get('startStage', '(absent)'),
                'all_mentions_of_startStage': [str(x)[:120] for x in find_str(s, r'start ?stage')],
                'stageNet': s['settings']['inputs'].get('stageNet'), 'histDry': s['settings']['inputs'].get('histDry'),
                'forcing_hash': s['forcing']['hash'], 'forcing_parts': s['forcing']['parts'],
                'inp_sha256': hashlib.sha256(INP[k].encode('utf-8')).hexdigest(),
                'utility': [s['utilityData']['utilityInlets']['hash'], s['utilityData']['utilityOutfalls']['hash']],
                'startWater': s['startWater'], 'wallClockS': s['results']['wallClockS'], 'savedUTC': s['savedUTC'],
                'storm_startUTC': s['storm']['startUTC'], 'simulatedS': s['results']['simulatedS']}
diff_inputs = {}
for k in S:
    a, b = S['TB520']['settings']['inputs'], S[k]['settings']['inputs']
    diff_inputs[k] = {kk: [a.get(kk, '(absent)'), b.get(kk, '(absent)')] for kk in set(a) | set(b) if a.get(kk, '(absent)') != b.get(kk, '(absent)')}
inp_diff = {}
for a, b in (('TB520', 'TB522'), ('CB520', 'CB522'), ('TB522', 'CB522')):
    d = [l for l in difflib.unified_diff(INP[a].splitlines(), INP[b].splitlines(), lineterm='', n=0) if not l.startswith(('---', '+++', '@@'))]
    inp_diff[f'{a}_vs_{b}'] = {'n_changed_lines': len(d), 'lines': d[:20]}
res['step1'] = {'identity': ident, 'settings_inputs_diff_vs_TB520': diff_inputs, 'inp_diff': inp_diff}

# ---------------- step 2: pass line
def rpt_continuity(t):
    blk = t.split('Flow Routing Continuity')[1].split('Highest Continuity Errors')[0]
    g = lambda lab: float(re.search(lab + r'[ .]+\s+(-?[\d.]+)\s+(-?[\d.]+)', blk).group(2))
    d = {k: g(lab) for k, lab in (('dwf', 'Dry Weather Inflow'), ('wwf', 'Wet Weather Inflow'), ('gw', 'Groundwater Inflow'),
                                   ('rdii', 'RDII Inflow'), ('extIn', 'External Inflow'), ('extOut', 'External Outflow'),
                                   ('flood', 'Flooding Loss'), ('evap', 'Evaporation Loss'), ('exfil', 'Exfiltration Loss'),
                                   ('init', 'Initial Stored Volume'), ('final', 'Final Stored Volume'))}
    d['errPct'] = float(re.search(r'Continuity Error \(%\) \.+\s+(-?[\d.]+)', blk).group(1))
    tin = d['dwf'] + d['wwf'] + d['gw'] + d['rdii'] + d['extIn'] + d['init']
    tout = d['extOut'] + d['flood'] + d['evap'] + d['exfil'] + d['final']
    d['residual_ML'] = tin - tout; d['residual_m3'] = 1000 * (tin - tout); d['errPct_recomputed'] = 100 * (tin - tout) / tin
    d['top_node_errors'] = re.findall(r'Node (\S+) \(([-\d.]+)%\)', t.split('Highest Continuity Errors')[1].split('Time-Step')[0])
    return d


p2 = {}
for k, s in S.items():
    nw, b, ex, cp = s['results']['network'], s['books'], s['results']['exchange'], s['coupling']
    rc = rpt_continuity(RPT[k])
    # combinedRel exactly as app/map.js line 2474 (same in FloodSim-cb520 and FloodSim-chk522), from saved books
    initial = b['initial'] + nw['initialStored'] * 1000
    rain = b['rain'] + ex['roofToSewer']
    inflowV = b['inflow'] + nw['dryWeatherInflow'] * 1000  # river/gw inflow 0 here
    stageIn = ex['stageBackflow']
    outfalls = nw['externalOutflow'] * 1000 - ex['latOut'] - ex['outfallReturned']
    num = initial + rain + inflowV + stageIn + b['underdrain'] - b['outletsOffsite'] - b['infil'] - b['outflow'] - outfalls - b['stored'] - nw['finalStored'] * 1000
    den = max(1e-30, initial + rain + inflowV + stageIn + max(0, -b['outflow']))
    p2[k] = {'swmm_errorPct_summary': nw['errorPct'], 'swmm_errorPct_rpt': rc['errPct'], 'rpt_continuity': rc,
             'combinedRel_fraction': nw['combinedRel'], 'combined_pct': 100 * nw['combinedRel'],
             'combined_recomputed_pct': 100 * num / den, 'combined_residual_m3': num, 'combined_denominator_m3': den,
             'surface_rel': s['results']['surfaceMass']['rel'],
             'books_pipesStart_m3': b['pipesStart'], 'books_pipesEnd_m3': b['pipesEnd'],
             'stageBackflow_m3': stageIn, 'stageNetted_m3': ex['stageNetted'], 'toNetwork_m3': ex['toNetwork'],
             'swmm_pass_2pct': abs(nw['errorPct']) <= 2.0, 'combined_pass_0p1pct': abs(100 * nw['combinedRel']) <= 0.1}
    p2[k]['run_pass'] = p2[k]['swmm_pass_2pct'] and p2[k]['combined_pass_0p1pct']
p2['overall_522_pass'] = p2['TB522']['run_pass'] and p2['CB522']['run_pass']
for a, b_ in (('TB520', 'TB522'), ('CB520', 'CB522')):
    ra, rb = p2[a]['rpt_continuity'], p2[b_]['rpt_continuity']
    p2[f'delta_{b_}_minus_{a}_m3'] = {x: 1000 * (rb[x] - ra[x]) for x in ('extIn', 'extOut', 'init', 'final', 'residual_ML')}
res['step2'] = p2

# ---------------- step 3a: A5 per run
A5 = {}
step3 = {'A5': {}}
for k, p in RUNS.items():
    s, w = S[k], J(p + 'watch_points.json')
    t0 = U(s['storm']['startUTC'])
    names = [x['name'] for x in w['points']]
    cells = [j for j, n in enumerate(names) if n.startswith('c')]
    assert len(cells) == 19, (k, len(cells))
    D = np.array(w['depth'], dtype=float)[:, cells]
    W = np.array([[np.nan if v is None else v for v in r] for r in w['wse']], dtype=float)[:, cells]
    t = np.array(w['t'], dtype=float)
    a5 = np.zeros(len(t)); nwet = np.zeros(len(t), int)
    for i in range(len(t)):
        m = (D[i] > 0) & np.isfinite(W[i]); nwet[i] = m.sum()
        if m.any(): a5[i] = max(0.0, (np.median(W[i][m]) - LIDAR) / IN)
    tu = [t0 + dt.timedelta(seconds=float(x)) for x in t]
    on = np.where(a5 >= 2.0)[0]; ip = int(np.argmax(a5))
    A5[k] = (t, a5, tu, t0)
    step3['A5'][k] = {'n_records': len(t), 'onset_utc': tu[on[0]].isoformat() if len(on) else None,
                      'onset_minus_logged_min': (tu[on[0]] - LOG_ONSET).total_seconds() / 60 if len(on) else None,
                      'peak_in': float(a5[ip]), 'peak_utc': tu[ip].isoformat(), 'peak_wse_m': float(np.median(W[ip][(D[ip] > 0) & np.isfinite(W[ip])])),
                      'peak_minus_logged_in': float(a5[ip]) - LOG_PEAK, 'wet_cells_at_peak': int(nwet[ip])}
# cross-check our 520 A5 against EXP-520 verifier
for k in ('TB520', 'CB520'):
    v = r520['step1'][k[:2]]
    step3['A5'][k]['matches_EXP520_verifier'] = (abs(v['peak_in'] - step3['A5'][k]['peak_in']) < 1e-9 and U(v['onset_utc']) == U(step3['A5'][k]['onset_utc']))


def a5_at(k, when):
    t, a, _, t0 = A5[k]
    i = np.searchsorted(t, (when - t0).total_seconds(), side='right') - 1
    return float(a[max(i, 0)])


for tag in ('520', '522'):
    cb, tb = step3['A5']['CB' + tag], step3['A5']['TB' + tag]
    step3['A5'][f'I_{tag}'] = {'I_peak_to_peak_in': cb['peak_in'] - tb['peak_in'],
                               'I_at_CB_peak_time_in': cb['peak_in'] - a5_at('TB' + tag, U(cb['peak_utc'])),
                               'I_at_logged_onset_in': a5_at('CB' + tag, LOG_ONSET) - a5_at('TB' + tag, LOG_ONSET)}
for x in ('TB', 'CB'):
    step3['A5'][f'{x}_peak_shift_522_minus_520_in'] = step3['A5'][x + '522']['peak_in'] - step3['A5'][x + '520']['peak_in']
    o2, o0 = step3['A5'][x + '522']['onset_utc'], step3['A5'][x + '520']['onset_utc']
    step3['A5'][f'{x}_onset_shift_522_minus_520_min'] = (U(o2) - U(o0)).total_seconds() / 60
# full-series max abs difference 522 vs 520 (on common record times)
for x in ('TB', 'CB'):
    ta, aa = A5[x + '520'][0], A5[x + '520'][1]; tb_, ab = A5[x + '522'][0], A5[x + '522'][1]
    com, ia, ib = np.intersect1d(ta, tb_, return_indices=True)
    dd = ab[ib] - aa[ia]
    step3['A5'][f'{x}_series_diff_522_minus_520'] = {'n_common_records': int(len(com)), 'max_abs_in': float(np.max(np.abs(dd))),
                                                      'at_utc': (A5[x + '522'][3] + dt.timedelta(seconds=float(com[np.argmax(np.abs(dd))]))).isoformat()}

# ---------------- step 3b: J216 + J303 grate share within 100 m (exchange = volume + backVol + retVol)
gs = {}
for k in RUNS:
    nodes = NET[k]['nodes']
    o = {}
    for R in (50, 100, 200):
        tot = sel = 0.0
        for x in INL[k]:
            if dist(x['ll']) > R: continue
            e = x['volume'] + x['backVol'] + x['retVol']; tot += e
            if nodes[x['node']]['name'] in ('J216', 'J303'): sel += e
        o[f'{R}m'] = {'exchange_all_m3': tot, 'J216_J303_m3': sel, 'share_pct': 100 * sel / tot if tot else None}
    gs[k] = o
step3['grate_share'] = gs

# ---------------- step 3c: O157X gate flow + J157 head
fl = {}
for k in RUNS:
    nodes, h = NET[k]['nodes'], HGL[k]
    idx = {n['name']: i for i, n in enumerate(nodes)}
    col = 1 + h['outfalls'].index(idx['O157X'])
    ser = np.array([[row[0], row[col]] for row in h['series']])
    j = h['nodes'][idx['J157']]
    fl[k] = {'O157X_volume_m3_series': float(np.sum(ser[:, 1]) * 10.0), 'O157X_outVol_hgl': h['outVol'][idx['O157X']],
             'O157X_open_fraction': float((ser[:, 1] > 0).mean()), 'O157X_open_h': float((ser[:, 1] > 0).sum() * 10 / 3600),
             'O157X_peak_m3s': float(ser[:, 1].max()),
             'O157X_peak_utc': (U(S[k]['storm']['startUTC']) + dt.timedelta(seconds=float(ser[np.argmax(ser[:, 1]), 0]))).isoformat(),
             'J157_maxHead_m': j['maxHead'], 'J157_tMax_utc': (U(S[k]['storm']['startUTC']) + dt.timedelta(seconds=j['tMax'])).isoformat(),
             'J157_surchargedS': j['surchargedS'], 'J157_invert_m': nodes[idx['J157']]['invert'], 'J157_ground_m': nodes[idx['J157']]['ground']}
    np.savetxt(OUT + f'O157X_{k}.csv', ser, delimiter=',', header='t_s_from_storm_start,O157X_inflow_m3s', comments='')
step3['O157X'] = fl


# ---------------- step 3d: start-up heads at trunk / outfall-adjacent nodes
def rpt_table(t, title, ncols):
    blk = t.split(title)[1]
    blk = blk.split('\n  ***')[1]  # [0] is the rest of the title underline
    rows = {}
    for line in blk.splitlines():
        a = line.split()
        if len(a) >= 2 and a[1] in ('JUNCTION', 'OUTFALL', 'STORAGE'):
            rows[a[0]] = a[2:2 + ncols]
    return rows


def inp_sec(t, h):
    blk = t.split('[' + h + ']')[1].split('\n[')[0]
    return [l.split() for l in blk.splitlines() if l.strip() and not l.strip().startswith(';')]


cond = inp_sec(INP['TB522'], 'CONDUITS'); xs = {a[0]: a for a in inp_sec(INP['TB522'], 'XSECTIONS')}
outf = {a[0]: float(a[1]) for a in inp_sec(INP['TB522'], 'OUTFALLS')}
outtype = {a[0]: (a[2], a[-1]) for a in inp_sec(INP['TB522'], 'OUTFALLS')}
jun = {a[0]: {'invert': float(a[1]), 'maxDepth': float(a[2]), 'initDepth': float(a[3])} for a in inp_sec(INP['TB522'], 'JUNCTIONS')}
edges = []
for a in cond:
    for node, off, other in ((a[2], float(a[6]), a[1]), (a[1], float(a[5]), a[2])):
        if node in outf:
            x = xs[a[0]]
            edges.append({'link': a[0], 'outfall': node, 'up': other, 'off': off, 'L': float(a[3]), 'shape': x[1], 'H': float(x[2]), 'W': float(x[3])})


def xarea(shape, H, W, y):
    if not (y > 0) or not (H > 0): return 0.0
    d = min(y, H)
    if shape in ('RECT_CLOSED', 'RECT_OPEN'): return d * W
    if shape != 'CIRCULAR': return 0.0
    th = 2 * math.acos(1 - 2 * d / H); return H * H / 8 * (th - math.sin(th))


def stage_at(s, tsec):
    wl = s['storm']['waterLevel']; t0 = U(s['storm']['startUTC'])
    ts = np.array([(U(x) - t0).total_seconds() for x in wl['tUTC']]); return float(np.interp(tsec, ts, wl['m']))


st0 = stage_at(S['TB522'], 0.0); stE = stage_at(S['TB522'], S['TB522']['results']['simulatedS'])
tp = np.array(S['TB522']['tide']['pts']); st0_pts = float(np.interp(0, tp[:, 0], tp[:, 1])); stE_pts = float(np.interp(S['TB522']['results']['simulatedS'], tp[:, 0], tp[:, 1]))
per_out = {}
for e in edges:
    o = e['outfall']; zo = outf[o]; z0 = max(st0, zo); zE = max(stE, zo)
    v0 = 0.5 * e['L'] * xarea(e['shape'], e['H'], e['W'], (z0 - zo) - e['off'])
    vE = 0.5 * e['L'] * xarea(e['shape'], e['H'], e['W'], (zE - zo) - e['off'])
    q = per_out.setdefault(o, {'type_gated': outtype[o], 'invert': zo, 'links': [], 'up_nodes': [], 'edgeHalf_start_m3_est': 0.0, 'edgeHalf_end_m3_est': 0.0})
    q['links'].append(e['link']); q['up_nodes'].append(e['up']); q['edgeHalf_start_m3_est'] += v0; q['edgeHalf_end_m3_est'] += vE
    # SWMM's own start law (conduit volume = L * A(mean of end depths)), with the upstream junction at its .inp InitDepth:
    # booked start volume of this conduit with the outfall at its normal depth (~0, startStage off) and at the stage (on)
    up = jun.get(e['up']); inoff = next(float(a[5]) if a[2] == o else float(a[6]) for a in cond if a[0] == e['link'])
    y1 = max(0.0, (up['initDepth'] if up else 0.0) - inoff)
    q.setdefault('swmm_start_off_m3_est', 0.0); q.setdefault('swmm_start_on_m3_est', 0.0)
    q['swmm_start_off_m3_est'] += e['L'] * xarea(e['shape'], e['H'], e['W'], (y1 + max(0.0, 0.0 - e['off'])) / 2)
    q['swmm_start_on_m3_est'] += e['L'] * xarea(e['shape'], e['H'], e['W'], (y1 + max(0.0, (z0 - zo) - e['off'])) / 2)
for k in RUNS:
    h = HGL[k]; nodes = NET[k]['nodes']; idx = {n['name']: i for i, n in enumerate(nodes)}
    for o, q in per_out.items():
        q.setdefault('outVol_hgl_m3', {})[k] = h['outVol'][idx[o]] if o in idx else None
        rows = rpt_table(RPT[k], 'Outfall Loading Summary', 4)
ol = {k: {} for k in RUNS}
for k in RUNS:
    blk = RPT[k].split('Outfall Loading Summary')[1].split('System')[0]
    for line in blk.splitlines():
        a = line.split()
        if len(a) == 5 and a[0] in outf: ol[k][a[0]] = float(a[4]) * 1000
for o, q in per_out.items():
    q['rpt_outfall_volume_m3'] = {k: ol[k].get(o) for k in RUNS}
sum0 = sum(q['edgeHalf_start_m3_est'] for q in per_out.values()); sumE = sum(q['edgeHalf_end_m3_est'] for q in per_out.values())
sumSwmmDelta = sum(q['swmm_start_on_m3_est'] - q['swmm_start_off_m3_est'] for q in per_out.values())

ND = {k: rpt_table(RPT[k], 'Node Depth Summary', 6) for k in RUNS}
NS = {k: rpt_table(RPT[k], 'Node Surcharge Summary', 3) for k in RUNS}
trunk = ['J331', 'J341', 'J17', 'J157', 'J343', 'J101', 'J162']
adj = sorted({u for q in per_out.values() for u in q['up_nodes']})
watch_nodes = list(dict.fromkeys(trunk + adj))
nodes_tab = {}
for nm in watch_nodes:
    row = {}
    for k in RUNS:
        nodes = NET[k]['nodes']; idx = {n['name']: i for i, n in enumerate(nodes)}
        hn = HGL[k]['nodes'][idx[nm]] if nm in idx else None
        nd = ND[k].get(nm)
        row[k] = {'maxHead_hgl': hn['maxHead'] if hn else None, 'tMax_s': hn['tMax'] if hn else None,
                  'rpt_avgDepth': float(nd[0]) if nd else None, 'rpt_maxDepth': float(nd[1]) if nd else None,
                  'rpt_maxHGL': float(nd[2]) if nd else None, 'rpt_tmax': ' '.join(nd[3:5]) if nd else None,
                  'surch_h': float(NS[k][nm][0]) if nm in NS[k] else 0.0}
    row['inp'] = jun.get(nm)
    nodes_tab[nm] = row
# nodes whose maximum is at the very start (tMax <= 60 s): count and which, per run
atstart = {}
for k in RUNS:
    nodes = NET[k]['nodes']
    L = [(nodes[i]['name'], hn['maxHead']) for i, hn in enumerate(HGL[k]['nodes']) if hn['tMax'] is not None and hn['tMax'] <= 60 and not nodes[i]['outfall']
         and hn['maxHead'] > nodes[i]['invert'] + 1e-3]
    atstart[k] = {'n_wet_nodes_with_max_at_t_le_60s': len(L), 'nodes': L[:40]}
# early outfall discharge (first 10 min and first hour) as a proxy for start-up draining of pre-filled pipes
early = {}
for k in RUNS:
    h = HGL[k]; ser = np.array(h['series']); tt = ser[:, 0]
    nodes = NET[k]['nodes']; names = [nodes[i]['name'] for i in h['outfalls']]
    e = {}
    for lab, T in (('first_10min', 600), ('first_60min', 3600)):
        m = tt <= T
        v = ser[m, 1:].sum(axis=0) * 10.0
        e[lab + '_total_m3'] = float(v.sum())
        e[lab + '_by_outfall_m3'] = {n: float(x) for n, x in zip(names, v) if x > 1e-6}
    e['first_rows'] = [[float(r[0]), float(np.sum(r[1:]))] for r in ser[:6]]
    early[k] = e
step3['startup'] = {'stage_t0_waterLevel_m': st0, 'stage_t0_tidepts_m': st0_pts, 'stage_end_waterLevel_m': stE, 'stage_end_tidepts_m': stE_pts,
                    'edgeHalf_start_sum_m3_est': sum0, 'edgeHalf_end_sum_m3_est': sumE, 'swmm_start_law_delta_sum_m3_est': sumSwmmDelta,
                    'books_pipesStart_delta_522_minus_520_m3': S['TB522']['books']['pipesStart'] - S['TB520']['books']['pipesStart'],
                    'per_outfall': per_out, 'nodes': nodes_tab, 'max_at_start': atstart, 'early_outfall_flow': early,
                    'inp_junction_initdepth_nonzero': {n: v for n, v in jun.items() if v['initDepth'] > 0}}
res['step3'] = step3
json.dump(res, open(OUT + 'res.json', 'w', encoding='utf-8'), indent=1, default=str)

# ---------------- a5_series.csv (per UTC minute, max of records in the minute)
bins = {}
for k in RUNS:
    t, a, tu, _ = A5[k]
    for x, v in zip(tu, a):
        key = x.replace(second=0, microsecond=0); bins.setdefault(key, {}); bins[key][k] = max(bins[key].get(k, 0.0), v)
with open(OUT + 'a5_series.csv', 'w', newline='', encoding='utf-8') as f:
    wr = csv.writer(f); order = ['TB520', 'CB520', 'TB522', 'CB522']
    wr.writerow(['t_utc'] + [o + '_in' for o in order])
    for key in sorted(bins):
        wr.writerow([key.strftime('%Y-%m-%dT%H:%MZ')] + ['' if o not in bins[key] else f'{bins[key][o]:.3f}' for o in order])

# ---------------- chart
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt, matplotlib.dates as mdates
fig, (ax, ax2) = plt.subplots(2, 1, figsize=(11, 7.5), sharex=True, gridspec_kw={'height_ratios': [2.3, 1]})
C_CB, C_TB, INK = '#257de0', '#f47230', '#191919'
sty = {'CB520': (C_CB, '--', 'CB520 rain + tide, startStage off (modelled)'), 'TB520': (C_TB, '--', 'TB520 tide only, startStage off (modelled)'),
       'CB522': (C_CB, '-', 'CB522 rain + tide, startStage on (modelled)'), 'TB522': (C_TB, '-', 'TB522 tide only, startStage on (modelled)')}
for k in ('CB520', 'TB520', 'CB522', 'TB522'):
    c, ls, lab = sty[k]; t, a, tu, _ = A5[k]
    ax.plot(tu, a, color=c if ls == '-' else '#191919' if k == 'CB520' else '#8a4a1c', ls=ls, lw=3.2 if ls == '-' else 1.2, label=lab, zorder=2 if ls == '-' else 3)
ax.plot([LOG_ONSET], [2.0], 'o', ms=9, mfc='white', mec=INK, mew=2, label='logged onset 18:59Z (observed, FloodNet via EXP-520 score)')
ax.axhline(LOG_PEAK, color=INK, lw=1.1, ls=':', label='logged peak 10.67 in, time not logged (observed, FloodNet via EXP-520 score)')
txt = '\n'.join(f"{k}: SWMM continuity {p2[k]['swmm_errorPct_summary']:+.2f} %, combined {p2[k]['combined_pct']:+.3f} %, peak {step3['A5'][k]['peak_in']:.2f} in"
                for k in ('TB520', 'CB520', 'TB522', 'CB522'))
txt += '\nPass line: |SWMM| <= 2 % and |combined| <= 0.1 % in every 522 run'
txt += f"\nDashed (520) lies on solid (522): max |A5 diff| TB {step3['A5']['TB_series_diff_522_minus_520']['max_abs_in']:.2f} in, CB {step3['A5']['CB_series_diff_522_minus_520']['max_abs_in']:.2f} in"
ax.text(0.99, 0.97, txt, transform=ax.transAxes, ha='right', va='top', fontsize=7.5, color=INK, bbox=dict(fc='white', ec='#bbbbbb', alpha=0.9))
ax.set_ylabel('A5 depth at sensor (in)'); ax.grid(alpha=0.25); ax.legend(fontsize=7.5, loc='upper left', frameon=False)
tpp = S['TB522']['tide']['pts']; t0 = U(S['TB522']['storm']['startUTC'])
ax2.plot([t0 + dt.timedelta(seconds=p[0]) for p in tpp], [p[1] for p in tpp], color='#00b894', lw=2, label='Inwood tide (observed, USGS 01311850)')
ax2.axhline(LIDAR, color='#666666', lw=1, ls=':', label='sensor point lidar 1.212 m')
ax2.set_ylabel('m NAVD88'); ax2.set_xlabel('time (UTC), 30-31 Oct 2025'); ax2.grid(alpha=0.25); ax2.legend(fontsize=8, loc='upper left', frameon=False)
ax2.xaxis.set_major_formatter(mdates.DateFormatter('%H:%M', tz=dt.timezone.utc))
ax.set_xlim(dt.datetime(2025, 10, 30, 14, 0, tzinfo=dt.timezone.utc), dt.datetime(2025, 10, 31, 0, 0, tzinfo=dt.timezone.utc))
for a_ in (ax, ax2):
    for sp in ('top', 'right'): a_.spines[sp].set_visible(False)
fig.suptitle('EXP-2026-522 Beach 35 St: startStage off (520) vs on (522), FloodSim f5001d2 / e0054b5, 30 Oct 2025', fontsize=11)
fig.tight_layout(); fig.savefig(OUT + 'exp522-chart.png', dpi=130)

# console digest
dig = {'step1': {k: {x: ident[k][x] for x in ('commit', 'settings.inputs.startStage', 'all_mentions_of_startStage', 'inp_sha256', 'forcing_hash')} for k in ident},
       'inputs_diff': diff_inputs, 'inp_diff': {k: v['n_changed_lines'] for k, v in inp_diff.items()},
       'step2': {k: (v if not isinstance(v, dict) or 'rpt_continuity' not in v else {x: v[x] for x in v if x != 'rpt_continuity'} | {'rpt': {y: v['rpt_continuity'][y] for y in ('extIn', 'extOut', 'init', 'final', 'residual_m3', 'errPct', 'errPct_recomputed', 'top_node_errors')}}) for k, v in p2.items()},
       'A5': step3['A5'], 'grate100': {k: gs[k]['100m'] for k in gs}, 'O157X': fl,
       'startup': {x: step3['startup'][x] for x in ('stage_t0_waterLevel_m', 'stage_t0_tidepts_m', 'stage_end_waterLevel_m', 'edgeHalf_start_sum_m3_est', 'swmm_start_law_delta_sum_m3_est', 'edgeHalf_end_sum_m3_est', 'books_pipesStart_delta_522_minus_520_m3', 'max_at_start')},
       'early': {k: {x: early[k][x] for x in ('first_10min_total_m3', 'first_60min_total_m3', 'first_rows')} for k in early}}
print(json.dumps(dig, indent=1, default=str))
