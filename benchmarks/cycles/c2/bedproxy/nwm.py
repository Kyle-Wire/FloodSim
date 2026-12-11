# NWM v3.0 retrospective (NOAA, open on AWS: s3://noaa-nwm-retrospective-3-0-pds, CONUS/zarr/chrtout.zarr), anonymous HTTPS.
# Hourly streamflow 1979-02-01 .. 2023-02-01, chunks of 672 h x 30000 reaches.
#   py -3 nwm.py mean   -> .cache/nwm-mean.json: mean flow per gauge COMID from every 6th time chunk (an even sample across the record)
#   py -3 nwm.py day    -> .cache/nwm-day.json: daily mean (UTC day) on each flight date in .cache/flight.json
import json, os, sys, numpy as np, requests, numcodecs, datetime, concurrent.futures as cf
HERE = os.path.dirname(os.path.abspath(__file__)); C = os.path.join(HERE, '.cache'); U = 'https://noaa-nwm-retrospective-3-0-pds.s3.amazonaws.com/CONUS/zarr/chrtout.zarr'
P = os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects'); S = requests.Session(); Z = numcodecs.Zstd()
def get(u):
    for k in range(5):
        try:
            r = S.get(u, timeout=120)
            if r.status_code == 200: return r.content
        except Exception: pass
    raise RuntimeError(u)
def arr(name, meta):
    a = json.loads(get(f'{U}/{name}/.zarray')); return a
fid_f = os.path.join(C, 'nwm-fid.npy')
if not os.path.exists(fid_f):
    a = json.loads(get(f'{U}/feature_id/.zarray')); n = a['shape'][0]; c = a['chunks'][0]; dec = numcodecs.get_codec(a['compressor'])
    fid = np.concatenate([np.frombuffer(dec.decode(get(f'{U}/feature_id/{i}')), a['dtype']) for i in range((n + c - 1) // c)])[:n]; np.save(fid_f, fid)
fid = np.load(fid_f); A = json.loads(get(f'{U}/streamflow/.zarray')); NT, NF = A['shape']; CT, CF = A['chunks']; dec = numcodecs.get_codec(A['compressor'])
sites = json.load(open(os.path.join(HERE, '..', '..', '..', 'rating', 'bed3', 'dev.json')))['sites']; col = {}
for s in sites:
    cm = json.load(open(os.path.join(P, f"RT-3 {s['id']} A", 'rt1.json'), encoding='utf-8'))['comid']; k = np.nonzero(fid == cm)[0]; col[s['id']] = (cm, int(k[0]) if len(k) else None)
miss = [s for s, (c, k) in col.items() if k is None]; print('COMIDs not in NWM:', miss, flush=True)
def block(ti, fj):
    b = np.frombuffer(dec.decode(get(f'{U}/streamflow/{ti}.{fj}')), A['dtype']).reshape(CT, CF).astype('f8'); b[b == A['fill_value']] = np.nan; return b * 0.01
T0 = datetime.datetime(1979, 2, 1, 1)
if sys.argv[1] == 'mean':
    groups = {}
    for s, (c, k) in col.items():
        if k is not None: groups.setdefault(k // CF, []).append((s, k % CF))
    tis = list(range(0, (NT + CT - 1) // CT, 6)); acc = {s: [] for s in col}
    def job(a): ti, fj = a; b = block(ti, fj); return [(s, np.nanmean(b[:, j]), np.isfinite(b[:, j]).sum()) for s, j in groups[fj]]
    jobs = [(ti, fj) for fj in groups for ti in tis]; done = 0
    with cf.ThreadPoolExecutor(12) as ex:
        for res in ex.map(job, jobs):
            for s, m, n in res: acc[s].append((m, n))
            done += 1
            if done % 100 == 0: print(f'{done}/{len(jobs)} chunks', flush=True)
    out = {s: {'comid': col[s][0], 'qMeanNWM': (sum(m * n for m, n in v if n) / sum(n for m, n in v if n)) if v else None, 'hours': int(sum(n for m, n in v)), 'chunks': len(v)} for s, v in acc.items()}
    json.dump(out, open(os.path.join(C, 'nwm-mean.json'), 'w'), indent=1); print(out)
else:
    # flight day (exact, from the lidar GPS times) or, where only the collection window is known, the median of the daily means
    # over the window; .cache/geo.json from geo.py
    G = json.load(open(os.path.join(C, 'geo.json'))); out = {}; END = T0 + datetime.timedelta(hours=NT)
    for s, g in G.items():
        c, k = col[s]; exact = g.get('lidar_date'); win = g.get('lidar_window')
        if not (exact or win): out[s] = {'q': None, 'why': 'no lidar date'}; continue
        a, b = (exact, exact) if exact else win.split('..'); a, b = datetime.datetime.fromisoformat(a), datetime.datetime.fromisoformat(b)
        if b + datetime.timedelta(days=1) > END or a < T0: out[s] = {'q': None, 'from': a.date().isoformat(), 'to': b.date().isoformat(), 'why': f'outside the NWM v3.0 retrospective ({T0.date()} .. {END.date()})'}; continue
        h0 = int((a - T0).total_seconds() // 3600) + 1; h1 = int((b - T0).total_seconds() // 3600) + 25; v = []
        for ti in range(h0 // CT, (h1 - 1) // CT + 1):
            bl = block(ti, k // CF)[:, k % CF]; t = np.arange(ti * CT, ti * CT + CT); m = (t >= h0) & (t < h1); v += list(bl[m])
        v = np.array(v); dm = np.nanmean(v[: len(v) // 24 * 24].reshape(-1, 24), 1)
        out[s] = {'q': float(np.median(dm)), 'from': a.date().isoformat(), 'to': b.date().isoformat(), 'days': len(dm), 'how': 'daily mean on the flight day' if exact else f'median of {len(dm)} daily means over the collection window'}
    json.dump(out, open(os.path.join(C, 'nwm-day.json'), 'w'), indent=1); print(json.dumps(out, indent=1))
