"""CO-OPS water level (6-min, observed) and tide predictions, NAVD88 m, UTC, 6-12 Oct 2018, for the gauges inside the
Michael regional domain (EXP-2026-412). Public NOAA data, api.tidesandcurrents.noaa.gov. Gauge records are DEV.
  python benchmarks/surge/regional/fetch-coops.py
"""
import json, os, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'michael-coops-series.json')
ST = {'8729840': 'Pensacola', '8729210': 'Panama City Beach', '8729108': 'Panama City', '8728690': 'Apalachicola',
      '8727520': 'Cedar Key', '8726724': 'Clearwater Beach', '8726520': 'St. Petersburg'}
META = 'https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations/{}.json'
API = ('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product={p}&station={s}&begin_date=20181006'
       '&end_date=20181012&datum=NAVD&units=metric&time_zone=gmt&format=json&application=floodsim_surge')
out = {'made_by': 'fetch-coops.py', 'datum': 'NAVD88', 'units': 'm', 'tz': 'UTC', 'stations': {}}
for s, name in ST.items():
    m = json.load(urllib.request.urlopen(META.format(s)))['stations'][0]
    rec = {'name': name, 'lat': m['lat'], 'lon': m['lng']}
    for p, key in (('water_level', 'obs'), ('predictions', 'pred')):
        d = json.load(urllib.request.urlopen(API.format(p=p, s=s)))
        rows = d.get('data') or d.get('predictions') or []
        rec[key] = {'t': [r['t'] for r in rows], 'v': [None if r['v'] in ('', None) else float(r['v']) for r in rows]}
        if 'error' in d: rec[key + '_error'] = d['error']
    out['stations'][s] = rec
    print(s, name, len(rec['obs']['t']), len(rec['pred']['t']), rec.get('obs_error', ''), rec.get('pred_error', ''))
json.dump(out, open(OUT, 'w'), separators=(',', ':'))
