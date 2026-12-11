"""Storm surge fast loop: sites and split, by rule (FASTLOOP.md). Reads data/baseline.json (made by baseline.py);
writes sites.json. Mark elevations are NOT used to choose or split sites: only where marks are, what they are and
which gauge is nearest.
    python benchmarks/surge/select.py
"""
import json, math, os, random, collections
here = os.path.dirname(os.path.abspath(__file__))
M = json.load(open(os.path.join(here, 'data', 'baseline.json')))['marks']
DLAT, DLON, MIN_MARKS, MAX_KM, SEED, N_DEV = 0.030, 0.040, 3, 60.0, 31, 8
ok = [m for m in M if not m['indoors'] and m['quality'].startswith(('Good', 'Excellent', 'Fair')) and m['gauge2_km'] <= MAX_KM]
cells = collections.defaultdict(list)
for m in ok: cells[(math.floor(m['lat'] / DLAT), math.floor(m['lon'] / DLON))].append(m)
cand = []
for (j, i), ms in sorted(cells.items()):
    if len(ms) < MIN_MARKS: continue
    lat = [m['lat'] for m in ms]; lon = [m['lon'] for m in ms]; clat = (min(lat) + max(lat)) / 2; clon = (min(lon) + max(lon)) / 2
    kx = 111.32 * math.cos(math.radians(clat)); pad = 0.3   # km
    hw = min(1.7, max(0.6, (max(lon) - min(lon)) * kx / 2 + pad)); hh = min(1.7, max(0.6, (max(lat) - min(lat)) * 111.32 / 2 + pad))
    water = collections.Counter(m['water'] for m in ms).most_common(1)[0][0]
    cand.append(dict(id=f"{ms[0]['state']}-{j}-{i}", state=ms[0]['state'], box=[round(clon - hw / kx, 5), round(clat - hh / 111.32, 5), round(clon + hw / kx, 5), round(clat + hh / 111.32, 5)],
        marks=len(ms), mark_ids=sorted(m['id'] for m in ms), water=water, gauge=ms[0]['gauge'], gauge_ok=ms[0]['gauge_ok'], gauge2=ms[0]['gauge2'], gauge2_km=round(min(m['gauge2_km'] for m in ms), 1),
        debris=sum(m['type'] == 'Debris' for m in ms)))
# split: within each water class, in id order, DEV / TEST / SEALED in turn
for w in sorted({c['water'] for c in cand}):
    for k, c in enumerate(sorted((c for c in cand if c['water'] == w), key=lambda c: c['id'])): c['role'] = ('DEV', 'TEST', 'SEALED')[k % 3]
dev = [c for c in cand if c['role'] == 'DEV']; rng = random.Random(SEED)
# the fast-loop DEV set: one clipped-gauge box first (fix S1 needs one), then a seeded draw spread over the water classes
pick = []
clipped = [c for c in dev if not c['gauge_ok']]
if clipped: pick.append(rng.choice(clipped))
classes = sorted({c['water'] for c in dev})
while len(pick) < min(N_DEV, len(dev)):
    for w in classes:
        pool = [c for c in dev if c['water'] == w and c not in pick]
        if pool and len(pick) < N_DEV: pick.append(rng.choice(pool))
for c in cand: c['fast'] = c in pick
json.dump(dict(rule=dict(cell_deg=[DLAT, DLON], min_marks=MIN_MARKS, max_gauge_km=MAX_KM, seed=SEED, marks='outdoors, quality Fair or better'), sites=cand), open(os.path.join(here, 'sites.json'), 'w'), indent=1)
print(len(ok), 'eligible marks;', len(cand), 'boxes;', collections.Counter(c['role'] for c in cand), collections.Counter(c['water'] for c in cand))
for c in pick: print(' fast', c['id'], c['water'], c['marks'], 'marks', 'gauge', c['gauge'], 'ok' if c['gauge_ok'] else 'CLIPPED', c['gauge2_km'], 'km', c['box'])
