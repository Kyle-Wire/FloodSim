"""EXP-2026-520 verifier, steps 2-4 (run after vscore_step1.py; reads res.json and adds to it).
Logged values from EXP-2026-513's 30 Oct 2025 row (read after step 1 was written):
  'Flood start (UTC)' 30 Oct 2025 18:59, 'Logged peak' 10.67 in; the row gives no peak time.
"""
import json, math, csv, datetime as dt
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import matplotlib.dates as mdates

BASE = 'C:/Users/kylew/sparc-scratch/compound-probe/exp520/projects/'
RUNS = {
    'CB': BASE + 'TIDE-edgemere-2025-10-30-CB520/runs/2026-12-16_030557_Compound-replay-Existing-condi/',
    'TB': BASE + 'TIDE-edgemere-2025-10-30-TB520/runs/2026-12-16_034126_Compound-replay-Existing-condi/',
}
OUT = 'C:/Users/kylew/sparc-scratch/compound-probe/exp520/verifier/'
LOG_ONSET = dt.datetime(2025, 10, 30, 18, 59, tzinfo=dt.timezone.utc)
LOG_PEAK_IN = 10.67
INWOOD_HW = dt.datetime(2025, 10, 30, 20, 0, tzinfo=dt.timezone.utc)  # as in the EXP-513 row (gauge record: 19:54Z)
SENSOR = (-73.7678, 40.5966)
LIDAR, IN = 1.212, 0.0254

res = json.load(open(OUT + 'res.json', encoding='utf-8'))
s1 = res['step1']
U = lambda x: dt.datetime.fromisoformat(x)
T0 = U('2025-10-30T04:14:00+00:00')


def dist(ll):
    la = math.radians(SENSOR[1])
    return math.hypot((ll[0] - SENSOR[0]) * 111320 * math.cos(la), (ll[1] - SENSOR[1]) * 110574)


S, A = {}, {}
for k, p in RUNS.items():
    S[k] = json.load(open(p + 'summary.json', encoding='utf-8'))
    A[k] = np.load(OUT + f'_a5_{k}.npy')  # rows t, a5, nwet


def a5_at(k, when):
    t, a = A[k][0], A[k][1]
    ts = (when - T0).total_seconds()
    i = np.searchsorted(t, ts, side='right') - 1
    return float(a[max(i, 0)]), float(t[max(i, 0)])


r = {'logged': {'onset_utc': LOG_ONSET.isoformat(), 'peak_in': LOG_PEAK_IN, 'peak_time': None,
                'source': 'EXP-2026-513 result table, 30 Oct 2025 row; column header "Flood start (UTC)"',
                'time_basis': 'UTC: column header says UTC, and the same row gives Inwood HW 1.591 m at 20:00, which matches the gauge record peak 19:54Z in summary.json (in EDT it would be 15:54)'}}
# (a)
on = {k: U(s1[k]['onset_utc']) for k in RUNS}
da = {k: (on[k] - LOG_ONSET).total_seconds() / 60 for k in RUNS}
r['a'] = {'CB_onset_utc': on['CB'].isoformat(), 'TB_onset_utc': on['TB'].isoformat(),
          'CB_minus_logged_min': da['CB'], 'TB_minus_logged_min': da['TB'],
          'pass': abs(da['CB']) <= 20}
# (b)
miss = {k: s1[k]['peak_in'] - LOG_PEAK_IN for k in RUNS}
r['b'] = {'CB_peak_in': s1['CB']['peak_in'], 'TB_peak_in': s1['TB']['peak_in'],
          'CB_miss_in': miss['CB'], 'TB_miss_in': miss['TB'],
          'needed_abs_CB_miss_max_in': abs(miss['TB']) - 1.0,
          'pass': abs(miss['CB']) <= abs(miss['TB']) - 1.0}
