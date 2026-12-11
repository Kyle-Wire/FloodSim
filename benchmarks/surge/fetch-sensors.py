"""Hurricane Sandy (Oct 2012) peak storm-tide sensor table from USGS Open-File Report 2013-1043.

Source: McCallum, B.E., and others, 2013, Monitoring storm tide and flooding from Hurricane Sandy along the
Atlantic coast of the United States, October 2012: USGS Open-File Report 2013-1043, https://pubs.usgs.gov/of/2013/1043/
(public domain). Tables used:
  Table 3  peak storm tide at 165 USGS temporarily deployed sites (storm-tide sensors, rapid-deployment gauges, wave sensors)
  Table 4  peak storm tide at USGS permanent sites (real-time tide/stream gauges, tidal crest-stage gauges)
  Table 5  peak storm tide at NOAA permanent tide gauges (as printed in the report)

  py -3 -I benchmarks/surge/fetch-sensors.py <download dir>        # downloads, writes SOURCES.txt there, builds the json
  py -3 -I benchmarks/surge/fetch-sensors.py <download dir> --no-fetch

Writes benchmarks/surge/data/sandy-sensor-peaks.json. Standard library only; the .xlsx files are parsed as XML data
(nothing in them is run). Peaks in feet are converted to m (x 0.3048). Rows on NGVD29 keep their original value but
get no NAVD88 metre value (a datum shift needs VDatum, not done here). Only water-level rows go in "peaks"; the rest
are counted in "dropped" with the reason. Then run flag-sensors.py, which adds the peak_suspect field to each row.
"""
import sys, os, re, json, math, hashlib, zipfile, datetime, urllib.request, xml.etree.ElementTree as ET

BASE = 'https://pubs.usgs.gov/of/2013/1043/'
FILES = {3: 'downloads/Table3_Sandy.xlsx', 4: 'downloads/Table4_Sandy.xlsx', 5: 'downloads/Table5_Sandy.xlsx'}
EXTRA = ['', 'versionHist.txt', 'downloads/Table2_Sandy.xlsx', 'downloads/Table6_Sandy.xlsx']  # kept for the record
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'data', 'sandy-sensor-peaks.json')
STN = os.path.join(HERE, 'data', 'sandy-stn-sensors.json')
STATES = {'connecticut': 'CT', 'connecticutt': 'CT', 'delaware': 'DE', 'maine': 'ME', 'maryland': 'MD', 'massachusetts': 'MA',
          'new hampshire': 'NH', 'new jersey': 'NJ', 'new york': 'NY', 'pennsylvania': 'PA', 'rhode island': 'RI', 'virginia': 'VA'}
FT = 0.3048
NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}


def fetch(d):
    os.makedirs(d, exist_ok=True)
    lines = [f'USGS OFR 2013-1043 downloads, fetched {datetime.datetime.now(datetime.timezone.utc):%Y-%m-%dT%H:%M:%SZ}',
             'url\tbytes\tsha256']
    for rel in list(FILES.values()) + EXTRA:
        url = BASE + rel
        name = os.path.basename(rel) or 'index.html'
        req = urllib.request.Request(url, headers={'User-Agent': 'floodsim-benchmark/1.0'})
        data = urllib.request.urlopen(req, timeout=120).read()
        open(os.path.join(d, name), 'wb').write(data)
        lines.append(f'{url}\t{len(data)}\t{hashlib.sha256(data).hexdigest()}')
    open(os.path.join(d, 'SOURCES.txt'), 'w', encoding='utf-8').write('\n'.join(lines) + '\n')


def col(ref):
    n = 0
    for ch in re.match(r'[A-Z]+', ref).group():
        n = n * 26 + ord(ch) - 64
    return n - 1


def rows(path):
    z = zipfile.ZipFile(path)
    ss = []
    if 'xl/sharedStrings.xml' in z.namelist():
        for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si', NS):
            ss.append(''.join(t.text or '' for t in si.iter('{%s}t' % NS['m'])))
    sheet = sorted(n for n in z.namelist() if re.match(r'xl/worksheets/sheet\d+\.xml$', n))[0]
    out = []
    for r in ET.fromstring(z.read(sheet)).iter('{%s}row' % NS['m']):
        row = []
        for c in r.findall('m:c', NS):
            i, v, t = col(c.get('r')), c.find('m:v', NS), c.get('t')
            if t == 'inlineStr':
                val = ''.join(x.text or '' for x in c.iter('{%s}t' % NS['m']))
            elif v is None:
                val = None
            elif t == 's':
                val = ss[int(v.text)]
            elif t in ('str', 'b', 'e'):
                val = v.text
            else:
                val = float(v.text)
            row += [None] * (i - len(row))
            row.append(val)
        out.append(row)
    return out


def xl_time(v):
    if not isinstance(v, float):
        return None
    if v.is_integer():                   # crest-stage gauges: date only, no time
        return (datetime.datetime(1899, 12, 30) + datetime.timedelta(days=v)).strftime("%Y-%m-%d")
    t = datetime.datetime(1899, 12, 30) + datetime.timedelta(days=v)
    return (t + datetime.timedelta(seconds=30)).replace(second=0, microsecond=0).strftime('%Y-%m-%dT%H:%MZ')


