"""EXP-2026-409: do Sandy's surveyed flood depths sit inside NHC's SLOSH MOM surge risk maps (v4, high tide)?
Reads data/baseline.json (Sandy marks; 'hag' = surveyed height above ground, ft) and the five category GeoTIFFs.
  python benchmarks/surge/mom_envelope.py <folder>   -> results/mom-envelope.json, residuals/mom-envelope.csv
"""
import csv, glob, json, os, statistics as S, sys
import rasterio
HERE = os.path.dirname(os.path.abspath(__file__))
if '--michael' in sys.argv:                      # EXP-2026-410: Michael TEST marks (location file + TEST heights above ground)
    L = {m['id']: m for m in json.load(open(os.path.join(HERE, 'data', 'michael-marks-loc.json'), encoding='utf-8'))['marks']}
    HG = json.load(open(os.path.join(HERE, 'data', 'michael-test-hag.json'), encoding='utf-8'))['marks']
    B = [dict(id=h['id'], state='FL', water=L[h['id']]['water'], lat=L[h['id']]['lat'], lon=L[h['id']]['lon'], hag=h['hag_ft'])
         for h in HG if h['hag_ft'] is not None and L[h['id']]['bucket'] == 'TEST' and not L[h['id']]['indoors'] and L[h['id']]['quality'].startswith(('Good', 'Excellent', 'Fair'))]
    TAG = 'michael-'
else:
    B = [m for m in json.load(open(os.path.join(HERE, 'data', 'baseline.json')))['marks'] if m.get('hag') is not None and not m['indoors']]
    TAG = ''
R = {k: rasterio.open(glob.glob(os.path.join([a for a in sys.argv[1:] if not a.startswith('--')][0], '**', f'us_Category{k}_MOM_Inundation_HIGH.tif'), recursive=True)[0]) for k in range(1, 6)}
def look(r, lat, lon):
    row, col = r.index(lon, lat)
    w = r.read(1, window=((row - 1, row + 2), (col - 1, col + 2)))
    v = [int(x) for x in w.ravel()]
    if 99 in v and not any(1 <= x <= 21 for x in v): return 'levee'
    wet = [x for x in v if 1 <= x <= 21]
    return max(wet) if wet else 0
rows = []
for m in B:
    d = float(m['hag'])
    r = dict(id=m['id'], state=m['state'], water=m['water'], lat=m['lat'], lon=m['lon'], depth_ft=d)
    for k, ras in R.items(): r[f'cat{k}'] = look(ras, m['lat'], m['lon'])
    rows.append(r)
num = lambda b: b if isinstance(b, int) else None
# Amendment A1 (before any result was seen; the first run crashed with no mark inside Cat 5): NHC's Cat-5 grid stops at
# 36.76 N (no Cat-5 MOMs north of North Carolina), so the worst case at a mark is its highest MODELLED category.
for r in rows:
    top_k = 5 if r['lat'] <= 36.75 else 4
    r['worst_cat'] = top_k; r['worst'] = r[f'cat{top_k}']
inside5 = [r for r in rows if num(r['worst'])]
top = lambda b: 999 if b == 21 else b                 # bin b = b-1 to b ft
env = lambda k: [r for r in inside5 if num(r[f'cat{k}']) and r['depth_ft'] <= top(r[f'cat{k}'])]
match = {k: round(S.median(((min(top(r[f'cat{k}']), 21) - 0.5) if num(r[f'cat{k}']) else 0) - r['depth_ft'] for r in rows), 2) for k in range(1, 6) if any(num(r[f'cat{k}']) for r in rows)}  # bin 21 (over 20 ft) counted as 20.5; categories with no grid here left out
out = dict(n=len(rows), levee_worst=sum(r['worst'] == 'levee' for r in rows), inside_worst=len(inside5), inside_worst_share=round(len(inside5) / len(rows), 3),
           inside_share={k: round(sum(bool(num(r[f'cat{k}'])) for r in rows) / len(rows), 3) for k in R},
           envelope_share_of_inside5={k: round(len(env(k)) / len(inside5), 3) for k in range(1, 6)}, envelope_worst_share=round(sum(r['depth_ft'] <= top(r['worst']) for r in inside5) / len(inside5), 3),
           median_mom_minus_sandy_ft=match, best_category=min(match, key=lambda k: abs(match[k])),
           by_state={s: dict(n=sum(r['state'] == s for r in rows), inside_worst=sum(r['state'] == s and bool(num(r['worst'])) for r in rows)) for s in sorted({r['state'] for r in rows})},
           misses_over_worst=[{k: r[k] for k in ('id', 'state', 'water', 'depth_ft', 'worst_cat', 'worst')} for r in inside5 if r['depth_ft'] > top(r['worst'])])
a, b = out['inside_worst_share'], out['envelope_worst_share']
out['verdict'] = 'ENVELOPE HOLDS' if a >= 0.90 and b >= 0.95 else 'ENVELOPE FAILS'
json.dump(out, open(os.path.join(HERE, 'results', TAG + 'mom-envelope.json'), 'w'), indent=1)
with open(os.path.join(HERE, 'residuals', TAG + 'mom-envelope.csv'), 'w', newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
print(json.dumps({k: v for k, v in out.items() if k != 'misses_over_worst'}, indent=1)); print('misses over worst:', len(out['misses_over_worst']))
