"""BED-3 step 2: the measurement table. HYDRoSWOT (ScienceBase 57435ae5e4b07e28b660af55, CC0) rows at stream sites,
joined to drainage area, altitude, state and Q2 (median annual peak since water year 1990, >= 10 peaks; as BED-1) from
the cached USGS API, and to the Fenneman physiographic division (ScienceBase 631405bbd34e36012efa304e) that the Bieger
curves are grouped by. Held-out gauges (common.holdout_ids) are dropped as the file is read, before anything is counted.
Writes .cache/bed3/train.parquet-like CSV (train.csv) and dev.csv (the 23 DEV gauges, never trained on).
   python benchmarks/rating/bed3/build.py
"""
import struct
import numpy as np, pandas as pd
from shapely.geometry import Polygon, Point
from shapely.strtree import STRtree
from common import *

DIV = {'LAURENTIAN UPLAND': 'LUP', 'ATLANTIC PLAIN': 'APL', 'APPALACHIAN HIGHLANDS': 'AHI', 'INTERIOR PLAINS': 'IPL',
       'INTERIOR HIGHLANDS': 'IHI', 'ROCKY MOUNTAIN SYSTEM': 'RMS', 'INTERMONTANE PLATEAUS': 'IMP', 'PACIFIC MOUNTAIN SYSTEM': 'PMS'}


def read_physio():
    """Minimal shapefile (polygon) + dbf reader: [(Polygon, division code)]."""
    base = CACHE / 'physio' / 'physio'
    dbf = open(str(base) + '.dbf', 'rb').read()
    nrec, hlen, rlen = struct.unpack('<IHH', dbf[4:12])
    fields, o = [], 32
    while dbf[o] != 0x0D:
        name = dbf[o:o + 11].split(b'\0')[0].decode(); flen = dbf[o + 16]; fields.append((name, flen)); o += 32
    recs = []
    for i in range(nrec):
        r, p, d = dbf[hlen + i * rlen + 1: hlen + (i + 1) * rlen], 0, {}
        for name, flen in fields: d[name] = r[p:p + flen].decode('latin1').strip(); p += flen
        recs.append(d)
    shp = open(str(base) + '.shp', 'rb').read(); o, out, i = 100, [], 0
    while o < len(shp):
        _, clen = struct.unpack('>II', shp[o:o + 8]); body = shp[o + 8:o + 8 + 2 * clen]; o += 8 + 2 * clen
        st = struct.unpack('<i', body[:4])[0]
        if st == 5:
            nparts, npts = struct.unpack('<ii', body[36:44])
            parts = list(struct.unpack(f'<{nparts}i', body[44:44 + 4 * nparts])) + [npts]
            pts = np.frombuffer(body[44 + 4 * nparts: 44 + 4 * nparts + 16 * npts], dtype='<f8').reshape(-1, 2)
            code = DIV.get(recs[i].get('DIVISION', '').upper())
            for a, b in zip(parts[:-1], parts[1:]):
                if b - a >= 4 and code:
                    pg = Polygon(pts[a:b])
                    if not pg.is_valid: pg = pg.buffer(0)
                    out.append((pg, code))
        i += 1
    return out


def divisions(lon, lat):
    polys = read_physio(); tree = STRtree([p for p, _ in polys]); res = []
    for x, y in zip(lon, lat):
        if not (np.isfinite(x) and np.isfinite(y)): res.append('NA'); continue
        pt = Point(x, y); hit = [i for i in tree.query(pt) if polys[i][0].covers(pt)]
        res.append(polys[hit[0]][1] if hit else 'NA')
    return res


def site_meta():
    meta, q2 = {}, {}
    for f in sorted((CACHE / 'usgs').glob('state-*.json')):
        d = json.loads(f.read_text(encoding='utf8'))
        meta.update(d['locs'])
        for sid, pk in d['peaks'].items():
            v = [x for wy, x in pk if wy and int(wy) >= 1990 and np.isfinite(x) and x > 0]
            if len(v) >= 10: q2[sid] = float(np.median(v)) * CFS
    return meta, q2


def main():
    low_priority()
    hold = holdout_ids(); dev = {s['id']: s for s in dev_sites()}
    d = pd.read_csv(CACHE / 'hydroswot' / 'SWOT_ADCP_Dataset.txt', sep='\t', dtype={'site_no': str}, low_memory=False, encoding='latin1')
    d = d[~d.site_no.isin(hold)]                      # held-out gauges gone before anything is counted
    d = d[(d.site_tp_cd == 'ST') & (d.q_meas_qual_cd != 'EXCL') & (d.stream_wdth_va > 0) & (d.xsec_area_va > 0) & (d.q_va > 0)].copy()
    d['W'] = d.stream_wdth_va * FT; d['A'] = d.xsec_area_va * FT * FT; d['D'] = d.A / d.W; d['Q'] = d.q_va * CFS
    d['Dmax'] = np.where(d.max_depth_va > 0, d.max_depth_va * FT, np.nan)
    d['shape'] = d.Dmax / d.D
    d.loc[(d['shape'] < 1) | (d['shape'] > 6), 'shape'] = np.nan
    d = d[(d.W / d.D > 2) & (d.W / d.D < 2000)]
    d['year'] = pd.to_datetime(d.q_meas_dt, errors='coerce').dt.year
    meta, q2 = site_meta()
    d['state'] = d.site_no.map(lambda s: (meta.get(s) or {}).get('state'))
    am = d.site_no.map(lambda s: (meta.get(s) or {}).get('areaMi2'))
    d['areaKm2'] = np.where(d.drain_area_va > 0, d.drain_area_va, am).astype(float) * MI2
    alt = d.site_no.map(lambda s: (meta.get(s) or {}).get('altFt'))
    d['altM'] = np.where(np.isfinite(d.alt_va), d.alt_va, alt).astype(float) * FT
    d['Q2'] = d.site_no.map(q2)
    d['lat'] = d.dec_lat_va; d['lon'] = d.dec_long_va
    d['mat'] = d.chan_mat_cd.fillna('UNSP')
    d = d[(d.areaKm2 > 0) & (d.Q2 > 0) & d.state.notna()]
    sites = d.drop_duplicates('site_no')[['site_no', 'lon', 'lat']]
    sites['div'] = divisions(sites.lon.values, sites.lat.values)
    d = d.merge(sites[['site_no', 'div']], on='site_no')
    cols = ['site_no', 'state', 'div', 'lat', 'lon', 'altM', 'areaKm2', 'Q2', 'Q', 'W', 'D', 'Dmax', 'shape', 'mat', 'year']
    tr, dv = d[~d.site_no.isin(dev)][cols], d[d.site_no.isin(dev)][cols]
    tr.to_csv(CACHE / 'train.csv', index=False); dv.to_csv(CACHE / 'dev-hydroswot.csv', index=False)
    log(f'[2/6] table: {len(tr)} training measurements at {tr.site_no.nunique()} gauges in {tr.state.nunique()} states '
        f'({tr["shape"].notna().sum()} with max depth); DEV rows in HYDRoSWOT: {len(dv)} at {dv.site_no.nunique()} gauges; '
        f'divisions: {tr.drop_duplicates("site_no")["div"].value_counts().to_dict()}')


if __name__ == '__main__':
    main()