def km(a, b, c, d):
    p = math.pi / 180
    h = math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def build(d):
    stn = json.load(open(STN, encoding='utf-8'))['sensors'] if os.path.exists(STN) else []
    stn = [s for s in stn if s.get('latitude') is not None]
    peaks, dropped = [], []
    for t, rel in FILES.items():
        name = os.path.basename(rel)
        for r in rows(os.path.join(d, name))[2:]:
            r = r + [None] * (10 - len(r))
            if r[0] is None or r[3] is None:
                continue
            sid = str(int(r[0]) if isinstance(r[0], float) else r[0]).strip()
            lat, lon = float(r[3]), float(r[4])
            if lon > 0:                      # Table 5 prints west longitudes without the sign
                lon = -lon
            site_type, data_type = (r[5] or '').strip(), (r[6] or '').strip()
            raw = r[7]
            datum = (r[8] or '').strip() if t == 4 else 'NAVD88'
            when = r[9] if t == 4 else r[8]
            row = {'id': sid, 'state': STATES.get(str(r[1]).strip().lower(), r[1]), 'county': r[2], 'lat': round(lat, 6),
                   'lon': round(lon, 6), 'network': {3: 'USGS temporary', 4: 'USGS permanent', 5: 'NOAA permanent'}[t],
                   'site_type': site_type, 'sensor': ('rapid-deployment gauge' if 'RDG' in site_type else
                                                      'wave' if 'wave' in site_type else
                                                      'tidal crest-stage gauge' if 'crest-stage' in site_type else
                                                      'storm tide' if site_type == 'water level' else site_type),
                   'peak_orig': raw, 'peak_unit': 'ft', 'peak_datum': datum, 'peak_m_navd88': None,
                   'peak_utc': xl_time(when), 'source': f'OFR 2013-1043 Table {t} ({name})'}
            if data_type == 'wave height' or 'wave' in site_type:
                dropped.append({**row, 'why': 'wave-height sensor, not still-water level'}); continue
            if not isinstance(raw, float):
                dropped.append({**row, 'why': f'peak not recorded ({raw!r}, {when!r})'}); continue
            if datum != 'NAVD88':
                dropped.append({**row, 'why': f'peak on {datum}; NAVD88 shift needs VDatum, not converted'}); continue
            row['peak_orig'] = round(raw, 3)
            row['peak_m_navd88'] = round(raw * FT, 3)
            if stn:
                s = min(stn, key=lambda s: km(lat, lon, s['latitude'], s['longitude']))
                dk = km(lat, lon, s['latitude'], s['longitude'])
                if dk < 0.1:
                    row['stn_site'] = s.get('site_number'); row['stn_km'] = round(dk, 3)
            peaks.append(row)
    why = {}
    for x in dropped:
        k = x['why'].split(' (')[0].split(';')[0]
        why[k] = why.get(k, 0) + 1
    out = {'source': 'USGS Open-File Report 2013-1043 (McCallum and others, 2013), https://pubs.usgs.gov/of/2013/1043/, public domain',
           'tables': {str(k): BASE + v for k, v in FILES.items()},
           'built': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
           'notes': ['Peaks are still-water storm tide (feet in the report, x 0.3048 here), NAVD88 unless peak_datum says otherwise.',
                     'Table 5 longitudes are printed without the minus sign; negated here.',
                     'OFR revision of 29 Mar 2013 (versionHist.txt) is already in the downloaded tables.',
                     'stn_site: the STN event-24 sensor within 100 m, where one exists (data/sandy-stn-sensors.json).'],
           'counts': {'peaks': len(peaks), 'dropped': len(dropped), 'dropped_by_reason': why,
                      'peaks_by_state': dict(sorted({s: sum(p['state'] == s for p in peaks) for s in {p['state'] for p in peaks}}.items())),
                      'peaks_by_network': {n: sum(p['network'] == n for p in peaks) for n in ('USGS temporary', 'USGS permanent', 'NOAA permanent')}},
           'peaks': peaks, 'dropped': dropped}
    json.dump(out, open(OUT, 'w', encoding='utf-8', newline='\n'), indent=1, ensure_ascii=False)
    return out


def near(out, name, lat, lon, r=20):
    xs = sorted(((km(lat, lon, p['lat'], p['lon']), p) for p in out['peaks']), key=lambda x: x[0])
    print(f'\nwithin {r} km of {name} ({lat}, {lon}):')
    for dk, p in xs:
        if dk > r:
            break
        print(f"  {dk:5.1f} km  {p['id']:<18} {p['state']} {p['county']:<12} {p['sensor']:<24} {p['peak_m_navd88']:.2f} m ({p['peak_orig']} ft)  {p['peak_utc']}")


if __name__ == '__main__':
    d = sys.argv[1]
    if '--no-fetch' not in sys.argv:
        fetch(d)
    out = build(d)
    print(json.dumps(out['counts'], indent=1))
    near(out, 'Keyport NJ box', 40.44, -74.20)
    near(out, 'Westport CT', 41.12, -73.37)
    print('\nwrote', OUT)
