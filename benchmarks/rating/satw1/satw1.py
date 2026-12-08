"""SAT-W1 (PROTOCOL.md): wetted width from Sentinel-2 and JRC water masks at the 23 DEV gauges, against HYDRoSWOT's
measured widths and BED-3. CPU only, low priority. Logs to SPARC Live Flood--satw1.log.

    python benchmarks/rating/satw1/satw1.py fetch      per site: daily flow, flowline, JRC and Sentinel-2 widths (cached)
    python benchmarks/rating/satw1/satw1.py score      fits, predictions, BED-3, errors, chart -> results/<time>/
"""
import sys, os, json, math, time
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'bed3'))
os.environ.setdefault('BED3_LOG', r'C:\Users\kylew\sparc-live\logs\Flood--satw1.log')
import common
from common import get_json, get_all, log, low_priority, CFS, RATING
import numpy as np, pandas as pd

OUT = RATING / '.cache' / 'satw1'; OUT.mkdir(parents=True, exist_ok=True)
STAC = 'https://planetarycomputer.microsoft.com/api/stac/v1'
OGC = 'https://api.waterdata.usgs.gov/ogcapi/v0/collections'
NDATES, HALF, OFFS = 20, 150.0, (-100, -50, 0, 50, 100)


def sites():
    rows = []
    for f in ('rt2/candidates.json', 'rt3/candidates.json'):
        rows += json.loads((RATING / f).read_text(encoding='utf8'))['rows']
    out = []
    for s in common.dev_sites():
        c = next((r for r in rows if r['id'] == 'USGS-' + s['id']), None)
        out.append({'id': s['id'], 'state': s['state'], 'areaKm2': s['areaKm2'], 'lat': c['lat'], 'lon': c['lon'],
                    'altM': c['altitudeFt'] * 0.3048 if c.get('altitudeFt') is not None else float('nan'), 'q2': c['q2'] * CFS})
    return out


# ---------- flow ----------
def daily_flow(sid):
    f = OUT / f'flow-{sid}.json'
    if f.exists(): return json.loads(f.read_text())
    url = (f'{OGC}/daily/items?f=json&monitoring_location_id=USGS-{sid}&parameter_code=00060&statistic_id=00003'
           f'&time=2017-01-01T00:00:00Z/2025-12-31T00:00:00Z&limit=10000&properties=time,value')
    q = {}
    for ft in get_all(url):
        p = ft['properties']
        try: v = float(p['value'])
        except (TypeError, ValueError): continue
        q[p['time'][:10]] = v * CFS
    f.write_text(json.dumps(q)); return q


# ---------- flowline direction ----------
def flowline(sid):
    f = OUT / f'flowline-{sid}.json'
    if f.exists(): return json.loads(f.read_text())
    pts = []
    for nav in ('UM', 'DM'):
        try:
            d = get_json(f'https://api.water.usgs.gov/nldi/linked-data/nwissite/USGS-{sid}/navigation/{nav}/flowlines?distance=2')
            for ft in d.get('features', []):
                g = ft['geometry']; cs = g['coordinates'] if g['type'] == 'LineString' else [p for l in g['coordinates'] for p in l]
                pts.append(cs)
        except Exception as e:
            log(f'  {sid}: NLDI {nav} flowlines failed: {e}')
    f.write_text(json.dumps(pts)); return pts


def local_frame(lines, lon, lat, to_xy):
    """Nearest flowline point to the gauge and the unit direction there (in the image CRS): from the points within 150 m."""
    P = np.array([to_xy(p[0], p[1]) for l in lines for p in l]) if lines else np.zeros((0, 2))
    g = np.array(to_xy(lon, lat))
    if len(P) < 2: return g, None
    d = np.hypot(*(P - g).T); c = P[np.argmin(d)]
    near = P[np.hypot(*(P - c).T) < 150]
    if len(near) < 2: return c, None
    u, s, vt = np.linalg.svd(near - near.mean(0)); return c, vt[0] / np.linalg.norm(vt[0])


