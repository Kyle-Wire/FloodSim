"""EXP-2026-305-r2 read-out (run FLOOD-NYC-20261217-0001): numbers only, no verdict.
python benchmarks/tidal/c5/exp305r2/scripts/read305r2.py  (from the repo root)"""
import json, math, datetime as dt
D = 'benchmarks/tidal/c5/exp305r2/run/'
L = lambda f: json.load(open(D + f, encoding='utf-8'))
S, W, I, N = L('summary.json'), L('watch_points.json'), L('inlets.json'), L('network.json')
t0 = dt.datetime(2026, 4, 17, 18, 0, tzinfo=dt.timezone.utc)   # storm start (summary storm label: 38 h from 2026-04-17 18:00 UTC)
U = lambda t: (t0 + dt.timedelta(seconds=t)).strftime('%m-%d %H:%MZ')
tide = S['tide']['pts']; pk = max(tide, key=lambda p: p[1]); print(f"tide: peak {pk[1]:.3f} m at t={pk[0]} s ({U(pk[0])}); first pt t={tide[0][0]}")
GROUND = 1.2117736339569092   # sensor point lidar (summary validation ground; proposal 1.212 m)
names = [p['name'] for p in W['points']]
print('watch points:', names)
for j, nm in enumerate(names):
    ser = [(t, W['depth'][k][j], W['wse'][k][j]) for k, t in enumerate(W['t'])]
    wet = [(t, d, z) for t, d, z in ser if d and d > 0.001]
    mx = max(ser, key=lambda r: r[2] if r[2] is not None else -9)
    print(f"  {nm:32s} first wet {U(wet[0][0]) if wet else '-'}; max wse {mx[2]} at {U(mx[0])}; max depth {max(r[1] for r in ser):.3f} m")
# sensor: highest surface on the 19 cells within 5 m minus point lidar (a proxy for the A5 median; score.py gives A5)
ser = [(t, W['wse'][k][0]) for k, t in enumerate(W['t'])]
on = next((t for t, z in ser if z is not None and z - GROUND >= 0.0508), None)
print(f"sensor proxy (max surface within 5 m - lidar >= 2 in): onset {U(on) if on else 'never'}; peak {max((z - GROUND) / 0.0254 for t, z in ser if z is not None):.2f} in")
# grate exchange within 100 m of the sensor, by node
lat0, lon0 = 40.596618, -73.767808
dist = lambda ll: math.hypot((ll[0] - lon0) * 111320 * math.cos(math.radians(lat0)), (ll[1] - lat0) * 110540)
by = {}
for g in I:
    if dist(g['ll']) > 100: continue
    nm = N['nodes'][g['node']]['name']; b = by.setdefault(nm, [0, 0, 0, 0])
    b[0] += g['volume']; b[1] += g['backVol']; b[2] += g.get('retVol', 0); b[3] += 1
tot_back = sum(b[1] for b in by.values()); tot_gross = sum(b[0] + b[1] for b in by.values())
print(f"grates within 100 m: {sum(b[3] for b in by.values())} on {len(by)} nodes; street->pipe {sum(b[0] for b in by.values()):.1f} m3, pipe->street {tot_back:.1f} m3")
for nm, b in sorted(by.items(), key=lambda kv: -kv[1][1]):
    print(f"  {nm:6s} n={b[3]} in {b[0]:8.1f}  back {b[1]:8.1f}  ret {b[2]:8.1f}  back share {100*b[1]/max(tot_back,1e-9):5.1f} %")
jj = sum(by.get(k, [0, 0])[1] for k in ('J216', 'J303')); jg = sum(sum(by.get(k, [0, 0])[:2]) for k in ('J216', 'J303'))
print(f"J216+J303: {100*jj/max(tot_back,1e-9):.1f} % of pipe->street within 100 m; {100*jg/max(tot_gross,1e-9):.1f} % of gross exchange (in+back)")
n = S['results']['network']; c = S['coupling']
print('books:', json.dumps({k: n[k] for k in ('errorPct', 'correctedPct', 'fullyCorrectedPct', 'bookedPct', 'startJumpM3', 'edgeHalfM3', 'shaftStartM3', 'shaftEndM3', 'combinedRel')}))
print(f"combined raw balance {100*n['combinedRel']:.4f} %; surface rel {100*S['results']['surfaceMass']['rel']:.5f} %")
print('coupling:', json.dumps(c))
# wet episodes at the sensor (proxy >= 2 in) and at the J225 grate cell, and the edge tide at each onset
def episodes(j, thr):
    out, on = [], None
    for k, t in enumerate(W['t']):
        z = W['wse'][k][j]; w = z is not None and (z - (GROUND if j == 0 else 0)) >= thr if j == 0 else (W['depth'][k][j] or 0) > thr
        if w and on is None: on = t
        if not w and on is not None: out.append((on, W['t'][k - 1])); on = None
    if on is not None: out.append((on, W['t'][-1]))
    return out
tideAt = lambda t: next((b[1] for a, b in zip(tide, tide[1:]) if a[0] <= t <= b[0]), None)
for nm, j, thr in (('sensor proxy >= 2 in', 0, 0.0508), ('J225 cell 882547 depth > 1 mm', 3, 0.001)):
    print(nm + ':', '; '.join(f"{U(a)} -> {U(b)} (edge {tideAt(a)} m)" for a, b in episodes(j, thr)))
