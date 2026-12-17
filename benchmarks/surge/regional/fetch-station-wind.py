"""Measured wind at Michael's bay stations for EXP-2026-421 (DEV): NOAA CO-OPS 6-min wind at the four core tide gauges
and ASOS hourly/special reports from NCEI's Integrated Surface Database on AWS (s3://noaa-global-hourly-pds, public, US
government data). Writes hourly vector means (samples within +-30 min of each hour) to
benchmarks/surge/data/michael-station-wind.json.
  python benchmarks/surge/regional/fetch-station-wind.py
"""
import json, math, urllib.request, csv, io, datetime as dt, pathlib
OUT = pathlib.Path(__file__).resolve().parents[1] / 'data' / 'michael-station-wind.json'
T0, T1 = dt.datetime(2018, 10, 8), dt.datetime(2018, 10, 11, 6)
COOPS = {'8727520': 'Cedar Key', '8728690': 'Apalachicola', '8729108': 'Panama City', '8729210': 'Panama City Beach'}
ISD = {'KPAM': ('74775013846', 'Tyndall AFB'), 'KECP': ('72073573805', 'NW Florida Beaches Intl'), 'KAAF': ('72220012832', 'Apalachicola airport')}
def get(url): return urllib.request.urlopen(url, timeout=60).read().decode()
def hourly(samples):
    out = {}
    h = T0
    while h <= T1:
        win = [(s, d) for t, s, d in samples if abs((t - h).total_seconds()) <= 1800]
        if win:
            # wind FROM direction d; velocity towards (d + 180)
            ue = sum(-s * math.sin(math.radians(d)) for s, d in win) / len(win)
            vn = sum(-s * math.cos(math.radians(d)) for s, d in win) / len(win)
            out[h.strftime('%Y-%m-%dT%H:00Z')] = dict(ue=round(ue, 3), vn=round(vn, 3), spd=round(sum(s for s, _ in win) / len(win), 3), n=len(win))
        h += dt.timedelta(hours=1)
    return out
st = {}
for sid, name in COOPS.items():
    d = json.loads(get(f'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=wind&station={sid}&begin_date=20181007&end_date=20181011&time_zone=gmt&units=metric&format=json&application=floodsim_bench'))
    m = d['metadata']; smp = []
    for r in d['data']:
        if r['s'] == '' or r['d'] == '': continue
        t = dt.datetime.fromisoformat(r['t'])
        # dead sensor: Panama City reads 0.0 m/s from 17:24Z at landfall (gust 45 m/s in the same record); no calm
        # occurs inside the storm, so zero speeds after 10 Oct 12Z are dropped (mechanical fix, logged in EXP-421)
        if float(r['s']) < 0.5 and t >= dt.datetime(2018, 10, 10, 12): continue
        smp.append((t, float(r['s']), float(r['d'])))
    st[sid] = dict(name=name, lat=float(m['lat']), lon=float(m['lon']), source='NOAA CO-OPS wind (6-min mean, pier sensor)', last=smp[-1][0].strftime('%Y-%m-%dT%H:%MZ'), hourly=hourly(smp))
for icao, (usaf, name) in ISD.items():
    rows = list(csv.DictReader(io.StringIO(get(f'https://noaa-global-hourly-pds.s3.amazonaws.com/2018/{usaf}.csv'))))
    smp = []; lat = lon = None
    for r in rows:
        t = dt.datetime.fromisoformat(r['DATE'])
        if not (T0 - dt.timedelta(hours=1) <= t <= T1 + dt.timedelta(hours=1)) or r['REPORT_TYPE'].strip() not in ('FM-15', 'FM-16'): continue
        d, qd, typ, s, qs = r['WND'].split(',')
        if d == '999' or s == '9999' or qs not in ('1', '5', 'A'): continue  # calm/variable or missing dropped
        if int(s) < 5 and t >= dt.datetime(2018, 10, 10, 12): continue
        smp.append((t, int(s) / 10, int(d))); lat, lon = float(r['LATITUDE']), float(r['LONGITUDE'])
    st[icao] = dict(name=name, lat=lat, lon=lon, source=f'NCEI ISD {usaf} (ASOS 2-min mean, METAR + specials)', last=smp[-1][0].strftime('%Y-%m-%dT%H:%MZ'), hourly=hourly(smp))
OUT.write_text(json.dumps(dict(made_by='fetch-station-wind.py (EXP-2026-421)', units='m/s, ue/vn = velocity east/north, spd = mean speed', stations=st), indent=0))
for k, v in st.items(): print(k, v['name'], v['lat'], v['lon'], len(v['hourly']), 'last', v['last'])