# (c)
c = {}
for k in RUNS:
    s = S[k]; cp = s['coupling']; b = s['books']
    edge_in = -s['results']['surfaceMass']['outflow']  # net inflow across the tide-edge cells (outflow < 0 = inflow)
    stage_in = cp['stageBackflowM3']
    tide_in = edge_in + stage_in
    free_off = cp['offsite']['outM3'] + b['outletsOffsite']
    c[k] = {'offsite_free_n': cp['offsite']['n'], 'offsite_free_outM3': cp['offsite']['outM3'],
            'books_outletsOffsite': b['outletsOffsite'], 'edge_net_inflow_m3': edge_in,
            'stageBackflow_m3': stage_in, 'tide_inflow_m3': tide_in, 'initial_tidal_water_m3': b['initial'],
            'free_offsite_loss_pct': 100 * free_off / tide_in,
            'gated_offsite_outfall_discharge_m3 (books.outfalls)': b['outfalls'],
            'gated_offsite_share_of_tide_inflow_pct': 100 * b['outfalls'] / tide_in}
r['c'] = c; r['c']['pass'] = all(c[k]['free_offsite_loss_pct'] < 5 for k in RUNS)
# (d)
d = {}
for k in RUNS:
    s = S[k]; nw = s['results']['network']; cp = s['coupling']; b = s['books']
    denom = b['initial'] + b['pipesStart'] + b['rain'] + b['roofs'] + b['inflow'] + cp['stageBackflowM3'] + max(0, -b['outflow'])
    num = nw['combinedRel'] * denom
    swmm_in = (nw['externalInflow'] + nw['initialStored']) * 1000
    swmm_err = swmm_in - (nw['externalOutflow'] + nw['finalStored']) * 1000
    d[k] = {'combinedRel_fraction': nw['combinedRel'], 'combined_pct': 100 * nw['combinedRel'],
            'combined_residual_m3_approx': num, 'denominator_m3_approx': denom,
            'swmm_errorPct': nw['errorPct'], 'swmm_residual_m3': swmm_err,
            'residual_pct_of_inflows_excl_initial_water': 100 * num / (denom - b['initial'] - b['pipesStart']),
            'stageBackflowGrossM3': cp['stageBackflowGrossM3'], 'stageNettedM3': cp['stageNettedM3'],
            'multiPipeReturns': cp['multiPipeReturns'], 'surface_rel': s['results']['surfaceMass']['rel']}
r['d'] = d; r['d']['pass'] = all(abs(d[k]['combined_pct']) <= 0.1 for k in RUNS)
# (e)
e_hw = a5_at('CB', INWOOD_HW)[0] - a5_at('TB', INWOOD_HW)[0]
e_ons = a5_at('CB', LOG_ONSET)[0] - a5_at('TB', LOG_ONSET)[0]
cbpk = U(s1['CB']['peak_utc'])
r['e'] = {'I_peak_in': s1['CB']['peak_in'] - s1['TB']['peak_in'],
          'I_at_logged_peak_time': None, 'note': 'the EXP-513 row gives no logged peak time',
          'I_at_Inwood_HW_2000Z_in': e_hw, 'I_at_logged_onset_1859Z_in': e_ons,
          'I_at_CB_peak_time_in': s1['CB']['peak_in'] - a5_at('TB', cbpk)[0],
          'pass': s1['CB']['peak_in'] - s1['TB']['peak_in'] >= -0.2}
fa, fb = not r['a']['pass'], not r['b']['pass']
fce = [x for x in 'cde' if not r[x]['pass']]
if fa or fb:
    verdict = 'FAIL on ' + '+'.join([x for x, f in (('a', fa), ('b', fb)) if f]) + ': coupling adds no skill here' + \
              (f' (also failing {", ".join(fce)}: books fault, hand to Core)' if fce else '')
elif fce:
    verdict = 'books/drain fault on ' + ', '.join(fce) + ': hand to Core, no verdict'
else:
    verdict = 'PASS: kept for H3 + rain at this box'
r['verdict'] = verdict
gpu = {k: S[k]['results']['wallClockS'] / 3600 for k in RUNS}
r['gpu_h'] = gpu; r['gpu_stop_0p5h_hit'] = any(v > 0.5 for v in gpu.values())

