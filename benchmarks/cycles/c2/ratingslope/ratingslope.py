# P10 step 3: rating slope and input checks at the 10 fast-loop DEV gauges, G3 runs. CPU only, no GPU, DEV only.
#  1 error against flow: model step level - measured level at each step flow (measured = straight fit of the field
#    measurements' stage on log2 Q, rt1.measurements as score.mjs reads them, over Q within a factor 2 of the step range,
#    widened to 4 and then to all if fewer than 4 measurements or under a 1.2x spread); slope of that error on log2 Q;
#    also the slope of score.mjs's own scored errors (e) on log2 Q where >= 3 with a spread
#  2 stage per doubling: model (fit over the 3 steps) and measured (the fit above), m per doubling, and their ratio
#  3 datum: rt1.datum (USGS Water Data API monitoring-location altitude, as benchmarks/rating/build.mjs) against the NWIS
#    site listing (alt_va, alt_datum_cd); gauge distance from the snapped stem; G3 level at the gauge cells (score) and
#    G3 maximum water surface (= highest step) on the stem at -60, 0, +60 m
#  4 drainage: USGS drainage area (rt1.areaKm2) against the NHDPlus basin of the gauge COMID and of the COMID at the model
#    inflow point (NLDI), and NHD flowlines joining the stem between them (NLDI UT minus UM)
#  5 Manning n: rebuilt as the G3 build sets it (src/terrain.js NLCD table, then n 0.035 wherever the bankfull footprint
#    had more); footprint = rt1.bankfull.W around the snapped stem (the build sizes it per station). Roads (0.016) are
#    not rebuilt. Channel = footprint within 300 m of the gauge; floodplain = G3 wet cells (max depth > 5 cm) outside it
import json, os, math, datetime, time, csv
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); DS = os.path.join(HERE, '..', 'downstream')
src = open(os.path.join(DS, 'downstream.py'), encoding='utf-8').read(); src = src[:src.index("if __name__")]
D = {'__file__': os.path.join(DS, 'downstream.py')}; exec(compile(src, 'downstream.py', 'exec'), D)
G = D['G']; cached = D['cached']; P = D['P']; FAST = D['FAST']; STEMS = D['STEMS']; grid = D['grid']; lidar = D['lidar']; snap = D['snap']; stem_lines = D['stem_lines']
Transformer = D['Transformer']; minimum_filter = D['minimum_filter']; distance_transform_edt = D['distance_transform_edt']; 
gsrc = open(os.path.join(DS, '..', 'bedproxy', 'geo.py'), encoding='utf-8').read(); exec(gsrc[gsrc.index('NLCD = {'):gsrc.index("NBI = 'https")], G); nlcd = G['nlcd']
LOG = r'C:\Users\kylew\sparc-live\logs\Flood--c2-ratingslope.log'; FT = 0.3048; NLDI = G['NLDI']
MANNING = {0: 0.045, 11: 0.035, 12: 0.035, 21: 0.040, 22: 0.045, 23: 0.050, 24: 0.050, 31: 0.030, 41: 0.120, 42: 0.120, 43: 0.120, 51: 0.070, 52: 0.070, 71: 0.045, 72: 0.045, 73: 0.045, 74: 0.045, 81: 0.040, 82: 0.040, 90: 0.100, 95: 0.070}
def say(m):
    line = f"{datetime.datetime.utcnow():%Y-%m-%dT%H:%M:%SZ}  {m}"; print(line, flush=True); open(LOG, 'a', encoding='utf-8').write(line + '\n')
def fit(x, y): x, y = np.asarray(x, float), np.asarray(y, float); b, a = np.polyfit(x, y, 1); return a, b
def basin_km2(comid):
    from pyproj import Geod
    j = json.loads(cached(f'{NLDI}/comid/{comid}/basin', params={'f': 'json'})); g = j['features'][0]['geometry']; geod = Geod(ellps='WGS84'); tot = 0
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    for poly in polys:
        for i, ring in enumerate(poly): lon, lat = zip(*ring); a, _ = geod.polygon_area_perimeter(lon, lat); tot += abs(a) * (1 if i == 0 else -1)
    return tot / 1e6

