"""Michael 2018: choose the model boxes from LOCATIONS ONLY (STORM2-PLAN.md "Design" step 2; EXP-2026-406).
Reads data/michael-marks-loc.json (split-michael.py: no elevations), data/storm2-counts.json (sensor locations and what
files they have; no peaks) and NOAA's station list (locations). Writes sites-michael.json. Rule fixed before running:
- marks: outdoors, quality Fair or better, coordinates; box cell as select.py (0.03 x 0.04 degrees), at least 3 marks;
- only TEST cells; a USGS water-level sensor with a data file within 5 km of the box centre; a current CO-OPS
  water-level gauge within 100 km of the box centre (the sensor edge takes its base record from it);
- box: select.py's box around the marks, shrunk about its centre to 3 km2 or less;
- pick 4 with a seeded draw (seed 31), in this order: bay or harbor / sound (2), river-creek-bayou-lake (1),
  open coast (1, wave-flagged: scored apart, never toward a pass line). If a class is empty its slot goes to the
  bay-or-sound pool. Every other eligible TEST box is listed with fast = false for a later widening.
  python benchmarks/surge/select-michael.py
"""
import collections, json, math, os, random, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__)); D = lambda n: os.path.join(HERE, 'data', n)
DLAT, DLON, MIN_MARKS, SENSOR_KM, GAUGE_KM, MAX_KM2, SEED = 0.030, 0.040, 3, 5.0, 100.0, 3.0, 31
NOS = 'https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations.json?type=waterlevels'


def km(a, b, c, d):
    p = math.pi / 180
    return 6371 * math.hypot((d - b) * p * math.cos((a + c) * p / 2), (c - a) * p)


L = json.load(open(D('michael-marks-loc.json'), encoding='utf-8'))
assert not any(k in m for m in L['marks'] for k in ('elev_ft', 'height_above_gnd', 'elevation')), 'location file holds an elevation'
S = [s for s in json.load(open(D('storm2-counts.json'), encoding='utf-8'))['storms']['2018 Michael']['sensors']
     if s['state'] == 'FL' and s['kind'] == 'water level' and s['data_files']]
with urllib.request.urlopen(urllib.request.Request(NOS, headers={'User-Agent': 'floodsim-benchmark/1.0'}), timeout=60) as r:
    G = [g for g in json.load(r)['stations'] if 24 < g['lat'] < 32 and -90 < g['lng'] < -79]
ok = [m for m in L['marks'] if not m['indoors'] and m['quality'].startswith(('Good', 'Excellent', 'Fair'))]
cells = collections.defaultdict(list)
for m in ok: cells[tuple(m['cell'])].append(m)
cand, n_sealed = [], 0
for (j, i), ms in sorted(cells.items()):
    if len(ms) < MIN_MARKS: continue
    if ms[0]['bucket'] != 'TEST': n_sealed += 1; continue
    la, lo = [m['lat'] for m in ms], [m['lon'] for m in ms]; clat, clon = (min(la) + max(la)) / 2, (min(lo) + max(lo)) / 2
    kx = 111.32 * math.cos(math.radians(clat)); pad = 0.3
    hw = min(1.7, max(0.6, (max(lo) - min(lo)) * kx / 2 + pad)); hh = min(1.7, max(0.6, (max(la) - min(la)) * 111.32 / 2 + pad))
    f = min(1.0, math.sqrt(MAX_KM2 / (4 * hw * hh))); hw, hh = hw * f, hh * f
    box = [round(clon - hw / kx, 5), round(clat - hh / 111.32, 5), round(clon + hw / kx, 5), round(clat + hh / 111.32, 5)]
    inside = [m for m in ms if box[0] <= m['lon'] <= box[2] and box[1] <= m['lat'] <= box[3]]
    sd = sorted((km(clat, clon, s['lat'], s['lon']), s['site']) for s in S)
    gd = sorted((km(clat, clon, g['lat'], g['lng']), g['id'], g['name']) for g in G)
    water = collections.Counter(m['water'] for m in ms).most_common(1)[0][0]
    cand.append(dict(id=f'FL-{j}-{i}', storm='2018 Michael', role='TEST', box=box, area_km2=round(4 * hw * hh, 2), marks=len(inside),
                     mark_ids=sorted(m['id'] for m in inside), marks_cut_by_box=len(ms) - len(inside), water=water,
                     wave_flag=water == 'open coast (Gulf)', county=ms[0]['county'], sensor=sd[0][1], sensor_km=round(sd[0][0], 1),
                     sensors_within_5_km=sum(d <= SENSOR_KM for d, _ in sd), gauge=gd[0][1], gauge_name=gd[0][2], gauge_km=round(gd[0][0], 1)))
elig = [c for c in cand if c['sensor_km'] <= SENSOR_KM and c['gauge_km'] <= GAUGE_KM and c['marks'] >= MIN_MARKS]
pool = lambda f: sorted((c for c in elig if f(c['water'])), key=lambda c: c['id'])
rng, pick = random.Random(SEED), []
slots = [('bay/sound', lambda w: w in ('bay or harbor', 'sound'), 2), ('river', lambda w: w.startswith('river'), 1), ('open coast', lambda w: w.startswith('open'), 1)]
spare = 0
for name, f, n in slots:
    p = [c for c in pool(f) if c not in pick]; k = min(n, len(p)); pick += rng.sample(p, k); spare += n - k
p = [c for c in pool(slots[0][1]) if c not in pick]; pick += rng.sample(p, min(spare, len(p)))
for c in cand: c['eligible'] = c in elig; c['fast'] = c in pick
out = dict(rule=dict(cell_deg=[DLAT, DLON], min_marks=MIN_MARKS, sensor_km=SENSOR_KM, gauge_km=GAUGE_KM, max_km2=MAX_KM2, seed=SEED,
                     marks='outdoors, quality Fair or better', order='bay/sound x2, river x1, open coast x1 (wave-flagged)'),
           counts=dict(test_boxes=len(cand), sealed_boxes=n_sealed, eligible=len(elig), picked=len(pick)), sites=cand)
json.dump(out, open(os.path.join(HERE, 'sites-michael.json'), 'w', encoding='utf-8', newline='\n'), indent=1)
print(json.dumps(out['counts']))
for c in pick: print(' pick', c['id'], c['water'], c['marks'], 'marks', c['area_km2'], 'km2', 'sensor', c['sensor'], c['sensor_km'], 'km', 'gauge', c['gauge'], c['gauge_km'], 'km')
