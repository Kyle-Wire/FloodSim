"""A6 step 1, part 2 (CPU, no solver, no score, no event depth read): can the tide reach the drain-flooded sensors through the drains the
app would build, and at what tide level? Networks and ground come from drainpath_net.mjs, city records from NYC Open Data
(2w2g-fk3i catch basins, 8rjn-kpsh outfalls), observed onsets from inputs.json (T-0 fits).
  drain onset (nothing fitted) = over all grates whose pipes end in an ungated tidal outfall, the lowest of
      max(grate rim, highest ground between grate and sensor, highest pipe invert on the way to the outfall);
  ceiling = the Inwood peak minus the sensor's ground; "fill" = an orifice-law bucket fed by those grates over the gauge record
      (grate and pipe losses, each grate with its own pipe path, level pool, no overland travel: on the high side).
The pipes are FloodSim's estimate: the city publishes no pipes, so this tests the model's path, not the real one.
  python benchmarks/tidal/pathcheck/drainpath.py <folder of drainpath_net.mjs> <folder of gauge records>
"""
import csv, heapq, json, math, os, sys, datetime as dt
import numpy as np
from pyproj import Transformer
D, GA = sys.argv[1:3]; here = os.path.dirname(os.path.abspath(__file__)); IN = .0254; fw = Transformer.from_crs('EPSG:4326', 'EPSG:32618', always_xy=True)
src = open(os.path.join(here, 'pathcheck.py'), encoding='utf-8').read(); exec(src[src.index('def spill'):src.index('rows, report')])
INP = {r['sensor']: r for r in json.load(open(os.path.join(here, 'inputs.json')))['rows']}
SITES = dict(beach84=['Q - Beach 84 St', 'Q - Beach 84 St (2)'], arverne=['Q - Beach Chn Dr/ Beach 59th St'], edgemere=['Q - Beach 35 St/Beach Channel Dr', 'Q - Beach Channel Dr/Beach 38th St'], broadchannel=['Q - Church Rd/E 6th Rd'])
def gauge(f, a, b):
    v = json.load(open(os.path.join(GA, f)))['value']['timeSeries'][0]['values'][0]['value']; q = sorted((dt.datetime.fromisoformat(x['dateTime']).timestamp(), float(x['value']) * .3048) for x in v if float(x['value']) > -900)
    A, B = (dt.datetime.fromisoformat(x + '+00:00').timestamp() for x in (a, b)); return np.array([x for x in q if A <= x[0] <= B])
