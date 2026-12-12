"""P10 step 0b: best single-feature split for carve (deficit > 0.2 m) vs no-carve, with a label-shuffle null."""
import csv, math, random, sys
R = list(csv.DictReader(open(sys.argv[1] if len(sys.argv) > 1 else 'rows.csv')))
f = lambda x: float(x) if x not in ('', None) else float('nan')
y = [f(r['surveyed_deficit_m']) > 0.2 for r in R]
FEAT = ['lidar_ws_slope', 'reach_slope', 'bank_landcover_share', 'drainage_km2', 'bridge_within_200m']
X = {c: [f(r[c]) for r in R] for c in FEAT}
def best(x, lab):
    ok = [(a, b) for a, b in zip(x, lab) if not math.isnan(a)]
    b = (0, None, 1)
    for t in sorted(set(a for a, _ in ok)):
        for s in (1, -1):
            acc = sum(((s * (a - t)) >= 0) == l for a, l in ok)
            if acc > b[0]: b = (acc, t, s)
    return b
for c in FEAT: print(c, best(X[c], y))
obs = max(best(X[c], y)[0] for c in FEAT); random.seed(1); n = 0
for _ in range(2000):
    yy = y[:]; random.shuffle(yy); n += max(best(X[c], yy)[0] for c in FEAT) >= obs
print('best', obs, 'null p', n / 2000)
