"""CO-OPS water level (6-min, observed) and tide predictions, NAVD88 m, UTC, 6-12 Oct 2018, for the gauges inside the
Michael regional domain (EXP-2026-412). Public NOAA data, api.tidesandcurrents.noaa.gov. Gauge records are DEV.
  python benchmarks/surge/regional/fetch-coops.py            (Michael, EXP-2026-412)
  python benchmarks/surge/regional/fetch-coops.py sandy      (Sandy 2012 NJ/NY/DE/CT gauges, EXP-2026-416)
"""
import json, os, sys, urllib.request, urllib.error
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'data', 'michael-coops-series.json')
ST = {'8729840': 'Pensacola', '8729210': 'Panama City Beach', '8729108': 'Panama City', '8728690': 'Apalachicola',
      '8727520': 'Cedar Key', '8726724': 'Clearwater Beach', '8726520': 'St. Petersburg'}
META = 'https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations/{}.json'
API = ('https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product={p}&station={s}&begin_date={b}'
       '&end_date={e}&datum=NAVD&units=metric&time_zone=gmt&format=json&application=floodsim_surge')
B, E = '20181006', '20181012'
if sys.argv[1:] == ['sandy']:
    OUT = os.path.join(HERE, '..', 'data', 'sandy-coops-series.json'); B, E = '20121022', '20121031'
    ST = {'8518750': 'The Battery', '8519483': 'Bergen Point', '8516945': 'Kings Point', '8534720': 'Atlantic City',
          '8531680': 'Sandy Hook', '8536110': 'Cape May', '8557380': 'Lewes', '8551910': 'Reedy Point',
          '8545240': 'Philadelphia', '8537121': 'Ship John Shoal', '8510560': 'Montauk', '8467150': 'Bridgeport',
          '8465705': 'New Haven', '8461490': 'New London', '8452660': 'Newport', '8570283': 'Ocean City Inlet',
          '8638863': 'CBBT', '8651370': 'Duck'}
out = {'made_by': 'fetch-coops.py', 'datum': 'NAVD88', 'units': 'm', 'tz': 'UTC', 'stations': {}}
for s, name in ST.items():
    m = json.load(urllib.request.urlopen(META.format(s)))['stations'][0]
    rec = {'name': name, 'lat': m['lat'], 'lon': m['lng']}
    for p, key in (('water_level', 'obs'), ('predictions', 'pred')):
        try: d = json.load(urllib.request.urlopen(API.format(p=p, s=s, b=B, e=E)))
        except urllib.error.HTTPError as err: d = {'error': {'message': f'HTTP {err.code}: ' + err.read().decode()[:200]}}
        rows = d.get('data') or d.get('predictions') or []
        rec[key] = {'t': [r['t'] for r in rows], 'v': [None if r['v'] in ('', None) else float(r['v']) for r in rows]}
        if 'error' in d: rec[key + '_error'] = d['error']
    out['stations'][s] = rec
    print(s, name, len(rec['obs']['t']), len(rec['pred']['t']), rec.get('obs_error', ''), rec.get('pred_error', ''))
json.dump(out, open(OUT, 'w'), separators=(',', ':'))
