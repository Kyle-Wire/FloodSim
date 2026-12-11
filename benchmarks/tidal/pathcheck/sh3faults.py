"""The two TSH3 faults, CPU only, from the saved files of the finished SH3 runs (no new run).
(A) SWMM balance gap against the water a shut, gated outlet pipe would be booked as holding (end stage over its invert).
    The runs save no final node heads, so the upstream end is taken as dry (the case asked about) and, as an upper case,
    as standing level with the tide. A node is surely dry at the end only if its whole-run max depth is under 1 cm.
(B) Nodes whose whole-run max head is over the rim and falls in the first 15 min: that head against the tide then.
    Only the max and its time are saved, so the heads at 30 and 60 min are not available.
  python benchmarks/tidal/pathcheck/sh3faults.py
"""
import glob, json, math, os, re
import numpy as np
ROOT = os.environ.get('FLOODSIM_PROJECTS', os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects'))
def seg(y, D):
    y = min(max(y, 0), D)
    if y <= 0: return 0.0
    th = 2 * math.acos(1 - 2 * y / D); return D * D / 8 * (th - math.sin(th))
out = {}
for box in ('hamilton', 'beach84'):
    for date in ('2024-11-15', '2025-03-01'):
        run = sorted(d for d in glob.glob(os.path.join(ROOT, f'TIDE-{box}-{date}-SH3', 'runs', '2*')) if os.path.exists(os.path.join(d, 'summary.json')))[-1]
        J = lambda f: json.load(open(os.path.join(run, f), encoding='utf-8'))
        s, net, hgl = J('summary.json'), J('network.json'), J('hgl.json'); N, H = net['nodes'], hgl['nodes']
        t, v = zip(*s['tide']['pts']); tide = lambda x: float(np.interp(x, t, v)); T = s['results']['simulatedS']; end = tide(T)
        rpt = open(os.path.join(run, 'swmm_report.rpt'), encoding='utf-8', errors='replace').read().split('Flow Routing Continuity')[1]
        q = lambda k: float(re.search(re.escape(k) + r'[ .]+(-?[\d.]+)\s+(-?[\d.]+)', rpt).group(2)) * 1000
        gap = q('External Inflow') - q('External Outflow') - q('Flooding Loss') - (q('Final Stored Volume') - q('Initial Stored Volume'))
        rows = []
        for p in net['pipes']:
            o = N[p['to']]
            if not o.get('outfall'): continue
            u, D, L = p['from'], p['D'], p['L']; a2 = seg(end - p['invDown'], D)
            rows.append(dict(outlet=o['name'], gated=bool(o.get('offsite')), D=D, L=round(L, 1), inv=round(p['invDown'], 2), full_m3=round(L * seg(D, D), 1),
                             dry_up_m3=round(L * a2 / 2, 1), level_m3=round(L * (a2 + seg(end - p['invUp'], D)) / 2, 1), up=N[u]['name'],
                             up_never_wet=H[u]['maxHead'] is None or H[u]['maxHead'] - N[u]['invert'] < 0.01))
        g = [r for r in rows if r['gated']]
        early = [dict(node=N[i]['name'], rim=round(N[i]['ground'], 2), max_head=round(h['maxHead'], 3), t_s=round(h['tMax']), tide_then=round(tide(h['tMax']), 3), over_tide=round(h['maxHead'] - tide(h['tMax']), 3))
                 for i, h in enumerate(H) if not N[i].get('outfall') and h['maxHead'] is not None and h['tMax'] is not None and h['tMax'] <= 900 and h['maxHead'] > N[i]['ground']]
        r = out[f'{box} {date}'] = dict(run=os.path.basename(run), end_s=T, end_stage_m=round(end, 3), final_stored_m3=q('Final Stored Volume'), gap_m3=round(gap), n_gated=len(g), n_gated_stage_over_invert=sum(x['dry_up_m3'] > 0 for x in g),
            sum_dry_upstream_m3=round(sum(x['dry_up_m3'] for x in g)), sum_dry_never_wet_only_m3=round(sum(x['dry_up_m3'] for x in g if x['up_never_wet'])), ext_in_m3=q('External Inflow'), sum_level_m3=round(sum(x['level_m3'] for x in g)), sum_full_m3=round(sum(x['full_m3'] for x in g)), n_up_never_wet=sum(x['up_never_wet'] for x in g),
            shore_dry_upstream_m3=round(sum(x['dry_up_m3'] for x in rows if not x['gated'])), shore_level_m3=round(sum(x['level_m3'] for x in rows if not x['gated'])), pipes=rows, early=early, early_tide_range=[round(min(tide(x) for x in range(0, 901, 60)), 3), round(max(tide(x) for x in range(0, 901, 60)), 3)])
        print(f'\n{box} {date}', {k: w for k, w in r.items() if k not in ('pipes', 'early', 'run')})
        for e in early: print('  ', e)
json.dump(out, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sh3faults.json'), 'w', encoding='utf-8'), indent=1)
