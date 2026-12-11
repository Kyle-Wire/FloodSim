"""Second-storm coverage (10 Dec 2026): for Michael 2018 in Florida, how many high-water marks have a sensor or a NOAA
gauge close enough to give them a local sea level. COUNTS ONLY: the mark route returns elevations in the same rows, so
each row is cut to KEEP as it is parsed and no elevation, height or note is held, printed or written. Sensor peaks and
gauge water levels are not requested. No mark id or coordinate is written.
  py -3 -I -X utf8 benchmarks/surge/storm2-coverage.py     -> data/storm2-coverage.json
"""
import collections, json, math, os, re, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__)); D = lambda n: os.path.join(HERE, 'data', n)
STN = 'https://api.waterdata.usgs.gov/stnservices'; NOS = 'https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi'
STORM, EVENT, DAY0, DAY1 = '2018 Michael', 287, '2018-10-08', '2018-10-15'
KEEP = ('event_name', 'environment', 'state_name', 'county_name', 'waterbody', 'vertical_datum_name', 'hwm_quality_name', 'latitude_dd', 'longitude_dd')
DLAT, DLON, MIN_MARKS = 0.030, 0.040, 3          # benchmarks/surge/select.py's box rule
SENSOR_KM, GAUGE_KM = (2, 5, 10), (10, 20, 40, 60)


def get(url, cut=lambda x: x):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'floodsim-benchmark/1.0'}), timeout=120) as r:
                return json.load(r, object_hook=cut)
        except OSError:
            if i == 3: raise
            time.sleep(5 * (i + 1))


def cut_mark(x):
    m = {k: x.get(k) for k in KEEP}
    m['indoors'] = bool(re.search(r'\b(inside|interior|indoors|basement)\b', x.get('location_description') or '', re.I))
    return m


def km(a, b, c, d):
    p = math.pi / 180
    return 6371 * math.hypot((d - b) * p * math.cos((a + c) * p / 2), (c - a) * p)


def water(w):                                    # baseline.py's classes, plus the Gulf
    w = (w or '').lower()
    if re.search(r'atlantic|ocean|gulf', w): return 'open coast (Gulf)'
    if re.search(r'sound', w): return 'sound'
    if re.search(r'bay\b|harbor|inlet|cove|channel|basin|lagoon|pass\b', w): return 'bay or harbor'
    if re.search(r'river|creek|brook|canal|pond|lake|bayou|waterway|branch', w): return 'river, creek, bayou or lake'
    return 'other name' if w.strip() else 'not named'


def bands(dist, limits):
    near = [min(d) if d else math.inf for d in dist]
    return {**{f'within_{k}_km': sum(d <= k for d in near) for k in limits}, f'none_within_{limits[-1]}_km': sum(d > limits[-1] for d in near)}


marks = [m for m in get(f'{STN}/hwms/filteredhwms/?event={EVENT}', cut_mark)
         if m['event_name'] == STORM and m['state_name'] == 'Florida' and re.search('coast', m['environment'] or '', re.I)]
placed = [m for m in marks if m['latitude_dd'] and m['longitude_dd']]
pos = [(m['latitude_dd'], m['longitude_dd']) for m in placed]
S = [s for s in json.load(open(D('storm2-counts.json'), encoding='utf-8'))['storms'][STORM]['sensors'] if s['state'] == 'FL']
sets = {'water_level_with_data_file': [s for s in S if s['kind'] == 'water level' and s['data_files']],
        'of_those_with_peak_summary': [s for s in S if s['kind'] == 'water level' and s['data_files'] and s['peak_summaries']]}
sd = {k: [[km(*p, s['lat'], s['lon']) for s in v] for p in pos] for k, v in sets.items()}

# gauges: every CO-OPS station with a water-level history within 100 km of a mark, kept if its dates cover the storm
listed = {s['id'] for s in get(f'{NOS}/stations.json?type=waterlevels')['stations']}
gauges, undated = [], 0
for s in get(f'{NOS}/stations.json?type=historicwl')['stations'] + get(f'{NOS}/stations.json?type=waterlevels')['stations']:
    if any(g['id'] == s['id'] for g in gauges): continue
    if abs(s['lat'] - 29) > 6 or not -90 < s['lng'] < -79: continue
    d = min(km(*p, s['lat'], s['lng']) for p in pos)
    if d > 100: continue
    t = get(f"{NOS}/stations/{s['id']}/details.json")
    est, rem = (t.get('established') or '')[:10], (t.get('removed') or '')[:10]
    if not est: undated += 1; continue
    if est <= DAY0 and (not rem or rem >= DAY1):
        gauges.append({'id': s['id'], 'name': s['name'], 'nearest_mark_km': round(d, 1), 'in_current_list': s['id'] in listed, 'removed': rem or None, 'lat': s['lat'], 'lng': s['lng']})