TIDE = {'14 Nov 2024': gauge('01311850_20241031_20241130.json', '2024-11-14T05:00', '2024-11-14T18:00'), '19 Apr 2026': gauge('01311850_20260403_20260503.json', '2026-04-18T18:00', '2026-04-19T07:00')}
Co, Ai, nP = .6, .2, .013; out = dict(peaks_m={k: round(float(v[:, 1].max()), 3) for k, v in TIDE.items()}, low_m={k: round(float(v[:, 1].min()), 3) for k, v in TIDE.items()}, sensors=[], abandoned={}); print(out['peaks_m'], out['low_m'])
for key, names in SITES.items():
    M = json.load(open(f'{D}/{key}.meta.json')); W, H = M['nx'], M['ny']; rd = lambda n, t: np.fromfile(f'{D}/{key}.{n}', t).reshape(H, W); z, bld, water = rd('z.f32', '<f4'), rd('bld.u8', 'u1') > 0, rd('water.u8', 'u1') > 0
    ij = lambda lo, la: (lambda x, y: (int(M['y1'] - y), int(x - M['x0'])))(*fw.transform(lo, la)); inside = lambda j, i: 0 <= j < H and 0 <= i < W
    NET = {k: json.load(open(f'{D}/{key}.{k}.json')) for k in ('est', 'city')}; TR = {}
    for k, N in NET.items():
        down = {p['from']: p for p in N['pipes']}; T = []
        for g in N['inlets']:
            if not g['grates']: continue
            i, L, hi, lo, Dm, K, m = g['node'], 0, -9, 99, 9, 0, 0
            while i in down and m < 500:
                p = down[i]; a, b = N['nodes'][i]['invert'] + p['inOffset'], N['nodes'][p['to']]['invert'] + p['outOffset']; hi, lo = max(hi, a, b), min(lo, a, b); L += p['L']; Dm = min(Dm, p['D']); K += p['L'] * (nP / (.3117 * p['D'] ** (8 / 3))) ** 2; i = p['to']; m += 1
            o = N['nodes'][i]; oj, oi = int(o['p'][1]), int(o['p'][0]); T.append(dict(cell=g['fineCell'], grates=g['grates'], node=N['nodes'][g['node']]['name'], rim=float(z.flat[g['fineCell']]), pipes=m, path_m=round(L), sill=round(hi, 2), lowest_invert=round(lo, 2), D=Dm, K=K, out=o['name'], tidal=bool(o.get('toStream')) and not o.get('gated') and not o.get('offsite'), gated=bool(o.get('gated')), offsite=bool(o.get('offsite')),
                out_cell_z=round(float(z[oj, oi]), 2) if inside(oj, oi) else None, out_on_water=bool(inside(oj, oi) and water[oj, oi])))
        TR[k] = T
    CB, OF = json.load(open(f'{D}/{key}.basins.json')), json.load(open(f'{D}/{key}.outfalls.json')); P = lambda r: ij(*r['the_geom']['coordinates'])
    # mapped outfalls the city calls abandoned: does the builder still hang a street node on one?
    ab = [r for r in OF if r['outfall_ty'] == 'ABND']; live = [r for r in OF if r['outfall_ty'] in ('MS4', 'HIGHWAY', 'GENERAL')]
    real = [n for n in NET['city']['nodes'] if n.get('realOutfall') or n.get('shoreOutfall')]; out['abandoned'][key] = dict(abandoned=len(ab), all=len(OF))
    for nm in names:
        r0 = INP[nm]; sj, si = ij(r0['lon'], r0['lat']); gnd = float(z[sj, si]); seed = np.zeros((H, W), bool); seed[sj, si] = True; S, _ = spill(np.where(bld, 99, z), ~bld | seed, seed, True)
        low1 = lambda j, i: float(np.min(np.where(bld, 99, z)[max(0, j - 1):j + 2, max(0, i - 1):i + 2])); dist = lambda j, i: math.hypot(j - sj, i - si)
        cb = sorted((dict(id=c['unitid'], m=round(dist(*P(c))), rim=round(low1(*P(c)), 3)) for c in CB if inside(*P(c)) and dist(*P(c)) < 150), key=lambda c: c['m'])
        of = sorted((dict(id=c['unitid'], type=c['outfall_ty'], size=c.get('of_size'), m=round(dist(*P(c))), to=c.get('receiving_')) for c in live), key=lambda c: c['m'])[:2]
        r = dict(box=key, sensor=nm, ground=round(gnd, 3), onset=r0['onset'], nearest_basin=cb[0] if cb else None, lowest_basin_60m=min((c for c in cb if c['m'] <= 60), key=lambda c: c['rim'], default=None), city_outfalls=of, ceiling_in={k: round((v - gnd) / IN, 1) for k, v in out['peaks_m'].items()}, net={})
        for k, T in TR.items():
            near = min(T, key=lambda t: dist(*divmod(t['cell'], W))); pub = lambda t: None if t is None else dict({q: t[q] for q in ('node', 'pipes', 'path_m', 'sill', 'lowest_invert', 'D', 'out', 'tidal', 'gated', 'offsite', 'out_cell_z', 'out_on_water', 'grates')}, m=round(dist(*divmod(t['cell'], W))), rim=round(t['rim'], 2), street_level=round(float(S.flat[t['cell']]), 3))
            lev = lambda t: max(float(S.flat[t['cell']]), t['sill']); tid = [t for t in T if t['tidal'] and math.isfinite(S.flat[t['cell']])]; b = min(tid, key=lambda t: (round(lev(t), 2), dist(*divmod(t['cell'], W))), default=None); q = dict(nearest=pub(near), best=pub(b)); r['net'][k] = q
            if b is None: continue
            q['drain_onset'] = round(lev(b), 3); q['seen_minus_drain_in'] = round((r0['onset'] - lev(b)) / IN, 1)
            v = np.sort(np.where(S <= 1.6, z, np.nan)[S <= 1.6]); LV = np.arange(gnd - .6, 1.6, .01)
            V = np.array([float(np.clip(l - z[S <= l], 0, None).sum()) for l in LV]); V = np.maximum.accumulate(V); base = float(z[S <= gnd + .01].min()); fl = {}
            for d, TT in TIDE.items():
                vol = 0.; peak = -9; G = [t for t in tid if lev(t) < out['peaks_m'][d]]; first = None
                for (t0, a), (t1, c) in zip(TT, TT[1:]):
                    n = max(1, int((t1 - t0) / 20)); h = (t1 - t0) / n
                    for s in range(n):
                        Ti = a + (c - a) * s / n; l = max(base, float(np.interp(vol, V, LV))) if vol > 0 else base; Q = 0
                        for g in G:
                            x = Ti - max(l, g['rim'], g['sill']); Kt = 1 / (2 * 9.81 * (Co * Ai * g['grates']) ** 2) + g['K']
                            if x > 0: Q += math.sqrt(x / Kt)
                            elif l > max(Ti, g['rim']): Q -= math.sqrt((l - max(Ti, g['rim'])) / Kt)
                        lim = float(np.interp(Ti, LV, V)); nv = max(0, vol + Q * h); vol = min(nv, max(lim, vol)) if Q > 0 else nv; l = max(base, float(np.interp(vol, V, LV))) if vol > 0 else base; peak = max(peak, l)
                        if first is None and l > gnd + .025: first = Ti
                fl[d] = dict(depth_in=round(max(0, peak - gnd) / IN, 1), grates=len(G), tide_when_wet=None if first is None else round(first, 2))
            q['fill'] = fl
        out['sensors'].append(r); print('\n' + nm, 'ground', r['ground'], 'onset', r['onset'], 'ceiling', r['ceiling_in'], '\n  basin', r['nearest_basin'], 'lowest in 60 m', r['lowest_basin_60m'], '\n  city outfalls', of); [print('  ', k, json.dumps(v)) for k, v in r['net'].items()]
    # which abandoned outfalls the builder used
    for a in ab:
        j, i = P(a); n = min(real, key=lambda n: math.hypot(n['p'][1] - j, n['p'][0] - i), default=None); d = math.hypot(n['p'][1] - j, n['p'][0] - i) if n else None; other = min((math.hypot(P(c)[0] - j, P(c)[1] - i) for c in OF if c is not a and c['outfall_ty'] != 'ABND'), default=None)
        out['abandoned'][key].setdefault('list', []).append(dict(id=a['unitid'], nearest_built_outfall=n and n['name'], m=d and round(d), nearest_live_outfall_m=other and round(other)))
