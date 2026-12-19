# FloodSim/EXP-2026-146 T0 (CPU, no GPU, no scoring): at the 4 Northeast gauges, the 3DEP lidar project and flight dates at the
# gauge, the DEM channel low within 30 m of the gauge on the stream line, and, for the gauges released for it, the USGS IV stage
# and flow during the flight and the USGS channel survey. Reuses benchmarks/cycles/c2/bedproxy/geo.py's own functions (sliced from
# its source, unchanged): the 3DEP ImageServer exportImage the projects are built from (src/ingest.js request), the NLDI stem
# snap, the served-DEM -> WESM work unit match, and the EPT lidar points' GPS times at the gauge.
#   python flightdepth146.py [--levels site,site,...]    (sites not listed in --levels get no stage, flow or survey: held)
import json, os, sys, math, io, time, hashlib, datetime, statistics as st
import numpy as np, requests, pandas as pd
from pyproj import Transformer
from scipy.ndimage import distance_transform_edt, minimum_filter, gaussian_filter1d, uniform_filter
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
HERE = os.path.dirname(os.path.abspath(__file__)); C = os.path.join(HERE, '.cache'); ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..', '..'))
P = os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects'); FT = 0.3048; S = requests.Session(); S.headers['User-Agent'] = 'floodsim-bench'
NLDI = 'https://api.water.usgs.gov/nldi/linked-data'; DEP = 'https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer'
WIN = 300  # half-size of the lidar window (m) around the gauge (geo.py used 700; 30 m is all that is read here)
os.makedirs(C, exist_ok=True)
GEO = open(os.path.join(ROOT, 'benchmarks', 'cycles', 'c2', 'bedproxy', 'geo.py'), encoding='utf-8').read()
exec(GEO[GEO.index('def cached('):GEO.index('# surveyed bed')])  # cached, stem_lines, lidar_window, snap, planar
SRC = {'WESM.csv': 'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/metadata/WESM.csv',
       'resources.geojson': 'https://raw.githubusercontent.com/hobuinc/usgs-lidar/master/boundaries/resources.geojson'}
for f, u in SRC.items():
    if not os.path.exists(os.path.join(C, f)): open(os.path.join(C, f), 'wb').write(cached(u, True))
exec(GEO[GEO.index('WESM = pd.read_csv('):GEO.index('NLCD = {')])  # WESM, RES, workunit, ept_points, gps_days

SITES = [('01467048', 'Pennypack Creek at Rhawn St, Philadelphia PA', 'DEV', 'RT-3 01467048 A area g100'),
         ('01480015', 'Red Clay Creek near Stanton DE', 'TEST (spent 19 Dec), diagnostic only', 'RT-3 01480015 A join tide area held'),
         ('01408029', 'Manasquan River near Allenwood NJ', 'TEST (spent 18 Dec), diagnostic only', 'RT-3 01408029 A'),
         ('01410784', 'Great Egg Harbor River near Sicklerville NJ', 'DEV', 'RT-3 01410784 A peaks rising area')]
LEV = set(sys.argv[sys.argv.index('--levels') + 1].split(',')) if '--levels' in sys.argv else set()
IV = 'https://waterservices.usgs.gov/nwis/iv/'; DV = 'https://waterservices.usgs.gov/nwis/dv/'; SITE = 'https://waterservices.usgs.gov/nwis/site/'
CHAN = 'https://api.waterdata.usgs.gov/ogcapi/v0/collections/channel-measurements/items'

def utc(t):  # adjusted standard GPS time (s) -> UTC
    return pd.to_datetime(datetime.datetime(1980, 1, 6)) + pd.to_timedelta(np.asarray(t) + 1e9 - 18, unit='s')