gauges.sort(key=lambda g: g['nearest_mark_km'])
cur = [g for g in gauges if g['in_current_list']]
gd = [[km(*p, g['lat'], g['lng']) for g in cur] for p in pos]

# boxes: select.py's grid, mark filter and box size; a sensor counts by its distance to the box centre, as the lift does
ok = [(m, p, min(g)) for m, p, g in zip(placed, pos, gd) if not m['indoors'] and (m['hwm_quality_name'] or '').startswith(('Good', 'Excellent', 'Fair'))]
cells = collections.defaultdict(list)
for m, p, g in ok: cells[(math.floor(p[0] / DLAT), math.floor(p[1] / DLON))].append((m, p, g))
boxes = []
for ms in cells.values():
    if len(ms) < MIN_MARKS: continue
    la, lo = [p[0] for _, p, _ in ms], [p[1] for _, p, _ in ms]; c = ((min(la) + max(la)) / 2, (min(lo) + max(lo)) / 2)
    boxes.append({'n': len(ms), 'gauge': min(g for *_, g in ms), 'water': collections.Counter(water(m['waterbody']) for m, *_ in ms).most_common(1)[0][0],
                  'county': ms[0][0]['county_name'], **{k: min(km(*c, s['lat'], s['lon']) for s in v) for k, v in sets.items()}})
A, B = sets
cnt = lambda f: {'boxes': sum(map(bool, map(f, boxes))), 'marks_in_them': sum(b['n'] for b in boxes if f(b))}
county = lambda f: dict(collections.Counter(b['county'] for b in boxes if f(b)).most_common())
tally = lambda v: dict(collections.Counter(v).most_common())
out = {'fetched': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'storm': STORM, 'state': 'Florida',
       'note': 'Counts only; mark elevations were dropped on arrival and no sensor peak or gauge water level was requested. Straight-line distances, so a sensor may lie on other water than the mark. Gauges: dates cover the storm and the station is in the current CO-OPS water-level list; whether each record is complete over the storm is NOT known.',
       'coastal_marks': len(marks), 'without_coordinates': len(marks) - len(placed), 'sensors': {k: len(v) for k, v in sets.items()},
       'marks_by_sensor_distance': {k: bands(v, SENSOR_KM) for k, v in sd.items()}, 'marks_by_gauge_distance': bands(gd, GAUGE_KM),
       'gauges_within_100_km': [{k: g[k] for k in ('id', 'name', 'nearest_mark_km')} for g in cur],
       'other_stations_dated_over_the_storm_not_in_current_list': [{k: g[k] for k in ('id', 'name', 'nearest_mark_km', 'removed')} for g in gauges if not g['in_current_list']], 'stations_without_dates': undated,
       'marks_by_county': tally(m['county_name'] for m in marks), 'marks_by_water_type': tally(water(m['waterbody']) for m in marks), 'marks_by_waterbody_as_entered': tally((m['waterbody'] or '').strip() or '(blank)' for m in marks),
       'datums': tally(m['vertical_datum_name'] or '(blank)' for m in marks),
       'boxes': {'rule': 'select.py: 0.03 x 0.04 degree cells, outdoor marks of quality Fair or better, at least 3 marks; box 1.2 to 3.4 km a side around them', 'eligible_marks': len(ok), 'all': cnt(lambda b: True),
                 'sensor_within_5_km': cnt(lambda b: b[A] <= 5), 'sensor_with_peak_summary_within_5_km': cnt(lambda b: b[B] <= 5),
                 'sensor_within_5_km_and_gauge_within_60_km': cnt(lambda b: b[A] <= 5 and b['gauge'] <= 60),
                 'by_water_type_sensor_within_5_km': tally(b['water'] for b in boxes if b[A] <= 5), 'by_county_all': county(lambda b: True), 'by_county_sensor_within_5_km': county(lambda b: b[A] <= 5)}}
json.dump(out, open(D('storm2-coverage.json'), 'w', encoding='utf-8', newline='\n'), indent=1, ensure_ascii=False)
print(json.dumps(out, indent=1, ensure_ascii=False))
