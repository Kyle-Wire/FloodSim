"""ERA5 hourly 10 m wind and mean sea-level pressure for a box and a date range, read by HTTP range requests from the
NSF NCAR ERA5 mirror on AWS (s3://nsf-ncar-era5, public). ERA5: Copernicus Climate Change Service (C3S), licence allows
commercial use with credit ("Contains modified Copernicus Climate Change Service information").
Writes <out>.bin: 4-byte header length, JSON header, float32 [var][time][lat][lon] (vars u10, v10, msl; lat ascending).
  python benchmarks/surge/regional/fetch-era5.py 2018-10-05T00 2018-10-11T23 -92 -80 24 33 out.bin
"""
import sys, json, struct, datetime as dt
import numpy as np, fsspec, h5py
t0, t1, lo0, lo1, la0, la1, out = sys.argv[1:8]; lo0, lo1, la0, la1 = map(float, (lo0, lo1, la0, la1))
T0 = dt.datetime.fromisoformat(t0); T1 = dt.datetime.fromisoformat(t1)
assert T0.month == T1.month and T0.year == T1.year, 'one month per call'
ym = T0.strftime('%Y%m'); last = (T0.replace(day=28) + dt.timedelta(days=4)).replace(day=1) - dt.timedelta(days=1)
URL = 'https://nsf-ncar-era5.s3.amazonaws.com/e5.oper.an.sfc/{ym}/e5.oper.an.sfc.{code}.ll025sc.{ym}0100_{ym}{d}23.nc'
VARS = [('u10', '128_165_10u', 'VAR_10U'), ('v10', '128_166_10v', 'VAR_10V'), ('msl', '128_151_msl', 'MSL')]
data = []; head = None
for name, code, key in VARS:
    f = fsspec.open(URL.format(ym=ym, code=code, d=last.strftime('%d')), block_size=2**20).open(); h = h5py.File(f, 'r')
    lat = h['latitude'][:]; lon = h['longitude'][:]; lon = np.where(lon > 180, lon - 360, lon)
    j = np.where((lat >= la0) & (lat <= la1))[0]; i = np.where((lon >= lo0) & (lon <= lo1))[0]
    k0 = int((T0 - T0.replace(day=1, hour=0)).total_seconds() // 3600); k1 = int((T1 - T0.replace(day=1, hour=0)).total_seconds() // 3600)
    a = h[key][k0:k1 + 1, j[0]:j[-1] + 1, i[0]:i[-1] + 1][:, ::-1, :].astype('<f4')
    data.append(a)
    head = dict(vars=[v[0] for v in VARS], t0=T0.strftime('%Y-%m-%dT%H:00Z'), nt=a.shape[0], dt_h=1, lat0=float(lat[j].min()), lon0=float(lon[i].min()), ny=a.shape[1], nx=a.shape[2], d=0.25,
                source='ECMWF ERA5 hourly single levels via NSF NCAR ds633.0 mirror (s3://nsf-ncar-era5), Copernicus C3S')
    print(name, a.shape, float(np.nanmin(a)), float(np.nanmax(a)))
hb = json.dumps(head).encode(); hb += b' ' * (-(len(hb) + 4) % 4)
open(out, 'wb').write(struct.pack('<I', len(hb)) + hb + np.stack(data).tobytes())