def nwis(url, site, p, a, b):
    j = json.loads(cached(url, params={'format': 'json', 'sites': site, 'parameterCd': p, 'startDT': a, 'endDT': b, 'siteStatus': 'all'}))
    out = []
    for ts in j['value']['timeSeries']:
        for blk in ts['values']:
            for v in blk['value']:
                try: x = float(v['value'])
                except Exception: continue
                if x > -999990: out.append((pd.Timestamp(v['dateTime']).tz_convert('UTC') if 'T' in v['dateTime'] and ('+' in v['dateTime'][10:] or v['dateTime'].endswith('Z') or '-' in v['dateTime'][10:]) else pd.Timestamp(v['dateTime']), x, v.get('qualifiers')))
    return out

out = {'experiment': 'FloodSim/EXP-2026-146', 'tier': 'T0', 'made': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'run_id': os.environ.get('SPARC_RUN_ID'),
       'levels_released_for': sorted(LEV), 'sources': {
    'dem': f'{DEP}/exportImage (3DEP 1 m bare earth, bilinear, the request src/ingest.js makes)',
    'dem_source_at_gauge': f'{DEP}/query + identify with lock-raster per 1 m catalog item (geo.py workunit())',
    'wesm': SRC['WESM.csv'], 'ept': SRC['resources.geojson'] + ' -> each cloud\'s ept.json / ept-hierarchy / ept-data (usgs-lidar-public)',
    'stream_line': f'{NLDI}/comid/<comid>/navigation/UM|DM/flowlines (2 km), snapped to the lidar channel (geo.py snap())',
    'iv': IV + ' (00065 gage height ft, 00060 discharge ft3/s)', 'dv': DV + ' (daily means, used where no IV)', 'site': SITE + ' (datum)',
    'channel_survey': CHAN + ' (USGS channel measurements: width, area, velocity; the field-measurement series HYDRoSWOT was compiled from)',
    'hydroswot_bulk': 'HYDRoSWOT bulk file (SWOT_ADCP_Dataset.txt) is not on THE-COW (the c2 cache path is empty); not downloaded here'}, 'sites': []}