# ---- step 3 printed items
a3 = {}
for k, p in RUNS.items():
    nodes = json.load(open(p + 'network.json', encoding='utf-8'))['nodes']
    inl = json.load(open(p + 'inlets.json', encoding='utf-8'))
    a3[k] = {}
    for R in (50, 100, 200):
        tot = sel = tot_in = sel_in = 0.0
        for x in inl:
            if dist(x['ll']) > R: continue
            ex = x['volume'] + x['backVol'] + x['retVol']
            tot += ex; tot_in += x['volume']
            if nodes[x['node']]['name'] in ('J216', 'J303'):
                sel += ex; sel_in += x['volume']
        a3[k][f'{R}m'] = {'exchange_all_m3': tot, 'exchange_J216_J303_m3': sel, 'share_pct': 100 * sel / tot if tot else None,
                          'share_intake_only_pct': 100 * sel_in / tot_in if tot_in else None}
    a3[k]['label'] = 'grate-placement-sensitive' if a3[k]['100m']['share_pct'] > 50 else 'not grate-placement-sensitive'
r['A3'] = a3

a5c = {}
for k, p in RUNS.items():
    nodes = json.load(open(p + 'network.json', encoding='utf-8'))['nodes']
    idx = {n['name']: i for i, n in enumerate(nodes)}
    h = json.load(open(p + 'hgl.json', encoding='utf-8'))
    col = 1 + h['outfalls'].index(idx['O157X'])
    ser = np.array([[row[0], row[col]] for row in h['series']])
    open_ = ser[:, 1] > 0
    dtv = np.diff(ser[:, 0], prepend=ser[0, 0])
    vol = float(np.sum(ser[:, 1] * 10.0))
    j = h['nodes'][idx['J157']]
    tj = T0 + dt.timedelta(seconds=j['tMax'])
    tb_street = a5_at('TB', tj)[0] * IN + LIDAR
    # TB street WSE near the sensor (median wet surface; when no cell is wet the A5 surface is <= lidar)
    t_tb, a_tb = A['TB'][0], A['TB'][1]
    tb_wse = a_tb * IN + LIDAR
    above_min_window = float(np.sum(tb_wse >= j['maxHead']))
    # opening periods
    edges = np.flatnonzero(np.diff(open_.astype(int)))
    periods = []
    st = ser[0, 0] if open_[0] else None
    for ei in edges:
        if open_[ei + 1]: st = ser[ei + 1, 0]
        else: periods.append((st, ser[ei, 0])); st = None
    if st is not None: periods.append((st, ser[-1, 0]))
    big = [(str(T0 + dt.timedelta(seconds=a))[11:19] + 'Z', str(T0 + dt.timedelta(seconds=b))[11:19] + 'Z') for a, b in periods if b - a >= 300]
    a5c[k] = {'O157X_series_col': col, 'open_fraction_of_10s_rows': float(open_.mean()), 'open_hours': float(open_.sum() * 10 / 3600),
              'O157X_volume_m3_from_series': vol, 'O157X_peak_flow_m3s': float(ser[:, 1].max()),
              'O157X_peak_flow_utc': (T0 + dt.timedelta(seconds=float(ser[np.argmax(ser[:, 1]), 0]))).isoformat(),
              'open_periods_ge_5min_utc': big, 'n_open_periods': len(periods),
              'J157_maxHead_m': j['maxHead'], 'J157_tMax_utc': tj.isoformat(), 'J157_surchargedS': j['surchargedS'],
              'J157_ground_m': nodes[idx['J157']]['ground'], 'J157_invert_m': nodes[idx['J157']]['invert'],
              'J157_dist_to_sensor_m': dist(nodes[idx['J157']]['ll']),
              'O157X_maxHead_m': h['nodes'][idx['O157X']]['maxHead'],
              'TB_street_wse_at_J157_tMax_m': tb_street,
              'TB_street_wse_max_m': float(tb_wse.max()),
              'lowest_ground_19cells_m': 1.189,
              'TB_minutes_with_street_wse_ge_J157_maxHead': above_min_window,
              'series_note': 'hgl.json saves only maxHead and its time per node; no head time series'}
    np.savetxt(OUT + f'O157X_{k}.csv', ser, delimiter=',', header='t_s_from_0414Z,O157X_inflow_m3s', comments='')
r['A5_flapgate'] = a5c

