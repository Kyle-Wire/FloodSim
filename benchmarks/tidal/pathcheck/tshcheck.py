"""TSH (shore outfalls) checks, CPU only, from a finished run's saved network and books (FASTLOOP A2 point 2).
Per box, against the same box's TO run (drains as built, switch off):
  - outfalls: off-site vs shore (shore = in the model, not offsite), where they are, the nearest one to each sensor;
  - the tide at the outfalls: a shore outfall's max head in the books (hgl.json nodes) against the run's peak tide
    (the coupler sets the head of toStream outfalls to the stage, src/coupler.js; a max head at the tide = it was set);
  - each shore outfall's return cell: wet tidal water at the start (start_depth.asc) or not;
  - books: water into the pipes, backflow up through inlets, returned at outfalls, off-site outflow (outfall series),
    SWMM continuity, wall time;
  - the inlets nearest each sensor: max head in the pipe node against the rim (ground) and the grate (inlets.json);
    a return needs head over the rim; whether the grate orifice or the pipe inflow caps it is not booked per inlet
    (only the total backflow is), so the caps are judged from the heads.
  python benchmarks/tidal/pathcheck/tshcheck.py hamilton beach84 [--date 2024-11-15]
"""
import argparse, csv, glob, json, os
import numpy as np
from pyproj import Transformer
ap = argparse.ArgumentParser(); ap.add_argument('boxes', nargs='+'); ap.add_argument('--date', default='2024-11-15'); ap.add_argument('--tag', default='SH')
ap.add_argument('--root', default=os.environ.get('FLOODSIM_PROJECTS', os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects')))
ap.add_argument('--out', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tshcheck.json')); A = ap.parse_args()
here = os.path.dirname(os.path.abspath(__file__))
BJ = json.load(open(os.path.join(here, '..', 'boxes.json'), encoding='utf-8'))
SEN = {r['Sensor Name']: r for r in csv.DictReader(open(os.path.join(here, '..', 'data', 'floodnet-sensors.csv'), encoding='utf-8'))}

def lastrun(p):
    return sorted(d for d in glob.glob(os.path.join(A.root, p, 'runs', '2*')) if os.path.exists(os.path.join(d, 'summary.json')))[-1]
def asc(fn):
    with open(fn) as f:
        h = {}
        for _ in range(6): k, v = f.readline().split(); h[k.lower()] = float(v)
        a = np.loadtxt(f, dtype=np.float32)
    a[a == h.get('nodata_value', -9999)] = np.nan; return h, a
def books(run):
    s = json.load(open(os.path.join(run, 'summary.json'), encoding='utf-8')); net = json.load(open(os.path.join(run, 'network.json'), encoding='utf-8'))
    hgl = json.load(open(os.path.join(run, 'hgl.json'), encoding='utf-8')); inl = json.load(open(os.path.join(run, 'inlets.json'), encoding='utf-8'))
    ex = s['results']['network'].get('exchange') or json.loads(json.dumps(s))['results'].get('exchange') or {}
    if not ex:
        t = json.dumps(s); i = t.find('"exchange"'); ex = json.loads('{' + t[i:t.index('}', i) + 1] + '}')['exchange']
    ser = hgl['series']; outs = hgl['outfalls']; dt = np.diff([r[0] for r in ser], prepend=0)
    offs = [k for k, i in enumerate(outs) if net['nodes'][i].get('offsite')]
    offVol = float(sum(dt[n] * sum(max(0, ser[n][1 + k]) for k in offs) for n in range(len(ser))))
    rpt = open(os.path.join(run, 'swmm_report.rpt'), encoding='utf-8', errors='replace').read()
    cont = [l.strip() for l in rpt.splitlines() if 'Continuity Error (%)' in l]
    return s, net, hgl, inl, ex, offVol, cont
tr = Transformer.from_crs('EPSG:4326', 'EPSG:32618', always_xy=True)
out = {}
for key in A.boxes:
    box = next(b for b in BJ['boxes'] if b['key'] == key); res = {}
    for tag, proj in (('TO', f'TIDE-{key}-{A.date}'), (A.tag, f'TIDE-{key}-{A.date}-{A.tag}')):
        run = lastrun(proj); s, net, hgl, inl, ex, offVol, cont = books(run)
        Co, Ai = float(s['settings']['inputs'].get('inletCo') or 0.6), float(s['settings']['inputs'].get('inletArea') or 0.2)
        top = s['tide']['peak']; meta = json.load(open(next(f for f in (os.path.join(A.root, f'TIDE-{key}-{d}', 'pathcheck', 'meta.json') for d in (A.date, '2024-11-15')) if os.path.exists(f))))['grid']  # same box, same grid
        _, sd = asc(os.path.join(run, 'start_depth.asc')); F = int(s['grid']['cellM'])
        shore = [(i, n) for i, n in enumerate(net['nodes']) if n.get('outfall') and not n.get('offsite')]
        so = []
        for i, n in shore:
            J, I = int(n['p'][1] // F), int(n['p'][0] // F); w = sd[max(0, J - 1):J + 2, max(0, I - 1):I + 2]
            so.append(dict(name=n['name'], lonlat=[round(v, 6) for v in n['ll']], invert_m=round(n['invert'], 2), ground_m=round(n['ground'], 2),
                           max_head_m=round(hgl['nodes'][i]['maxHead'], 3) if hgl['nodes'][i]['maxHead'] is not None else None, t_max_h=round((hgl['nodes'][i]['tMax'] or 0) / 3600, 2),
                           return_cell_wet_at_start=bool(np.nan_to_num(sd[J, I]) > 0), start_depth_m=round(float(np.nan_to_num(sd[J, I])), 2), any_wet_within_2_cells=bool((np.nan_to_num(w) > 0).any())))
        sens = []
        for nm in box['scored_names']:
            r = SEN.get(nm)
            if not r: continue
            x, y = tr.transform(float(r['Longitude']), float(r['Latitude'])); px, py = x - meta['x0'], meta['y1'] - y
            d = lambda n: float(np.hypot(n['p'][0] - px, n['p'][1] - py)) * meta['dx']
            nearO = min(([d(n), n['name']] for _, n in shore), default=None)
            ins = sorted(((d(net['nodes'][q['node']]), m, q) for m, q in enumerate(inl)), key=lambda t: t[0])[:3]
            sens.append(dict(sensor=nm, nearest_shore_outfall=None if nearO is None else dict(name=nearO[1], m=round(nearO[0])),
                             nearest_inlets=[dict(m=round(dd), node=net['nodes'][q['node']]['name'], rim_m=round(net['nodes'][q['node']]['ground'], 2),
                                                  max_head_m=round(hgl['nodes'][q['node']]['maxHead'], 3) if hgl['nodes'][q['node']]['maxHead'] is not None else None,
                                                  head_over_rim_m=round(hgl['nodes'][q['node']]['maxHead'] - net['nodes'][q['node']]['ground'], 3) if hgl['nodes'][q['node']]['maxHead'] is not None else None,
                                                  taken_in_m3=round(q['volume'], 1), grates=q['grates'], max_gutter_depth_m=round(q['maxDepth'], 3),
                                                  back_m3=round(hgl['inlets'][m].get('backVol', 0), 1) if 'backVol' in hgl['inlets'][m] else None, ret_m3=round(hgl['inlets'][m].get('retVol', 0), 1) if 'retVol' in hgl['inlets'][m] else None,
                                                  surcharged_s=hgl['nodes'][q['node']]['surchargedS'],
                                                  grate_orifice_at_max_head_m3s=round(Co * Ai * q['grates'] * np.sqrt(2 * 9.81 * max(0.0, hgl['nodes'][q['node']]['maxHead'] - net['nodes'][q['node']]['ground'])), 3) if hgl['nodes'][q['node']]['maxHead'] is not None else None) for dd, m, q in ins]))
        early = [net['nodes'][i]['name'] for i, nd in enumerate(hgl['nodes']) if not net['nodes'][i].get('outfall') and nd['maxHead'] is not None and nd['tMax'] is not None and nd['tMax'] <= 900 and nd['maxHead'] > net['nodes'][i]['ground']]
        early_m = {net['nodes'][i]['name']: [round(nd['maxHead'] - net['nodes'][i]['ground'], 3), round(nd['tMax'])] for i, nd in enumerate(hgl['nodes']) if net['nodes'][i]['name'] in early}
        # off-site outfalls behind a flap gate, from the SWMM input the run used; their max head shows the tide reached them
        inp = open(os.path.join(run, 'network.inp'), encoding='utf-8').read().split('[OUTFALLS]')[1].split('[')[0]
        gate = {l.split()[0] for l in inp.splitlines() if l.strip() and not l.startswith(';') and l.split()[-1] == 'YES'}
        ofs = [(n['name'], hgl['nodes'][i]['maxHead']) for i, n in enumerate(net['nodes']) if n.get('outfall') and n.get('offsite')]
        # whole-box wet area: at peak depth, and cells that were dry at the start
        _, md = asc(os.path.join(run, 'max_depth.asc')); md = np.nan_to_num(md); dry0 = ~(np.nan_to_num(sd) > 0)
        wet = {f'wet_over_{int(c * 100)}cm_m2': int((md > c).sum() * F * F) for c in (0.05, 0.3)} | {f'newly_wet_over_{int(c * 100)}cm_m2': int(((md > c) & dry0).sum() * F * F) for c in (0.05, 0.3)}
        overall = [net['nodes'][i]['name'] for i, nd in enumerate(hgl['nodes']) if not net['nodes'][i].get('outfall') and nd['maxHead'] is not None and nd['maxHead'] > net['nodes'][i]['ground']]
        res[tag] = dict(run=os.path.basename(run), wall_s=round(s['results']['wallClockS']), peak_tide_m=top, n_outfalls=sum(1 for n in net['nodes'] if n.get('outfall')),
                        n_offsite=sum(1 for n in net['nodes'] if n.get('outfall') and n.get('offsite')), shore_outfalls=so,
                        books=dict(into_pipes_m3=round(ex.get('toNetwork', 0)), backflow_up_inlets_m3=round(ex.get('backflow', 0)), returned_at_outfalls_m3=round(ex.get('outfallReturned', 0)),
                                   offsite_outflow_m3=round(offVol), swmm_external_in_m3=s['results']['network']['externalInflow'], swmm_external_out_m3=s['results']['network']['externalOutflow'],
                                   swmm_error_pct=s['results']['network']['errorPct'], surface_mass_rel=s['results']['surfaceMass']['rel']), continuity=cont, sensors=sens, over_rim_max_in_first_15_min=early, over_rim_early_m_and_s=early_m, offsite_gated=sum(a in gate for a, _ in ofs),
                        offsite_at_tide=sum(b is not None and abs(b - top) < 0.02 for _, b in ofs), area=wet, over_rim_ever=overall,
                        total_back_m3=round(sum(q.get('backVol', 0) for q in hgl['inlets'])), total_ret_m3=round(sum(q.get('retVol', 0) for q in hgl['inlets'])))
    out[key] = res
    for tag in ('TO', A.tag):
        r = res[tag]; print(f"\n{key} {tag}: {r['run']}, {r['wall_s']} s, outfalls {r['n_outfalls']} ({r['n_offsite']} off-site, {len(r['shore_outfalls'])} shore); books {r['books']}")
        print('   off-site outlets gated', r['offsite_gated'], 'of', r['n_offsite'], '| max head at the tide:', r['offsite_at_tide'], '| area', r['area'], '| early over rim (m, s):', r['over_rim_early_m_and_s'])
        for o in r['shore_outfalls']: print('  shore outfall', o)
        for c in r['continuity']: print('  ', c)
        print('   nodes whose max head is over the rim within the first 15 min:', r['over_rim_max_in_first_15_min'], '| over the rim at any time:', len(r['over_rim_ever']))
        for q in r['sensors']: print('  ', q['sensor'], 'nearest shore outfall', q['nearest_shore_outfall'], '| inlets', [(i['m'], i['node'], i['rim_m'], i['max_head_m'], i['taken_in_m3'], i['back_m3'], i['grate_orifice_at_max_head_m3s']) for i in q['nearest_inlets']])
json.dump(out, open(A.out, 'w', encoding='utf-8'), indent=1)