for sid, name, bucket, proj in SITES:
    t0 = time.time(); rt1 = json.load(open(os.path.join(P, proj, 'rt1.json'), encoding='utf-8')); lon, lat = rt1['gauge']; zone = rt1['zone']; gx, gy = rt1['gaugeXY']
    o = {'site': sid, 'name': name, 'bucket': bucket, 'project': proj, 'gauge_lonlat': [lon, lat], 'gauge_utm': [round(gx, 1), round(gy, 1)], 'epsg': 32600 + zone, 'comid': rt1['comid']}
    lev = sid in LEV
    try:
        # lidar project and flight
        names, wu, nwu, how = workunit(lon, lat); o.update(dem_sources_1m=names, dem_served=how)
        if wu:
            o.update(lidar_project=wu['project'], lidar_workunit=wu['workunit'], wesm_collection=f"{pd.Timestamp(wu['start']).date()}..{pd.Timestamp(wu['end']).date()}", lidar_ql=wu['ql'], workunits_in_project=nwu)
            E = (wu['workunit'] and ept_points(wu['workunit'], lon, lat)) or ept_points(wu['project'], lon, lat); pt = Point(lon, lat)
            if not E:
                for nm, f in RESN.items():
                    if not shape(f['geometry']).contains(pt): continue
                    E2 = ept_points(nm, lon, lat); dd = gps_days(E2['t'], E2['adjusted']) if E2 else None
                    if dd and sum(v for k, v in dd.items() if pd.Timestamp(wu['start']) - pd.Timedelta(days=3) <= pd.Timestamp(k) <= pd.Timestamp(wu['end']) + pd.Timedelta(days=3)) >= 0.8 * sum(dd.values()):
                        E = E2; E['ept'] = nm + ' (name differs; dates inside the work-unit window)'; break
            if E:
                days = gps_days(E['t'], E['adjusted']); o.update(ept=E['ept'], ept_points_25m=E['n'], lidar_pts_per_m2=round(E['density'], 1), gps_time=E['adjusted'], flight_days_points=days)
                if days:
                    T = utc(E['t']); spans = {}
                    for d in days:
                        m = T.normalize() == pd.Timestamp(d); spans[d] = [str(T[m].min())[:19] + 'Z', str(T[m].max())[:19] + 'Z']
                    o['flight_utc_span_25m'] = spans; o['flight_date'] = max(days, key=days.get); o['flight_date_how'] = 'GPS times of the EPT lidar points within 25 m of the gauge'
                else: o['flight_date'] = None; o['flight_date_how'] = 'EPT points carry no usable adjusted GPS time: only the WESM collection window'
            else:
                o['ept'] = None; o['flight_date'] = None; o['flight_date_how'] = 'no published EPT cloud of this project at the gauge: only the WESM collection window'
                o['ept_clouds_at_gauge'] = sorted(nm for nm, f in RESN.items() if shape(f['geometry']).contains(pt))
        else: o['flight_date'] = None; o['flight_date_how'] = 'no 1 m catalog item at the gauge'
        # DEM channel low within 30 m of the gauge on the stream line
        cx, cy = round(gx), round(gy); x0, y1 = cx - WIN, cy + WIN; L = lidar_window(zone, cx, cy); tr = Transformer.from_crs(4326, 32600 + zone, always_xy=True); pix = lambda x, y: (x - x0, y1 - y)
        Pp = np.array([pix(*tr.transform(a, b)) for a, b in stem_lines(rt1['comid'])]); keep = (Pp[:, 0] > -50) & (Pp[:, 0] < 2 * WIN + 50) & (Pp[:, 1] > -50) & (Pp[:, 1] < 2 * WIN + 50)
        X, Y = snap(L, Pp[keep]); g = np.array(pix(gx, gy)); dist = np.hypot(X - g[0], Y - g[1]); ig = int(np.argmin(dist)); sL = np.r_[0, np.cumsum(np.hypot(np.diff(X), np.diff(Y)))]; near = np.abs(sL - sL[ig]) <= 30  # +-30 m along the stream line from its point nearest the gauge
        zl = L[np.clip(Y[near].round().astype(int), 0, 2 * WIN - 1), np.clip(X[near].round().astype(int), 0, 2 * WIN - 1)]
        lo3 = minimum_filter(np.where(np.isfinite(L), L, 1e9), 3)[np.clip(Y[near].round().astype(int), 0, 2 * WIN - 1), np.clip(X[near].round().astype(int), 0, 2 * WIN - 1)]
        k = int(np.nanargmin(zl)); o.update(dem_channel_low_m=round(float(np.nanmin(zl)), 3), dem_channel_low_3x3_m=round(float(lo3[lo3 < 1e8].min()), 3),
            dem_channel_low_at_utm=[round(x0 + float(X[near][k]), 1), round(y1 - float(Y[near][k]), 1)], dem_channel_low_how='min of the 1 m DEM on the snapped stream line, +-30 m along it from its point nearest the gauge (3x3: min over each point\'s 3 x 3 cells)',
            stream_points_30m=int(near.sum()), gauge_off_stream_m=round(float(dist[ig]), 1), project_lidarAtGauge_m=round(rt1['lidarAtGauge'], 3), project_lidarNearGauge_m=round(rt1['lidarNearGauge'], 3), vertical='m NAVD88')
        # stage, flow and channel survey (only for the gauges released for it)
        if not lev:
            o['stage_flow'] = o['channel_survey'] = None; o['held'] = 'stage, flow and survey not read: TEST gauge (spent), waiting on Kyle\'s own word'
        else:
            sj = cached(SITE, params={'format': 'rdb', 'sites': sid, 'siteOutput': 'expanded', 'siteStatus': 'all'}); hdr = [l for l in sj.splitlines() if l and not l.startswith('#')]
            row = dict(zip(hdr[0].split('\t'), hdr[2].split('\t'))); o['datum_site_service'] = {k: row.get(k) for k in ('alt_va', 'alt_datum_cd', 'alt_acy_va', 'alt_meth_cd')}
            o['datum_used_m_navd88'] = rt1['datum']; o['datum_acy_m'] = rt1['datumAcyM']; o['datum_how'] = 'rt1.json datum (gage height + datum = m NAVD88), as the project was built'
            fd = {}
            for d, (a, b) in (o.get('flight_utc_span_25m') or {}).items():
                A, B = pd.Timestamp(a[:-1]), pd.Timestamp(b[:-1]); ia, ib = (A - pd.Timedelta(hours=1)).strftime('%Y-%m-%dT%H:%MZ'), (B + pd.Timedelta(hours=1)).strftime('%Y-%m-%dT%H:%MZ')
                r = {'flight_utc': [a, b]}
                gh = nwis(IV, sid, '00065', ia, ib); q = nwis(IV, sid, '00060', ia, ib)
                if gh: v = [x for _, x, _ in gh]; r.update(stage_iv_m_navd88=round(rt1['datum'] + st.median(v) * FT, 3), stage_iv_range_m=[round(rt1['datum'] + min(v) * FT, 3), round(rt1['datum'] + max(v) * FT, 3)], gh_ft_median=st.median(v), n_gh=len(v), gh_qual=sorted({str(x) for _, _, x in gh}))
                if q: v = [x for _, x, _ in q]; r.update(flow_iv_m3s=round(st.median(v) * FT ** 3, 3), flow_iv_range_m3s=[round(min(v) * FT ** 3, 3), round(max(v) * FT ** 3, 3)], n_q=len(v), q_qual=sorted({str(x) for _, _, x in q}))
                if not gh or not q:
                    for p, key in (('00065', 'stage_dv_m_navd88'), ('00060', 'flow_dv_m3s')):
                        dv = nwis(DV, sid, p, d, d)
                        if dv: r[key] = round((rt1['datum'] + dv[0][1] * FT) if p == '00065' else dv[0][1] * FT ** 3, 3)
                r['window'] = 'IV within the flight span at the gauge +- 1 h (UTC)'
                if r.get('stage_iv_m_navd88') is not None: r['flight_day_depth_m'] = round(r['stage_iv_m_navd88'] - o['dem_channel_low_m'], 3)
                elif r.get('stage_dv_m_navd88') is not None: r['flight_day_depth_m_dv'] = round(r['stage_dv_m_navd88'] - o['dem_channel_low_m'], 3)
                fd[d] = r
            if not fd and o.get('wesm_collection'): fd['note'] = 'no flight day at the gauge: stage on the WESM window not taken (too wide to stand for the flight)'
            o['stage_flow'] = fd
            cj = json.loads(cached(CHAN, params={'monitoring_location_id': f'USGS-{sid}', 'f': 'json', 'limit': 10000})); rows = []
            for x in cj.get('features', []):
                p = x.get('properties', {}); rows.append({k: p.get(k) for k in ('time', 'measurement_type', 'channel_name', 'channel_flow', 'channel_flow_unit', 'channel_width', 'channel_width_unit', 'channel_area', 'channel_area_unit', 'channel_velocity', 'channel_velocity_unit', 'channel_location_distance', 'field_visit_id', 'measurement_number')})
            rows.sort(key=lambda r: r['time'] or '')
            o['channel_survey'] = {'n': len(rows), 'rows': rows, 'note': 'raw USGS channel measurements (feet units as published); no HYDRoSWOT bulk rows (file not on THE-COW)'}
    except Exception:
        import traceback; o['error'] = traceback.format_exc()[-800:]
    o['secs'] = round(time.time() - t0); out['sites'].append(o)
    print(f"[{len(out['sites'])}/4] {sid} {bucket}: project {o.get('lidar_project')} flight {o.get('flight_date')} ({o.get('wesm_collection')}) channel low {o.get('dem_channel_low_m')} m"
          + (f" | stage/flow {'given' if lev else 'held'}" ) + (f" | ERROR {o['error'][-200:]}" if 'error' in o else ''), flush=True)
json.dump(out, open(os.path.join(HERE, 'flightdepth146.json'), 'w', encoding='utf-8'), indent=1, default=str)
print('ALL_DONE')
