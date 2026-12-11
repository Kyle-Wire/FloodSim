"""Variant TI (FASTLOOP A4) against TO on the same 12 site-tides, next to the bathtub B1 with the Battery and with Inwood.
CPU only, from the two scorers' json files and the runs' own summaries; reads no sensor data itself.
  python benchmarks/tidal/pathcheck/ticompare.py <results/...-I.json> [--to results/20261210T0600Z-A2reread.json]
"""
import argparse, json, os, statistics as st
here = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(here, '..', 'results')
ap = argparse.ArgumentParser(); ap.add_argument('ti'); ap.add_argument('--to', default=os.path.join(R, '20261210T0600Z-A2reread.json')); ap.add_argument('--out', default=os.path.join(here, 'ticompare.json'))
ap.add_argument('--commit', default=None); A = ap.parse_args()
ROOT = os.environ.get('FLOODSIM_PROJECTS', os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects'))
ti, to = (json.load(open(f, encoding='utf-8')) for f in (A.ti, A.to))
key = lambda r: (r['date'], r['name']); T = {key(r): r for r in to['rows'] if r['scored'] and r['box'] in ('hamilton', 'beach84')}
rows = []
for r in ti['rows']:
    if not r['scored']: continue
    o = T.pop(key(r)); assert abs(o['obs_in'] - r['obs_in']) < 0.01 and r['gauge'] == 'USGS 01311850' and o['gauge'] == '8518750', (r['name'], o['obs_in'], r['obs_in'], r['gauge'], o['gauge'])
    rows.append(dict(box=r['box'], date=r['date'], name=r['name'], obs=r['obs_in'], to_pt=o['model_in'], ti_pt=r['model_in'], b1bat_pt=o['b1_in'], b1inw_pt=r['b1_in'],
                     to_5m=o['model5_in'], ti_5m=r['model5_in'], b1bat_5m=o['b1_5_in'], b1inw_5m=r['b1_5_in']))
assert not T and len(rows) == 12, (T, len(rows))
def stats(k):
    m = [abs(r[k] - r['obs']) for r in rows]; w = [abs(r[k] - r['obs']) for r in rows if r['obs'] >= 2]
    return dict(wet_median_abs_miss_in=round(st.median(w), 2), wet_missed_over_6in=sum(x > 6 for x in w), n_wet=len(w), median_abs_miss_in=round(st.median(m), 2), bias_in=round(sum(r[k] - r['obs'] for r in rows) / len(rows), 2),
                wet_dry_right=sum((r[k] >= 2) == (r['obs'] >= 2) for r in rows), n=len(rows), dry_got_wet=[f"{r['date']} {r['name']} {r[k]}" for r in rows if r['obs'] < 2 and r[k] >= 2])
S = {k: stats(k) for k in ('to_pt', 'ti_pt', 'b1bat_pt', 'b1inw_pt', 'to_5m', 'ti_5m', 'b1bat_5m', 'b1inw_5m')}
runs = {}
for lab, d in (('TO', to), ('TI', ti)):
    for p, run in sorted({(r['project'], r['run']) for r in d['rows'] if r['box'] in ('hamilton', 'beach84')}):
        s = json.load(open(os.path.join(ROOT, p, 'runs', run, 'summary.json'), encoding='utf-8')); w = s['storm']['waterLevel']
        n = s['results']['network']; miss = n['externalInflow'] + n['dryWeatherInflow'] + n['initialStored'] - n['externalOutflow'] - n['flooding'] - n['finalStored']
        runs[p] = dict(variant=lab, run=run, code=s['commit'], station=w['station'], peak_m=round(max(w['m']), 3), wall_s=round(s['results']['wallClockS']), into_pipes_m3=round(n['externalInflow'] * 1000), swmm_continuity_pct=n['errorPct'],
                       swmm_gap_m3=round(miss * 1000), surface_rel=s['results']['surfaceMass']['rel'], backflow_m3=round(s['results']['exchange']['backflow']))
drop = S['to_5m']['wet_median_abs_miss_in'] - S['ti_5m']['wet_median_abs_miss_in']; lost = S['to_5m']['wet_dry_right'] - S['ti_5m']['wet_dry_right']
out = dict(rule='A4: KEPT if the 5 m wet median |miss| falls at least 1 in against TO and wet/dry right falls by no more than one reading', commit=A.commit, ti=os.path.basename(A.ti), to=os.path.basename(A.to),
           wet_median_drop_in=round(drop, 2), wet_dry_lost=lost, kept=bool(drop >= 1 and lost <= 1), stats=S, rows=rows, runs=runs)
json.dump(out, open(A.out, 'w', encoding='utf-8', newline='\n'), indent=1)
for r in rows: print(r['date'], f"{r['name']:26s}", *(f"{r[k]:6.2f}" for k in list(r)[3:]))
for k, v in S.items(): print(f'{k:9s}', v)
for p, v in runs.items(): print(p, {k: x for k, x in v.items() if k != 'run'})
print('drop', round(drop, 2), 'lost', lost, 'KEPT' if out['kept'] else 'NOT KEPT')
