"""Michael 2018, step 1 of STORM2-PLAN.md (EXP-2026-407): fetch the TEST half only. Runs on THE-COW (USGS is blocked
from the cloud). Written and pinned (PIN-MICHAEL.md) before any Michael level is read.
- Marks: the STN mark route returns every mark with its elevation. Each row is cut AS IT IS PARSED: a row whose id is
  in the TEST list of data/michael-marks-loc.json keeps id, elev_ft and vertical datum; every other row (SEALED, other
  states, other storms) keeps only its id, so no SEALED elevation is held after parsing.
- Sensor peaks: the peak summaries linked to the data files of the Florida water-level sensors listed in
  data/storm2-counts.json (sensors carry no mark data, so they are not split; the sealed exam scores MARKS).
Prints counts only. Writes data/michael-test-marks.json and data/michael-sensor-peaks.json.
  py -3 -I -X utf8 benchmarks/surge/fetch-michael-test.py
"""
import json, os, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); D = lambda n: os.path.join(HERE, 'data', n)
STN, EVENT = 'https://api.waterdata.usgs.gov/stnservices', 287
LOC = json.load(open(D('michael-marks-loc.json'), encoding='utf-8'))
TEST = {m['id'] for m in LOC['marks'] if m['bucket'] == 'TEST'}
SEALED = {m['id'] for m in LOC['marks'] if m['bucket'] == 'SEALED'}
SENS = {s['id']: s for s in json.load(open(D('storm2-counts.json'), encoding='utf-8'))['storms']['2018 Michael']['sensors']
        if s['state'] == 'FL' and s['kind'] == 'water level' and s['data_files']}
ref = lambda x: x.get('id') if isinstance(x, dict) else x


def get(route, hook=None):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(STN + route, headers={'User-Agent': 'floodsim-benchmark/1.0'}), timeout=180) as r:
                return json.load(r, object_hook=hook) if hook else json.load(r)
        except OSError:
            if i == 3: raise
            time.sleep(5 * (i + 1))


def cut_mark(x):
    if 'latitude_dd' not in x: return {}
    k = x.get('hwm_id', x.get('id'))
    if k not in TEST: return {'id': k}
    return {'id': k, 'elev_ft': x.get('elev_ft'), 'datum': x.get('vertical_datum_name'), 'test': True}


rows = [r for r in get(f'/hwms/filteredhwms/?event={EVENT}', cut_mark) if r]
assert not any(r['id'] in SEALED and len(r) > 1 for r in rows), 'a SEALED row kept a field'
marks = sorted((r for r in rows if r.get('test')), key=lambda r: r['id'])
for r in marks: r.pop('test')
assert {r['id'] for r in marks} <= TEST

files = get('/datafiles/', lambda x: {k: x.get(k) for k in ('id', 'sensor', 'peak_summary', 'instrument_id')} if 'peak_summary' in x else x)
link = {}
for f in files:
    s = ref(f.get('sensor')) or f.get('instrument_id')
    if s in SENS and f.get('peak_summary') is not None: link.setdefault(s, set()).add(ref(f['peak_summary']))
DAT = {d.get('datum_id', d.get('id')): d.get('datum_abbreviation') or d.get('datum_name') for d in get('/verticaldatums/')}
peaks, odd = [], set()
for s, ids in sorted(link.items()):
    for pid in sorted(ids):
        p = get(f'/peaksummaries/{pid}')
        if 'peak_stage' not in p: odd |= set(p); continue
        peaks.append({'sensor': s, 'site': SENS[s]['site'], 'lat': SENS[s]['lat'], 'lon': SENS[s]['lon'], 'water': SENS[s]['water'], 'peak_summary': pid,
                      'peak_stage_ft': p.get('peak_stage'), 'peak_date': p.get('peak_date'), 'datum': DAT.get(p.get('vdatum_id'), p.get('vdatum_id')),
                      'estimated': p.get('is_peak_stage_estimated'), 'time_estimated': p.get('is_peak_time_estimated')})
made = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
json.dump({'made': made, 'storm': '2018 Michael', 'bucket': 'TEST', 'note': 'TEST marks only; SEALED rows were cut to their id while parsing.', 'marks': marks},
          open(D('michael-test-marks.json'), 'w', encoding='utf-8', newline='\n'), indent=1)
json.dump({'made': made, 'storm': '2018 Michael', 'note': 'Peak summaries linked to the data files of FL water-level sensors (STN).', 'peaks': peaks},
          open(D('michael-sensor-peaks.json'), 'w', encoding='utf-8', newline='\n'), indent=1)
print(json.dumps({'test_marks': len(marks), 'test_marks_with_elev': sum(r['elev_ft'] is not None for r in marks), 'sensors_linked': len(link),
                  'peaks': len(peaks), 'peak_schema_odd_keys': sorted(odd)}))