# why a live city outfall is or is not used: the builder needs a street node within 50 m of it and mask water within 30 m (src/drainage.js)
out['live_outfalls'] = {}
for key in SITES:
    M = json.load(open(f'{D}/{key}.meta.json')); W, H = M['nx'], M['ny']; z = np.fromfile(f'{D}/{key}.z.f32', '<f4').reshape(H, W); water = np.fromfile(f'{D}/{key}.water.u8', 'u1').reshape(H, W) > 0; wj, wi = np.nonzero(water); dj, di = np.nonzero(z <= .2)
    N = [n for n in json.load(open(f'{D}/{key}.city.json'))['nodes'] if not n.get('shoreOutfall') and not n.get('offsite')]; L = []
    for c in json.load(open(f'{D}/{key}.outfalls.json')):
        x, y = fw.transform(*c['the_geom']['coordinates']); i, j = x - M['x0'], M['y1'] - y
        if not (0 <= i < W and 0 <= j < H): continue
        near = min(math.hypot(n['p'][0] - i, n['p'][1] - j) for n in N); wa = float(np.hypot(wj + .5 - j, wi + .5 - i).min()); lz = float(np.hypot(dj + .5 - j, di + .5 - i).min()); L.append(dict(id=c['unitid'], type=c['outfall_ty'], size=c.get('of_size'), street_node_m=round(near), mask_water_m=round(wa), ground_under_0p2_m=round(lz), usable=near < 50 and wa <= 30))
    out['live_outfalls'][key] = L; print('\n' + key); [print('  ', q) for q in L]
# A6 step 2: the cheap ground test. Open-path sensors = observed onset not more than 5 in before the model-ground map onset; nothing is fitted,
# so the held-back half is simply read. Davenport Ct 2 shares Ct 1's point and is left out. Rule (A6): keep if that half improves by 1 in or more.
import random, itertools
OP = sorted((r for r in INP.values() if r.get('usable') and r.get('onset') and r['sensor'] != 'Q - Davenport Ct 2' and (r['map_model'] - r['onset']) / IN <= 5), key=lambda r: r['sensor']); ms = {r['sensor']: (abs(r['onset'] - r['map_model']) / IN, abs(r['onset'] - r['map_nyc2017']) / IN) for r in OP}
k = sorted(ms); random.Random(31).shuffle(k); h = len(k) // 2; med = lambda S, q: float(np.median([ms[s][q] for s in S])); gain = lambda S: med(S, 0) - med(S, 1); C = list(itertools.combinations(sorted(ms), len(k) - h))
out['ground_test'] = dict(n=len(k), first_half=k[:h], held_back=k[h:], miss_in={s: [round(v, 1) for v in ms[s]] for s in sorted(ms)}, held_back_model_in=round(med(k[h:], 0), 2), held_back_city_in=round(med(k[h:], 1), 2), gain_in=round(gain(k[h:]), 2), first_half_gain_in=round(gain(k[:h]), 2), all_gain_in=round(gain(k), 2), share_of_held_back_halves_gaining_1in=round(float(np.mean([gain(c) >= 1 for c in C])), 2), halves=len(C), better_sensors=sum(a > b for a, b in ms.values()))
print('\nground test', json.dumps(out['ground_test'], indent=1))
json.dump(out, open(os.path.join(here, 'drainpath.json'), 'w'), indent=1); print('\nabandoned', json.dumps(out['abandoned']))