def one(s):
    sid = s['id']; d = os.path.join(P, f'C2 {sid} G3'); run = os.path.join(d, 'runs', s['G3run']); rt1 = json.load(open(os.path.join(P, f'RT-3 {sid} A', 'rt1.json'), encoding='utf-8'))
    sc = json.load(open(os.path.join(run, 'rt2-score.json'), encoding='utf-8')); o = dict(site=sid, state=s['state'], g3_error_m=s['G3'])
    lv = sorted((l['q'], l['z']) for l in sc['levels']); q = np.array([a for a, _ in lv]); z = np.array([b for _, b in lv])
    o['steps_m3s'] = [round(v, 2) for v in q]; o['step_span_x'] = round(q.max() / q.min(), 2)
    a_m, b_m = fit(np.log2(q), z); o['model_m_per_doubling'] = round(b_m, 3)
    M = [(m['q'], m['gh'] + rt1['datum']) for m in rt1['measurements'] if m.get('q', 0) > 0 and m.get('gh') is not None]
    for f_ in (2, 4, None):
        sel = [(a, b) for a, b in M if f_ is None or q.min() / f_ <= a <= q.max() * f_]
        if len(sel) >= 4 and max(a for a, _ in sel) / min(a for a, _ in sel) >= 1.2: break
    a_o, b_o = fit(np.log2([a for a, _ in sel]), [b for _, b in sel]); o['meas_m_per_doubling'] = round(b_o, 3); o['meas_n'] = len(sel); o['meas_q_range'] = [round(min(a for a, _ in sel), 2), round(max(a for a, _ in sel), 2)]
    o['meas_window'] = 'x2' if f_ == 2 else 'x4' if f_ == 4 else 'all'
    res = np.array([b for _, b in sel]) - (a_o + b_o * np.log2([a for a, _ in sel])); o['meas_fit_rmse_m'] = round(float(np.sqrt(np.mean(res ** 2))), 3)
    o['slope_ratio'] = round(b_m / b_o, 2) if b_o > 0 else None
    err = z - (a_o + b_o * np.log2(q)); o['step_errors_m'] = [round(v, 3) for v in err]
    o['err_per_doubling'] = round(fit(np.log2(q), err)[1], 3)
    o['err_shape'] = 'flat' if abs(o['err_per_doubling']) * math.log2(max(o['step_span_x'], 2)) < 0.10 else ('rising with flow' if o['err_per_doubling'] > 0 else 'falling with flow')
    E = [(x['q'], x['e']) for x in sc['measurements'] if x.get('e') is not None]
    if len(E) >= 3 and max(a for a, _ in E) / min(a for a, _ in E) >= 1.2: o['scored_err_per_doubling'] = round(fit(np.log2([a for a, _ in E]), [b for _, b in E])[1], 3)
    o['scored_n'] = len(E)
    # 3 datum and position
    o['datum_m'] = round(rt1['datum'], 3); o['datum_source'] = 'USGS Water Data API monitoring-location altitude (build.mjs)'; o['datum_acy_m'] = round(rt1.get('datumAcyM') or 0, 3)
    t = cached('https://waterservices.usgs.gov/nwis/site/', params={'format': 'rdb', 'sites': sid, 'siteOutput': 'expanded'}).splitlines()
    rows = [l.split('\t') for l in t if l and not l.startswith('#')]; h, v = rows[0], rows[2]; rec = dict(zip(h, v))
    o['nwis_alt_ft'] = rec.get('alt_va'); o['nwis_alt_datum'] = rec.get('alt_datum_cd'); o['nwis_drain_mi2'] = rec.get('drain_area_va')
    o['datum_diff_m'] = round(rt1['datum'] - float(rec['alt_va']) * FT, 3) if rec.get('alt_va') else None
    zone = rt1['zone']; tr = Transformer.from_crs(4326, 32600 + zone, always_xy=True)
    wse, xll, yll, cs = grid(run, 'max_wse'); dep, *_ = grid(run, 'max_depth'); ny, nx = wse.shape; x0, y1 = xll, yll + ny
    L = lidar(zone, x0, y1, nx, ny, f'{sid}-{int(x0)}-{int(y1)}-{nx}x{ny}'); pix = lambda x, y: (x - x0, y1 - y); gx, gy = rt1['gaugeXY']; g = np.array(pix(gx, gy))
    if sid in STEMS:
        Q = np.array([pix(*tr.transform(a, b)) for a, b in STEMS[sid]]); dd = np.r_[0, np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]; qq = np.arange(0, dd[-1], 1.0); X, Y = np.interp(qq, dd, Q[:, 0]), np.interp(qq, dd, Q[:, 1])
    else:
        Q = np.array([pix(*tr.transform(a, b)) for a, b in stem_lines(rt1['comid'])]); k = (Q[:, 0] > -50) & (Q[:, 0] < nx + 50) & (Q[:, 1] > -50) & (Q[:, 1] < ny + 50); X, Y = snap(L, Q[k])
    ins = (X >= 0) & (Y >= 0) & (X < nx) & (Y < ny); X, Y = X[ins], Y[ins]
    lo = minimum_filter(np.where(np.isfinite(L), L, 1e9), 7); zp = lo[Y.astype(int), X.astype(int)].astype(float); zp[zp > 1e8] = np.nan
    ig = int(np.argmin(np.hypot(X - g[0], Y - g[1]))); ch = np.arange(len(X)) - ig; mm = np.isfinite(zp)
    if np.polyfit(ch[mm], zp[mm], 1)[0] > 0: X, Y, zp = X[::-1], Y[::-1], zp[::-1]; ig = len(X) - 1 - ig; ch = np.arange(len(X)) - ig
    o['station_xy'] = [round(float(x0 + X[ig]), 2), round(float(y1 - Y[ig]), 2)]; o['gauge_off_stem_m'] = round(float(np.hypot(X[ig] - g[0], Y[ig] - g[1])), 1); o['gauge_off_nhd_line_m'] = round(float(rt1.get('gaugeOffLineM') or 0), 1)
    o['g3_level_gauge_cells_m'] = round(max(z), 3)
    # where the scored gauge cells sit on the stem (score.mjs reads the level there)
    gc = json.load(open(os.path.join(run, 'gauge_cells.json'), encoding='utf-8'))['gauges'][0]['cells']; used = [c for c in gc if c.get('used')]
    if used:
        cxy = np.array([pix(*tr.transform(c['lon'], c['lat'])) for c in used]); kk = [int(np.argmin(np.hypot(X - a, Y - b))) for a, b in cxy]
        o['gauge_cells_n'] = len(used); o['gauge_cells_stem_s_m'] = [int(np.min(ch[kk])), int(np.median(ch[kk])), int(np.max(ch[kk]))]
        o['gauge_cells_dist_m'] = [round(min(c['distM'] for c in used), 1), round(max(c['distM'] for c in used), 1)]
        # same record, the moment of the top step (median of wet cells = the scored top level): the median of only the cells
        # within 15 m of the gauge station along the stem, and of only the cells within 20 m of the gauge point
        g0 = json.load(open(os.path.join(run, 'gauge_cells.json'), encoding='utf-8'))['gauges'][0]; W_ = g0['wse']; idx = [gc.index(c) for c in used]
        s_of = dict(zip(idx, ch[kk])); best = None
        for row in W_:
            v = [row[i] for i in idx if row[i] is not None]
            if v and (best is None or abs(np.median(v) - max(z)) < best[0]): best = (abs(np.median(v) - max(z)), row)
        if best:
            row = best[1]; a1 = [row[i] for i in idx if row[i] is not None and abs(s_of[i]) <= 15]; a2 = [row[i] for i in idx if row[i] is not None and gc[i]['distM'] <= 20]
            o['level_cells_station15_m'] = round(float(np.median(a1)), 3) if a1 else None; o['level_cells_point20_m'] = round(float(np.median(a2)), 3) if a2 else None
            wd = [gc[i]['distM'] for i in idx if row[i] is not None]; o['wet_cells_at_top'] = len(wd); o['wet_cells_min_dist_m'] = round(min(wd), 1) if wd else None
            nb = sorted(used, key=lambda c: c['distM'])[:5]; o['ground_nearest5_cells_m'] = round(float(np.median([c['bed'] for c in nb])), 2)
            top = max(sc['levels'], key=lambda l: l['q']); o['scored_top_spread_m'] = top.get('spread'); o['scored_top_wet_cells'] = top.get('wetCells')
            o['station15_minus_scored_m'] = round(o['level_cells_station15_m'] - max(z), 3) if a1 else None
    def wat(c0):
        kk = [k for k in range(len(X)) if c0 - 5 <= ch[k] <= c0 + 5]
        if not kk: return None
        v = [wse[int(Y[k]) + dj, int(X[k]) + di] for k in kk for dj in (-2, 0, 2) for di in (-2, 0, 2) if 0 <= int(Y[k]) + dj < ny and 0 <= int(X[k]) + di < nx]
        v = [a for a in v if np.isfinite(a)]; return round(float(np.median(v)), 3) if v else None
    o['g3_wse_up60_m'], o['g3_wse_stem0_m'], o['g3_wse_dn60_m'] = wat(-60), wat(0), wat(60)
    o['g3_wse_fall_120m'] = round(o['g3_wse_up60_m'] - o['g3_wse_dn60_m'], 3) if o['g3_wse_up60_m'] is not None and o['g3_wse_dn60_m'] is not None else None
    o['gauge_cells_vs_stem0_m'] = round(o['g3_level_gauge_cells_m'] - o['g3_wse_stem0_m'], 3) if o['g3_wse_stem0_m'] is not None else None
    hiq = max(z); o['meas_level_at_top_step_m'] = round(float(a_o + b_o * math.log2(q.max())), 3)
    # 4 drainage
    o['area_usgs_km2'] = round(rt1['areaKm2'], 1); o['comid_gauge'] = rt1['comid']
    try: o['area_nhd_gauge_km2'] = round(basin_km2(rt1['comid']), 1)
    except Exception as e: o['area_why'] = repr(e)[:150]
    try:
        ia = rt1['inflowAt']; j = json.loads(cached(f'{NLDI}/comid/position', params={'coords': f'POINT({ia[0]} {ia[1]})', 'f': 'json'})); ci = j['features'][0]['properties']['comid']
        o['comid_inflow'] = ci; o['area_nhd_inflow_km2'] = round(basin_km2(ci), 1) if str(ci) != str(rt1['comid']) else o.get('area_nhd_gauge_km2')
        o['inflow_to_gauge_m'] = int(rt1.get('up') or 0) or None
        if str(ci) != str(rt1['comid']):
            um = json.loads(cached(f'{NLDI}/comid/{rt1["comid"]}/navigation/UM/flowlines', params={'distance': 10, 'f': 'json'})); ut = json.loads(cached(f'{NLDI}/comid/{rt1["comid"]}/navigation/UT/flowlines', params={'distance': 3, 'f': 'json'}))
            umset = {f['properties'].get('nhdplus_comid') for f in um['features']}
            # stem comids from the gauge up to the inflow comid
            chain = []; 
            for f in um['features']:
                chain.append(f['properties'].get('nhdplus_comid'))
                if str(chain[-1]) == str(ci): break
            tribs = [f for f in ut['features'] if f['properties'].get('nhdplus_comid') not in umset]
            o['stem_comids_between'] = len(chain); o['nhd_tributary_lines_3km'] = len(tribs)
        o['inflow_area_share'] = round(o['area_nhd_inflow_km2'] / o['area_nhd_gauge_km2'], 3) if o.get('area_nhd_inflow_km2') and o.get('area_nhd_gauge_km2') else None
        o['tributary_flag'] = int(o['inflow_area_share'] is not None and o['inflow_area_share'] < 0.95)
    except Exception as e: o['inflow_why'] = repr(e)[:150]
    # 5 Manning n (rebuilt)
    try:
        lc = nlcd(zone, round(gx), round(gy)); px = 2 * G['WIN'] / lc.shape[0]; cx0, cy1 = round(gx) - G['WIN'], round(gy) + G['WIN']
        nmap = np.vectorize(lambda c: MANNING.get(int(c), 0.045))(lc)
        def at(xp, yp):  # grid pixel -> nlcd n
            ex, ey = x0 + xp, y1 - yp; i, j = int((ex - cx0) / px), int((cy1 - ey) / px); return nmap[j, i] if 0 <= i < nmap.shape[1] and 0 <= j < nmap.shape[0] else np.nan
        Wbf = float(rt1['bankfull']['W']); s3 = np.abs(ch) <= 300; mk = np.ones((ny, nx), bool); mk[Y[s3].astype(int), X[s3].astype(int)] = False
        dist = distance_transform_edt(mk); near = dist <= 300; foot = dist <= max(Wbf / 2, 1.0)
        J, I = np.nonzero(near); vals = np.array([at(i, j) for i, j in zip(I[::3], J[::3])]); fo = foot[J[::3], I[::3]]; wet = np.nan_to_num(dep[J[::3], I[::3]]) > 0.05
        chan_lc = vals[fo]; chan_g3 = np.minimum(chan_lc, 0.035); fp = vals[(~fo) & wet]
        o.update(bankfull_W_m=round(Wbf, 1), n_channel_landcover_median=round(float(np.nanmedian(chan_lc)), 3), n_channel_g3_median=round(float(np.nanmedian(chan_g3)), 3),
                 n_floodplain_g3_median=round(float(np.nanmedian(fp)), 3) if len(fp) else None, floodplain_cells_sampled=int(len(fp)))
    except Exception as e: o['n_why'] = repr(e)[:200]
    o['level_curve'] = {'model': [[round(a, 2), round(b, 3)] for a, b in lv], 'measured_fit': [round(a_o, 3), round(b_o, 4)], 'measured_pts': [[round(a, 3), round(b, 3)] for a, b in sel]}
    return o

if __name__ == '__main__':
    say(f'c2 ratingslope (P10 step 3): 10 DEV gauges, CPU only, pid {os.getpid()}'); out = []
    for i, s in enumerate(FAST, 1):
        t0 = time.time()
        try: o = one(s)
        except Exception as ex:
            import traceback; o = dict(site=s['id'], state=s['state'], g3_error_m=s['G3'], error=traceback.format_exc()[-600:])
        out.append(o); json.dump(out, open(os.path.join(HERE, 'ratingslope.json'), 'w'), indent=1, default=float)
        say(f"[{i}/10] {s['id']} {s['state']} done in {time.time() - t0:.0f} s " + str({k: o.get(k) for k in ('model_m_per_doubling', 'meas_m_per_doubling', 'slope_ratio', 'err_per_doubling', 'datum_diff_m', 'gauge_off_stem_m', 'inflow_area_share', 'n_channel_g3_median', 'error')}))
    say('ALL_DONE'); say('rc=0')