# ---------- raster helpers ----------
def read_window(href, crs_xy, half_m, out_res=None):
    import rasterio
    from rasterio.windows import from_bounds
    with rasterio.open(href) as ds:
        x, y = crs_xy
        w = from_bounds(x - half_m, y - half_m, x + half_m, y + half_m, ds.transform).round_offsets().round_lengths()
        a = ds.read(1, window=w, boundless=True, fill_value=0).astype('float32')
        return a, ds.window_transform(w), ds.crs


def sample(a, tr, xs, ys):
    """Bilinear sample of grid a (affine tr, north-up) at map points."""
    c = (xs - tr.c) / tr.a - 0.5; r = (ys - tr.f) / tr.e - 0.5
    c0 = np.floor(c).astype(int); r0 = np.floor(r).astype(int); fc = c - c0; fr = r - r0
    def at(rr, cc):
        ok = (rr >= 0) & (cc >= 0) & (rr < a.shape[0]) & (cc < a.shape[1])
        v = np.full(rr.shape, np.nan, 'float32'); v[ok] = a[rr[ok], cc[ok]]; return v
    return (at(r0, c0) * (1 - fc) * (1 - fr) + at(r0, c0 + 1) * fc * (1 - fr) + at(r0 + 1, c0) * (1 - fc) * fr + at(r0 + 1, c0 + 1) * fc * fr)


def widths(frac, tr, centre, u, thr=0.1):
    """Wetted width on 5 transects across direction u: water fraction summed over the run connected to the flowline."""
    n = np.array([-u[1], u[0]]); s = np.arange(-HALF, HALF + 0.5, 1.0); out = []
    for o in OFFS:
        p0 = centre + o * u; xs = p0[0] + s * n[0]; ys = p0[1] + s * n[1]
        f = np.nan_to_num(sample(frac, tr, xs, ys), nan=0.0)
        k0 = int(np.argmin(np.abs(s))); lo = k0; hi = k0
        # the run: start at the flowline, or the water nearest it within 30 m
        if f[k0] < thr:
            cand = [k for k in range(len(s)) if f[k] >= thr and abs(s[k]) <= 30]
            if not cand: out.append(0.0); continue
            k0 = lo = hi = min(cand, key=lambda k: abs(s[k]))
        while lo > 0 and f[lo - 1] >= thr: lo -= 1
        while hi < len(s) - 1 and f[hi + 1] >= thr: hi += 1
        out.append(float(f[lo:hi + 1].sum()))
    return out


