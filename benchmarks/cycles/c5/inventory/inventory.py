"""EXP-2026-116: Northeast river gauge inventory (metadata only).

Reads NWS NWPS gauge metadata (api.water.noaa.gov/nwps/v1, public US government data) for the northeast-1 release
regions and a 40 km band. Stores ONLY: lid, usgsId, name, state, county, lat/lon, observed PEDTS, whether flood
categories exist (bool) and whether a rating exists (bool). Stage, flow, crest, status and rating VALUES are dropped
on read and never printed or written (they are held-out observations for TEST gauges). Bucket rule fixed in the
proposal before the read. Run: python3 inventory.py  (writes gauges.json, gauges.meta.json)
"""
import json, math, time, urllib.request, os, sys

API = 'https://api.water.noaa.gov/nwps/v1'
HERE = os.path.dirname(os.path.abspath(__file__))
REGIONS = {  # county GEOIDs from CHI registry/regions.json; NWPS uses county names
    'philadelphia-pa': {'state': 'PA', 'counties': {'Philadelphia'}, 'bbox': (-75.28, 39.87, -74.955, 40.138)},
    'camden-nj': {'state': 'NJ', 'counties': {'Camden'}, 'bbox': (-75.14, 39.62, -74.73, 39.98)},
    'nyc-ny': {'state': 'NY', 'counties': {'Bronx', 'Kings', 'New York', 'Queens', 'Richmond'}, 'bbox': (-74.26, 40.49, -73.70, 40.92)},
}
BAND_KM = 40.0

def get(path):
    for k in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(API + path, headers={'User-Agent': 'floodsim-inventory'}), timeout=40) as r:
                return r.status, json.loads(r.read() or b'null')
        except urllib.error.HTTPError as e:
            if e.code == 404: return 404, None
            time.sleep(2 * (k + 1))
        except Exception:
            time.sleep(2 * (k + 1))
    return 0, None

def km_to_bbox(lat, lon, b):
    x = min(max(lon, b[0]), b[2]); y = min(max(lat, b[1]), b[3])
    return math.hypot((lon - x) * 111.32 * math.cos(math.radians(lat)), (lat - y) * 110.57)

def main():
    seen = {}
    for rid, r in REGIONS.items():
        x0, y0, x1, y1 = r['bbox']; p = 0.5
        st, d = get(f'/gauges?bbox.xmin={x0-p}&bbox.ymin={y0-p}&bbox.xmax={x1+p}&bbox.ymax={y1+p}&srid=EPSG_4326')
        for g in (d or {}).get('gauges', []): seen[g['lid']] = g
    rows = []
    for lid in sorted(seen):
        st, g = get(f'/gauges/{lid}')
        if not g: continue
        lat, lon = g['latitude'], g['longitude']
        county, state = g.get('county') or '', (g.get('state') or {}).get('abbreviation', '')
        region = next((rid for rid, r in REGIONS.items() if r['state'] == state and county in r['counties']), None)
        dist = min(km_to_bbox(lat, lon, r['bbox']) for r in REGIONS.values())
        if region is None and dist > BAND_KM: continue
        cats = ((g.get('flood') or {}).get('categories') or {})
        has_cats = any((c or {}).get('stage', -9999) not in (-9999, None) for c in cats.values())
        ped = (g.get('pedts') or {}).get('observed') or ''
        name = g.get('name') or ''
        tidal = ped.startswith('HM') or 'MLLW' in name.upper() or 'TIDE' in name.upper()
        rs, rat = get(f'/gauges/{lid}/ratings')
        has_rating = bool(rat) and bool((rat.get('data') if isinstance(rat, dict) else rat))
        rows.append({'lid': lid, 'usgsId': g.get('usgsId') or None, 'name': name, 'state': state, 'county': county,
                     'lat': lat, 'lon': lon, 'pedts_observed': ped, 'tidal': tidal, 'region': region or 'vd-river-ne',
                     'km_to_region': round(dist, 1), 'nws_flood_categories': has_cats, 'nws_rating': has_rating})
        del g, rat  # values dropped
    # bucket rule (fixed in EXP-2026-116 line 3 before this read)
    usable = [r for r in rows if not r['tidal'] and r['usgsId']]
    for rid in REGIONS:
        ins = sorted([r for r in usable if r['region'] == rid], key=lambda r: r['usgsId'])
        for i, r in enumerate(ins): r['bucket'] = 'DEV' if i == 0 else 'TEST'
    for r in usable:
        if r['region'] == 'vd-river-ne': r['bucket'] = 'DEV' if int(r['usgsId'][-1]) % 2 == 0 else 'TEST'
    for r in rows: r.setdefault('bucket', 'unused (tidal or no USGS id)')
    json.dump({'schema': 'floodsim-river-gauge-set/1', 'exp': 'FloodSim/EXP-2026-116', 'source': API,
               'licence': 'US government public data (NWS)', 'read_utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
               'note': 'metadata only; no stage, flow, crest or rating values were stored', 'gauges': rows},
              open(os.path.join(HERE, 'gauges.json'), 'w'), indent=1)
    summ = {}
    for r in rows:
        k = r['region']; s = summ.setdefault(k, {'all': 0, 'tidal': 0, 'nontidal_usgs': 0, 'nontidal_usgs_cats': 0, 'DEV': 0, 'TEST': 0})
        s['all'] += 1; s['tidal'] += r['tidal']
        if not r['tidal'] and r['usgsId']:
            s['nontidal_usgs'] += 1; s['nontidal_usgs_cats'] += r['nws_flood_categories']; s[r['bucket']] += 1
    json.dump(summ, open(os.path.join(HERE, 'summary.json'), 'w'), indent=1)
    print(json.dumps(summ, indent=1))

if __name__ == '__main__': main()
