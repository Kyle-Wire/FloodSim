"""Michael 2018 (surge's second storm): the location-only TEST / SEALED split (STORM2-PLAN.md, "Design"; EXP-2026-406).
Run once, BEFORE any Michael elevation is read. The STN mark route returns elevations in the same rows, so each row is
cut to LOCATION fields as it is parsed (as storm2-coverage.py does): no elevation, height, peak or note is held,
printed or written. USGS hosts are blocked from the cloud, so this runs on THE-COW.
  py -3 -I -X utf8 benchmarks/surge/split-michael.py      -> data/michael-marks-loc.json

Unit of the split: the box cell of select.py (0.03 x 0.04 degrees), not the single mark. Marks a few metres apart
read the same water (EXP-2026-401: 118 of 136 Sandy mark pairs were at one site), so splitting single marks would put
near-copies of a TEST mark into SEALED. Each cell goes to TEST or SEALED by sha256("31|<cell row>|<cell col>"):
first byte even = TEST. Seed 31 as written in the plan. Fixed before running; never re-drawn.
"""
import hashlib, json, math, os, re, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__)); D = lambda n: os.path.join(HERE, 'data', n)
STN, STORM, EVENT, SEED = 'https://api.waterdata.usgs.gov/stnservices', '2018 Michael', 287, 31
DLAT, DLON = 0.030, 0.040
KEEP = ('hwm_id', 'event_name', 'environment', 'state_name', 'county_name', 'waterbody', 'vertical_datum_name',
        'hwm_quality_name', 'hwm_type_name', 'latitude_dd', 'longitude_dd')


def cut(x):
    # every JSON object is cut as it is parsed: a mark row (it has coordinates) keeps only KEEP, any other object
    # (nested or not) keeps nothing, so no elevation can survive anywhere in the parsed result
    if 'latitude_dd' not in x: return {}
    m = {k: x.get(k) for k in KEEP}
    m['hwm_id'] = x.get('hwm_id', x.get('id'))
    m['indoors'] = bool(re.search(r'\b(inside|interior|indoors|basement)\b', x.get('location_description') or '', re.I))
    return m


def get(url):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'floodsim-benchmark/1.0'}), timeout=120) as r:
                return json.load(r, object_hook=cut)
        except OSError:
            if i == 3: raise
            time.sleep(5 * (i + 1))


def water(w):                                    # storm2-coverage.py's classes
    w = (w or '').lower()
    if re.search(r'atlantic|ocean|gulf', w): return 'open coast (Gulf)'
    if re.search(r'sound', w): return 'sound'
    if re.search(r'bay\b|harbor|inlet|cove|channel|basin|lagoon|pass\b', w): return 'bay or harbor'
    if re.search(r'river|creek|brook|canal|pond|lake|bayou|waterway|branch', w): return 'river, creek, bayou or lake'
    return 'other name' if w.strip() else 'not named'


def bucket(j, i):
    return 'TEST' if hashlib.sha256(f'{SEED}|{j}|{i}'.encode()).digest()[0] % 2 == 0 else 'SEALED'


rows = get(f'{STN}/hwms/filteredhwms/?event={EVENT}')
rows = [r for r in rows if r]                     # objects without coordinates were cut to {}
assert all(set(r) <= set(KEEP) | {'indoors'} for r in rows), 'a row kept a field outside KEEP'
assert all(r['hwm_id'] is not None for r in rows), 'a mark row has no id'
marks = []
for r in rows:
    if r['event_name'] != STORM or r['state_name'] != 'Florida' or not re.search('coast', r['environment'] or '', re.I): continue
    if not (r['latitude_dd'] and r['longitude_dd']): continue
    j, i = math.floor(r['latitude_dd'] / DLAT), math.floor(r['longitude_dd'] / DLON)
    w = water(r['waterbody'])
    marks.append({'id': r['hwm_id'], 'lat': r['latitude_dd'], 'lon': r['longitude_dd'], 'cell': [j, i], 'bucket': bucket(j, i),
                  'water': w, 'wave_flag': w == 'open coast (Gulf)', 'indoors': r['indoors'], 'quality': r['hwm_quality_name'] or '',
                  'type': r['hwm_type_name'] or '', 'datum': r['vertical_datum_name'] or '', 'county': r['county_name'] or '', 'waterbody': (r['waterbody'] or '').strip()})
assert marks, f'no Florida coastal Michael marks among {len(rows)} rows (check the route, not the data)'
marks.sort(key=lambda m: m['id'])
cells = {}
for m in marks: cells.setdefault(tuple(m['cell']), m['bucket'])
out = {'made': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'storm': STORM, 'state': 'Florida',
       'rule': {'unit': 'select.py box cell', 'cell_deg': [DLAT, DLON], 'hash': 'sha256("31|row|col"), first byte even = TEST', 'seed': SEED},
       'note': 'Locations only. Elevations were cut from every row as it was parsed; none was held, printed or written. SEALED marks stay unread until the final exam.',
       'counts': {'marks': len(marks), 'TEST': sum(m['bucket'] == 'TEST' for m in marks), 'SEALED': sum(m['bucket'] == 'SEALED' for m in marks),
                  'cells': len(cells), 'cells_TEST': sum(b == 'TEST' for b in cells.values())},
       'marks': marks}
json.dump(out, open(D('michael-marks-loc.json'), 'w', encoding='utf-8', newline='\n'), indent=1, ensure_ascii=False)
print(json.dumps(out['counts']))