# ---------- per site ----------
def jrc_geo(site, lines, href):
    """JRC is in EPSG:4326: read a window, convert occurrence to a fraction and sample it on transects built in UTM."""
    import rasterio
    from rasterio.windows import from_bounds
    from pyproj import Transformer
    zone = int((site['lon'] + 180) // 6) + 1; utm = f'EPSG:{32600 + zone}'
    to = Transformer.from_crs('EPSG:4326', utm, always_xy=True); back = Transformer.from_crs(utm, 'EPSG:4326', always_xy=True)
    with rasterio.open(href) as ds:
        dl = 400 / 111000
        w = from_bounds(site['lon'] - dl * 1.5, site['lat'] - dl, site['lon'] + dl * 1.5, site['lat'] + dl, ds.transform).round_offsets().round_lengths()
        occ = ds.read(1, window=w, boundless=True, fill_value=0).astype('float32'); tr = ds.window_transform(w)
    occ[occ > 100] = 0
    centre, u = local_frame(lines, site['lon'], site['lat'], lambda x, y: to.transform(x, y))
    if u is None: return None
    out = []
    n = np.array([-u[1], u[0]]); s = np.arange(-HALF, HALF + 0.5, 1.0)
    for o in OFFS:
        p0 = centre + o * u; xs, ys = p0[0] + s * n[0], p0[1] + s * n[1]
        lon, lat = back.transform(xs, ys)
        f = np.nan_to_num(sample(occ / 100.0, tr, np.asarray(lon), np.asarray(lat)), nan=0.0)
        k0 = int(np.argmin(np.abs(s)))
        cand = [k for k in range(len(s)) if f[k] >= 0.1 and abs(s[k]) <= 30]
        if not cand: out.append(0.0); continue
        k0 = lo = hi = min(cand, key=lambda k: abs(s[k]))
        while lo > 0 and f[lo - 1] >= 0.1: lo -= 1
        while hi < len(s) - 1 and f[hi + 1] >= 0.1: hi += 1
        out.append(float(f[lo:hi + 1].sum()))
    return {'transects': out, 'W': float(np.median(out))}


def s2_items(site):
    f = OUT / f's2items-{site["id"]}.json'
    if f.exists(): return json.loads(f.read_text())
    import urllib.request
    body = {'collections': ['sentinel-2-l2a'], 'intersects': {'type': 'Point', 'coordinates': [site['lon'], site['lat']]},
            'datetime': '2017-01-01T00:00:00Z/2025-12-31T23:59:59Z', 'query': {'eo:cloud_cover': {'lt': 20}}, 'limit': 1000}
    items, url = [], f'{STAC}/search'
    while url:
        req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json'})
        for i in range(5):
            try:
                with urllib.request.urlopen(req, timeout=120) as r: d = json.loads(r.read()); break
            except Exception:
                if i == 4: raise
                time.sleep(10 * (i + 1))
        for it in d['features']:
            a = it['assets']
            items.append({'id': it['id'], 'date': it['properties']['datetime'][:10], 'cloud': it['properties'].get('eo:cloud_cover'),
                          'epsg': it['properties'].get('proj:epsg'), 'B03': a['B03']['href'], 'B08': a['B08']['href'], 'B11': a['B11']['href'], 'SCL': a['SCL']['href']})
        nxt = next((l for l in d.get('links', []) if l.get('rel') == 'next'), None)
        url, body = (nxt['href'], nxt.get('body', body)) if nxt else (None, None)
    f.write_text(json.dumps(items)); return items


def s2_date(site, it, lines):
    import planetary_computer as pc
    from pyproj import Transformer
    to = Transformer.from_crs('EPSG:4326', f"EPSG:{it['epsg']}", always_xy=True)
    g = to.transform(site['lon'], site['lat'])
    scl, trs, _ = read_window(pc.sign(it['SCL']), g, 320)
    # 0 no data, 1 saturated, 3 cloud shadow, 8-10 cloud/cirrus, 11 snow: reject the date if any inside 300 m
    cc, rr = np.meshgrid(np.arange(scl.shape[1]), np.arange(scl.shape[0]))
    xs = trs.c + (cc + .5) * trs.a; ys = trs.f + (rr + .5) * trs.e
    inside = np.hypot(xs - g[0], ys - g[1]) <= 300
    bad = np.isin(scl[inside], [0, 1, 3, 8, 9, 10, 11]).mean()
    if bad > 0: return {'date': it['date'], 'reject': f'SCL {bad:.0%} cloud/shadow/snow/no-data'}
    G, tr, _ = read_window(pc.sign(it['B03']), g, 400); N, _, _ = read_window(pc.sign(it['B08']), g, 400)
    S, tr20, _ = read_window(pc.sign(it['B11']), g, 400)
    ndwi = (G - N) / np.maximum(G + N, 1e-6)
    land = ndwi[ndwi < 0]; wat = ndwi[ndwi > 0.2]
    if len(land) < 50: return {'date': it['date'], 'reject': 'no land end member'}
    l0 = float(np.median(land)); w0 = float(np.median(wat)) if len(wat) >= 3 else 0.4
    frac = np.clip((ndwi - l0) / (w0 - l0), 0, 1)
    centre, u = local_frame(lines, site['lon'], site['lat'], lambda x, y: to.transform(x, y))
    if u is None: return {'date': it['date'], 'reject': 'no flowline direction'}
    wt = widths(frac, tr, centre, u)
    # MNDWI check at 20 m
    Gs = sample(G, tr, *np.meshgrid(tr20.c + (np.arange(S.shape[1]) + .5) * tr20.a, tr20.f + (np.arange(S.shape[0]) + .5) * tr20.e))
    mndwi = (Gs - S) / np.maximum(Gs + S, 1e-6)
    ml = mndwi[mndwi < 0]; mw = mndwi[mndwi > 0.2]
    mt = None
    if len(ml) >= 20:
        m0 = float(np.median(ml)); m1 = float(np.median(mw)) if len(mw) >= 3 else 0.4
        mt = widths(np.clip((mndwi - m0) / (m1 - m0), 0, 1).astype('float32'), tr20, centre, u)
    return {'date': it['date'], 'W': float(np.median(wt)), 'transects': wt, 'Wmndwi': float(np.median(mt)) if mt else None, 'ndwiWater': w0, 'ndwiLand': l0}


def fetch_site(site, k, n):
    f = OUT / f'site-{site["id"]}.json'
    if f.exists(): return json.loads(f.read_text())
    q = daily_flow(site['id']); lines = flowline(site['id'])
    res = {'id': site['id'], 'nFlowDays': len(q)}
    try: res['jrc'] = jrc_geo(site, lines, __import__('planetary_computer').sign(
        get_json(f"{STAC}/search?collections=jrc-gsw&intersects=" + json.dumps({'type': 'Point', 'coordinates': [site['lon'], site['lat']]}).replace(' ', ''))['features'][0]['assets']['occurrence']['href']))
    except Exception as e: res['jrc'] = {'error': str(e)[:200]}
    items = s2_items(site)
    by = {}
    for it in items:  # one item per date (the least cloudy tile)
        if it['date'] in q and (it['date'] not in by or (it['cloud'] or 99) < (by[it['date']]['cloud'] or 99)): by[it['date']] = it
    cand = sorted(by.values(), key=lambda it: q[it['date']])
    # evenly across the flow range: 20 targets on the flow-sorted list; for each, the nearest clear date (up to 4 tries)
    dates, rej, used = [], [], set()
    for t in range(NDATES):
        if not cand: break
        c0 = round(t * (len(cand) - 1) / max(1, NDATES - 1))
        for i in sorted(range(len(cand)), key=lambda i: abs(i - c0))[:4]:
            if i in used: continue
            used.add(i)
            try: r = s2_date(site, cand[i], lines)
            except Exception as e: r = {'date': cand[i]['date'], 'reject': 'read failed: ' + str(e)[:120]}
            r['Q'] = q[cand[i]['date']]
            if 'reject' in r: rej.append(r); continue
            dates.append(r); break
    res.update({'nItems': len(items), 'nCandidates': len(cand), 'dates': sorted(dates, key=lambda r: r['date']), 'rejected': len(rej),
                'rejectWhy': pd.Series([r['reject'].split(':')[0] for r in rej]).value_counts().to_dict() if rej else {}})
    f.write_text(json.dumps(res))
    log(f'[{k}/{n}] {site["id"]} {site["state"]}: {len(dates)} clear dates of {len(cand)} candidates ({len(items)} scenes); '
        f'JRC W {res["jrc"].get("W") if isinstance(res["jrc"], dict) else None}')
    return res


def fetch():
    low_priority(); S = sites(); log(f'SAT-W1 fetch: {len(S)} DEV sites (CPU only)')
    for k, s in enumerate(S, 1):
        log(f'[{k}/{len(S)}] job {k} of {len(S)}: {s["id"]} {s["state"]}')
        t0 = time.time()
        try: fetch_site(s, k, len(S))
        except Exception as e: log(f'[{k}/{len(S)}] {s["id"]} FAILED: {str(e)[:200]}')
        log(f'[{k}/{len(S)}] job {k} done in {round(time.time() - t0)} s')
    log('SAT-W1 fetch: done')




# ---------- score ----------
def score():
    import subprocess
    S = {s['id']: s for s in sites()}
    hs = pd.read_csv(RATING / '.cache' / 'bed3' / 'dev-hydroswot.csv', dtype={'site_no': str})
    hs = hs[hs.site_no.isin(S) & (hs.W > 0) & (hs.Q > 0)].copy()
    # BED-3 at each measurement's flow (the L variant's inputs: the gauge's area, Q2, place, altitude)
    inp = [{'areaKm2': S[r.site_no]['areaKm2'], 'q2': S[r.site_no]['q2'], 'q': r.Q, 'lat': S[r.site_no]['lat'], 'lon': S[r.site_no]['lon'],
            'alt': S[r.site_no]['altM'] if math.isfinite(S[r.site_no]['altM']) else None} for r in hs.itertuples()]
    fi, fo = OUT / 'bed3-in.json', OUT / 'bed3-out.json'; fi.write_text(json.dumps(inp))
    subprocess.run(['node', str(HERE / 'bed3w.mjs'), str(fi), str(fo)], check=True, cwd=RATING.parent.parent)
    hs['W_bed3'] = [o['W'] for o in json.loads(fo.read_text())]
    fits, jrcW = {}, {}
    for sid in S:
        f = OUT / f'site-{sid}.json'
        if not f.exists(): continue
        r = json.loads(f.read_text())
        jrcW[sid] = (r.get('jrc') or {}).get('W')
        d = [x for x in r.get('dates', []) if x.get('W', 0) > 0 and x.get('Q', 0) > 0]
        fit = {'n': len(d), 'nDates': len(r.get('dates', [])), 'nZero': sum(1 for x in r.get('dates', []) if not x.get('W'))}
        if len(d) >= 5:
            lq, lw = np.log([x['Q'] for x in d]), np.log([x['W'] for x in d])
            b = float(np.clip(np.polyfit(lq, lw, 1)[0], 0, 1)) if np.ptp(lq) > 0 else 0.0
            a = float(np.mean(lw - b * lq)); fit.update({'a': a, 'b': b, 'medW': float(np.exp(np.median(lw)))})
        fits[sid] = fit
    hs['W_s2'] = [math.exp(fits[s]['a'] + fits[s]['b'] * math.log(q)) if s in fits and 'a' in fits[s] else np.nan for s, q in zip(hs.site_no, hs.Q)]
    hs['W_jrc'] = [jrcW.get(s) if jrcW.get(s) else np.nan for s in hs.site_no]
    for k in ('bed3', 's2', 'jrc'): hs['e_' + k] = np.log(hs['W_' + k] / hs.W)
    sc = hs[np.isfinite(hs.e_s2)]
    def med(df, k): return float(np.median(np.abs(df['e_' + k]))) if len(df) else None
    groups = {'all': sc, 'W<40m': sc[sc.W < 40], 'W>=40m': sc[sc.W >= 40]}
    res = {g: {'nMeas': len(df), 'nSites': int(df.site_no.nunique()), 'medAbsLn_s2': med(df, 's2'), 'medAbsLn_bed3': med(df, 'bed3'),
               'medAbsLn_jrc': med(df[np.isfinite(df.e_jrc)], 'jrc'), 'nJrc': int(np.isfinite(df.e_jrc).sum()),
               'pass': (med(df, 's2') < med(df, 'bed3')) if len(df) else None} for g, df in groups.items()}
    per = []
    for sid in S:
        df = hs[hs.site_no == sid]
        per.append({'id': sid, 'state': S[sid]['state'], 'nMeas': len(df), 'measW': float(df.W.median()) if len(df) else None, 'fit': fits.get(sid),
                    'jrcW': jrcW.get(sid), 'medAbsLn_s2': med(df[np.isfinite(df.e_s2)], 's2') if len(df) else None, 'medAbsLn_bed3': med(df, 'bed3') if len(df) else None,
                    'why': None if len(df) and sid in fits and 'a' in fits[sid] else ('no HYDRoSWOT measurement' if not len(df) else 'fewer than 5 dates with water')})
    stamp = time.strftime('%Y-%m-%d_%H%M%S', time.gmtime()); d = HERE / 'results' / stamp; d.mkdir(parents=True, exist_ok=True)
    out = {'made': stamp, 'rule': 'Sentinel-2 median |ln(W_pred/W_meas)| < BED-3 median on the same measurements (split < 40 m and >= 40 m)', 'groups': res, 'sites': per}
    (d / 'satw1.json').write_text(json.dumps(out, indent=1)); hs.to_csv(d / 'measurements.csv', index=False)
    chart(hs, per, d / 'satw1-widths.png', res)
    log(f'SAT-W1 score: ' + '; '.join(f"{g}: S2 {v['medAbsLn_s2'] and round(v['medAbsLn_s2'], 3)} vs BED-3 {v['medAbsLn_bed3'] and round(v['medAbsLn_bed3'], 3)} "
        f"(n {v['nMeas']} at {v['nSites']} sites) {'PASS' if v['pass'] else 'FAIL' if v['pass'] is not None else '-'}" for g, v in res.items()))
    print(json.dumps(res, indent=1)); print(d)


def chart(hs, per, file, res):
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(12, 5.2), dpi=150)
    lim = [1, 400]
    a1.plot(lim, lim, color='black', lw=0.7); a1.axvline(40, color='#999', lw=0.6, ls=':')
    a1.scatter(hs.W, hs.W_bed3, s=10, color='#e8710a', alpha=0.6, label='BED-3 (ungauged)')
    a1.scatter(hs.W, hs.W_s2, s=10, color='#1f6feb', alpha=0.6, label='Sentinel-2 W(Q) fit')
    ok = np.isfinite(hs.W_jrc)
    a1.scatter(hs.W[ok], hs.W_jrc[ok], s=10, color='#2da44e', alpha=0.5, marker='x', label='JRC occurrence (one W per site)')
    a1.set_xscale('log'); a1.set_yscale('log'); a1.set_xlim(lim); a1.set_ylim(lim)
    a1.set_xlabel('measured width, HYDRoSWOT (m)'); a1.set_ylabel('predicted width (m)'); a1.legend(fontsize=8, frameon=False)
    r = res['all']; a1.set_title(f"median |ln| S2 {r['medAbsLn_s2'] and round(r['medAbsLn_s2'], 2)} vs BED-3 {r['medAbsLn_bed3'] and round(r['medAbsLn_bed3'], 2)} ({r['nMeas']} meas.)", fontsize=9)
    p = [x for x in per if x['medAbsLn_bed3'] is not None]; p.sort(key=lambda x: x['measW'])
    x = np.arange(len(p))
    a2.bar(x - 0.2, [q['medAbsLn_s2'] if q['medAbsLn_s2'] is not None else 0 for q in p], 0.4, color='#1f6feb', label='Sentinel-2')
    a2.bar(x + 0.2, [q['medAbsLn_bed3'] for q in p], 0.4, color='#e8710a', label='BED-3')
    for xi, q in zip(x, p):
        if q['medAbsLn_s2'] is None: a2.text(xi - 0.2, 0.02, 'n/a', rotation=90, fontsize=6, ha='center')
    a2.set_xticks(x, [f"{q['id']}\n{q['measW']:.0f} m" for q in p], fontsize=6, rotation=90)
    a2.set_ylabel('median |ln(pred / measured)| per site'); a2.legend(fontsize=8, frameon=False); a2.set_title('per site, by measured width', fontsize=9)
    for a in (a1, a2): a.spines[['top', 'right']].set_visible(False)
    fig.tight_layout(); fig.savefig(file)


if __name__ == '__main__':
    {'fetch': fetch, 'score': score}[sys.argv[1]]()
