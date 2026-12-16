"""EXP-2026-306: hourly wind at NOAA CO-OPS Sandy Hook 8531680, 2021-2026, into wind-8531680.json ([isoUTC, speed m/s, from deg])."""
import json, urllib.request
out = []
for y in range(2021, 2027):
    for a, b in ((f'{y}0101', f'{y}0630'), (f'{y}0701', f'{y}1231')):
        u = (f'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=wind&station=8531680&begin_date={a}&end_date={b}'
             '&time_zone=gmt&units=metric&format=json&interval=h&application=sparc_floodsim')
        d = json.load(urllib.request.urlopen(u, timeout=120)).get('data', [])
        for r in d:
            if r['s'] and r['d']: out.append([r['t'].replace(' ', 'T') + ':00Z', float(r['s']), float(r['d'])])
        print(a, b, len(d))
json.dump({'station': '8531680', 'source': 'NOAA CO-OPS datagetter product=wind interval=h', 'rows': out}, open('wind-8531680.json', 'w'))
print(len(out))