se = json.load(open('C:/Users/kylew/sparc-scratch/compound-probe/exp520/raw/TB520-stage-edge.json', encoding='utf-8'))
I_, J_ = se['nearest']['I'], se['nearest']['J']
fx, fy = se['sensorFine']
dchk = math.hypot(fx - (I_ * se['F'] + se['F'] / 2), fy - (J_ * se['F'] + se['F'] / 2)) * se['dx']
r['stage_edge'] = {'file_d_m': se['nearest']['d'], 'recomputed_m_from_cell_centre': dchk, 'nearest_cell_IJ': [I_, J_],
                   'n_stage_cells': se['nStage'], 'summary_edgeCells': S['TB']['tide']['edgeCells'],
                   'domain_m': [S['TB']['grid']['nx'] * 2, S['TB']['grid']['ny'] * 2],
                   'sensor_fine_xy': [fx, fy], 'sensor_to_north_edge_m': fy, 'sensor_to_south_edge_m': S['TB']['grid']['ny'] * 2 - fy,
                   'sensor_to_west_edge_m': fx, 'sensor_to_east_edge_m': S['TB']['grid']['nx'] * 2 - fx}
res['step2_4'] = r
json.dump(res, open(OUT + 'res.json', 'w', encoding='utf-8'), indent=1, default=str)
print(json.dumps(r, indent=1, default=str))

# ---- step 4 chart: two stacked panels sharing the UTC time axis (one y-scale per panel)
fig, (ax, ax2) = plt.subplots(2, 1, figsize=(10, 7), sharex=True, gridspec_kw={'height_ratios': [2.2, 1]})
C1, C2, INK, INK2 = '#257de0', '#f47230', '#191919', '#666666'
for k, col, lab in (('CB', C1, 'CB rain + tide (modelled)'), ('TB', C2, 'TB tide only (modelled)')):
    t = [T0 + dt.timedelta(seconds=float(x)) for x in A[k][0]]
    ax.plot(t, A[k][1], color=col, lw=2, label=lab)
ax.plot([LOG_ONSET], [2.0], 'o', ms=9, mfc='white', mec=INK, mew=2, label='logged onset 18:59Z (observed, FloodNet via EXP-513)')
ax.axhline(LOG_PEAK_IN, color=INK, lw=1.2, ls='--', label='logged peak 10.67 in, time not logged (observed, FloodNet via EXP-513)')
ax.plot([cbpk], [s1['CB']['peak_in']], 'v', ms=8, color=C1)
ax.annotate(f"CB peak {s1['CB']['peak_in']:.2f} in", (cbpk, s1['CB']['peak_in']), xytext=(8, 4), textcoords='offset points', color=INK, fontsize=9)
tbpk = U(s1['TB']['peak_utc'])
ax.annotate(f"TB peak {s1['TB']['peak_in']:.2f} in", (tbpk, s1['TB']['peak_in']), xytext=(8, -14), textcoords='offset points', color=INK, fontsize=9)
ax.set_ylabel('A5 depth at sensor (in)', color=INK)
ax.grid(alpha=0.25); ax.legend(fontsize=8, loc='upper left', frameon=False)
tp = S['CB']['tide']['pts']
ax2.plot([T0 + dt.timedelta(seconds=p[0]) for p in tp], [p[1] for p in tp], color='#00b894', lw=2, label='Inwood tide (observed, USGS 01311850)')
ax2.axhline(LIDAR, color=INK2, lw=1, ls=':', label='sensor point lidar 1.212 m')
ax2.set_ylabel('water level (m NAVD88)', color=INK); ax2.set_xlabel('time (UTC), 30-31 Oct 2025', color=INK)
ax2.grid(alpha=0.25); ax2.legend(fontsize=8, loc='upper left', frameon=False)
ax2.xaxis.set_major_formatter(mdates.DateFormatter('%H:%M', tz=dt.timezone.utc))
ax.set_xlim(dt.datetime(2025, 10, 30, 14, 0, tzinfo=dt.timezone.utc), dt.datetime(2025, 10, 31, 0, 0, tzinfo=dt.timezone.utc))
for a_ in (ax, ax2):
    for sp in ('top', 'right'): a_.spines[sp].set_visible(False)
fig.suptitle('EXP-2026-520 Beach 35 St: FloodSim boska2 e0054b5, build B, 30 Oct 2025', color=INK)
fig.tight_layout(); fig.savefig(OUT + 'exp520-chart.png', dpi=130)
