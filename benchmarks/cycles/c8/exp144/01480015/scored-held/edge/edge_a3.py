# FloodSim/EXP-2026-144 A3, Red Clay 01480015 held-edge run FLOOD-PHL-20261219-0007 (run 2026-12-19_003752): where the water
# that misses the outlet section leaves. CPU only, model output only. Never opens levels.json and prints no gauge level or
# water-surface level; the max water surface is read only to get the ground (surface minus depth) on wet edge cells.
# What the run saved: 2D max/final depth, max water surface, max speed and max depth x velocity at 1 m (speed and dv are all
# ~0 on this steady-flow run, so they hold no flux), plus two control lines (gauge section, outlet section) at 10 s and the
# run's water books. Boundary cells hold no velocity, and no per-step velocity was saved, so per-step per-100 m outflow cannot be
# measured from disk; the run-maximum depth x speed 6 m inside each edge is given as an upper-bound proxy. This script gives:
#   1. per step: both inflows, the outlet section's net flow, and the rest (books closed, steady), which must leave by open
#      boundary cells the section does not cover: the held east edge and the south edge east of the section's east end;
#   2. per 100 m along every open edge (north/west/south/east): open cells, cells wet > 5 cm at the end (step 3), mean end
#      depth, max depth, ground (wet cells only), inside or outside the outlet section's x range, distance from its ends.
# usage: python edge_a3.py <run folder> <project folder> <out folder> <commit>
import sys, json, csv, math
import numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt

run, proj, out, commit = sys.argv[1:5]
nx, ny, x0, y0, dx = 4232, 2464, 443608.0, 4394640.0, 1.0
rd = lambda n: np.fromfile(f'{run}/grids/{n}.f32', dtype='<f4').reshape(ny, nx)
fd, md, mw, sp = rd('final_depth'), rd('max_depth'), rd('max_wse'), rd('max_speed')
dvm = rd('max_dv'); dvm = np.where(dvm < 0, 0, dvm)
IN = 6  # boundary cells carry no velocity in the saved grids, so the flux proxy is read 6 m inside each edge
ND = -9999

def utm18(lat, lon):  # WGS84 -> UTM zone 18N (Snyder)
    a, f, k0 = 6378137.0, 1 / 298.257223563, 0.9996; e2 = f * (2 - f); ep2 = e2 / (1 - e2)
    phi, lam, lam0 = math.radians(lat), math.radians(lon), math.radians(-75.0)
    N = a / math.sqrt(1 - e2 * math.sin(phi) ** 2); T = math.tan(phi) ** 2; C = ep2 * math.cos(phi) ** 2; A = math.cos(phi) * (lam - lam0)
    M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * phi - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * math.sin(2 * phi)
             + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * math.sin(4 * phi) - (35 * e2 ** 3 / 3072) * math.sin(6 * phi))
    x = k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120) + 500000
    y = k0 * (M + N * math.tan(phi) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720))
    return x, y

g = json.load(open(f'{proj}/analysis.geojson', encoding='utf-8'))
sec = [f for f in g['features'] if f['properties']['name'] == 'outlet section'][0]['geometry']['coordinates']
S = [utm18(la, lo) for lo, la in sec]
sx0, sx1 = sorted([S[0][0], S[1][0]]); sy = (S[0][1] + S[1][1]) / 2

# per-step budget from the control line and the run's inflow setup (no levels)
summ = json.load(open(f'{run}/summary.json', encoding='utf-8'))
steps = [170.184, 88.084, 45.59]; scale = 1.516
sect = {}
for r in csv.DictReader(open(f'{run}/control_lines.csv', encoding='utf-8')):
    if r['name'] == 'outlet section' and int(float(r['time_s'])) in (21600, 43200, 64800):
        sect[int(float(r['time_s']))] = (-float(r['net_flow_m3s']), float(r['flow_to_minus_m3s']), float(r['flow_to_plus_m3s']))
budget = []
for i, (q, t) in enumerate(zip(steps, (21600, 43200, 64800))):
    qin = q * (1 + scale); net, outward, back = sect[t]
    budget.append({'step': i + 1, 'inflowBoth_m3s': round(qin, 3), 'outletSectionNet_m3s': round(net, 3), 'outletSectionOutward_m3s': round(outward, 3),
                   'outletSectionBack_m3s': round(back, 3), 'elsewhere_m3s': round(qin - net, 3), 'elsewherePct': round(100 * (qin - net) / qin, 1)})

# edges: row 0 is north
edges = {'north': [(0, i) for i in range(nx)], 'south': [(ny - 1, i) for i in range(nx)],
         'west': [(j, 0) for j in range(ny)], 'east': [(j, nx - 1) for j in range(ny)]}
rows = []
for side, cells in edges.items():
    for b in range(0, len(cells), 100):
        c = cells[b:b + 100]; o = [(j, i) for j, i in c if fd[j, i] != ND]
        if not o: continue
        J, I = np.array([p[0] for p in o]), np.array([p[1] for p in o])
        f, m = fd[J, I], md[J, I]; wet = m > 0.05
        ground = (mw[J, I] - m)[wet] if wet.any() else np.array([])
        xm, ym = x0 + (I.mean() + 0.5) * dx, y0 + (ny - J.mean() - 0.5) * dx
        inside = bool(side == 'south' and sx0 <= xm <= sx1)
        Ji = np.clip(J + (IN if side == 'north' else -IN if side == 'south' else 0), 0, ny - 1); Ii = np.clip(I + (IN if side == 'west' else -IN if side == 'east' else 0), 0, nx - 1)
        envelope = float(dvm[Ji, Ii].sum()) * dx
        rows.append({'side': side, 'fromM': b, 'toM': b + len(c), 'xM': round(xm), 'yM': round(ym), 'openCells1m': len(o),
                     'wetEndCells': int((f > 0.05).sum()), 'meanEndDepthM': round(float(f.mean()), 3), 'maxDepthM': round(float(m.max()), 3),
                     'groundMinM': round(float(ground.min()), 2) if ground.size else None, 'groundMeanM': round(float(ground.mean()), 2) if ground.size else None,
                     'insideOutletSectionX': inside, 'distToSectionEastEndM': round(math.hypot(xm - sx1, ym - S[0][1] if S[0][0] > S[1][0] else ym - S[1][1])),
                     'maxSpeedMs': round(float(sp[Ji, Ii].max()), 4), 'envelopeDV_m3s_per100m': round(envelope, 2)})

res = {'experiment': 'FloodSim/EXP-2026-144 A3', 'runId': 'FLOOD-PHL-20261219-0007', 'run': '2026-12-19_003752', 'commit': commit,
       'note': 'model output only; no gauge or water-surface level printed; levels.json not opened',
       'saved2D': ['final_depth', 'max_depth', 'max_wse', 'max_speed', 'max_dv', 't_wet', 't_above15', 'hazard_arr'],
       'speedSaved': bool(float(sp[sp != ND].max()) > 1e-3), 'maxSpeedAnywhere': float(sp[sp != ND].max()),
       'outletSection': {'eastEndXY': [round(sx1), round(S[0][1] if S[0][0] > S[1][0] else S[1][1])], 'westEndXY': [round(sx0), round(S[1][1] if S[0][0] > S[1][0] else S[0][1])], 'lengthM': round(sx1 - sx0)},
       'boundary': {'outletCells2m': summ['boundary'].get('cells'), 'heldSide': summ['solver'].get('heldSide'), 'heldSideCells2m': summ['solver'].get('heldSideCells')},
       'whiteClayInflowXY': [round(v) for v in utm18(39.700483, -75.657865)],
       'proxyNote': 'envelopeDV = sum over the stretch of the run maximum of depth x speed, 6 m inside the edge, x 1 m: an upper bound on flow across it over the whole run (fill and all steps, any direction), not a per-step outflow; the run saved no per-step velocity',
       'books': {k: summ['books'][k] for k in ('inflow', 'outflow', 'stored', 'initial')}, 'budgetByStep': budget, 'edgeStretches': rows}
json.dump(res, open(f'{out}/edge-a3.json', 'w', encoding='utf-8'), indent=1)

fig, ax = plt.subplots(1, 2, figsize=(14, 5.4), gridspec_kw={'width_ratios': [1, 2.3]})
x = np.arange(3); b = res['budgetByStep']
ax[0].bar(x, [s['outletSectionNet_m3s'] for s in b], color='#3b6ea5', label='net across the outlet section line')
ax[0].bar(x, [s['elsewhere_m3s'] for s in b], bottom=[s['outletSectionNet_m3s'] for s in b], color='#d9822b', label='reaches the outlet without crossing that line')
for i, s in enumerate(b): ax[0].text(i, s['inflowBoth_m3s'] + 5, f"{s['elsewherePct']} %", ha='center', fontsize=9)
ax[0].set_xticks(x, ['step 1', 'step 2', 'step 3']); ax[0].set_ylabel('m³/s, steady at end of step'); ax[0].set_title('Both creeks\' inflow vs the outlet section', fontsize=10)
ax[0].legend(fontsize=7, loc='upper right')
cols = {'south': '#3b6ea5', 'east': '#d9822b', 'west': '#5a9e5a', 'north': '#8a63a8'}
for side in ('south', 'west', 'east', 'north'):
    rr = [r for r in rows if r['side'] == side]
    pos = [r['xM'] - x0 if side in ('south', 'north') else r['yM'] - y0 for r in rr]
    ax[1].plot(pos, [r['envelopeDV_m3s_per100m'] for r in rr], 'o-', ms=3, color=cols[side], label={'south': 'south edge (outlet side); m east of box SW corner', 'west': 'west edge (White Clay enters); m north of box south', 'east': 'east edge (held at tide level); m north of box south', 'north': 'north edge (Red Clay enters); m east of box west'}[side])
ax[1].axvspan(sx0 - x0, sx1 - x0, color='#3b6ea5', alpha=0.06)
ax[1].text((sx0 + sx1) / 2 - x0, ax[1].get_ylim()[1] * 0.95, 'x range of the outlet section line (south edge)', fontsize=8, color='#3b6ea5', ha='center')
ax[1].set_xlabel('m along the edge'); ax[1].set_ylabel('m³/s per 100 m (envelope: max depth × speed, 6 m inside)')
ax[1].set_title('Flow proxy per 100 m along every edge: the held east edge is ~0', fontsize=10); ax[1].legend(fontsize=7, loc='upper right')
fig.suptitle('MODEL OUTPUT (not observed). Red Clay 01480015 held-edge run FLOOD-PHL-20261219-0007 (2026-12-19_003752), FloodSim ' + commit +
             '.\nLeft: control line + inflows; right: run-maximum envelope, an upper bound, not per-step outflow.', fontsize=9)
fig.tight_layout(); fig.savefig(f'{out}/edge-a3.png', dpi=130)
print(json.dumps({'budgetByStep': budget, 'outletSection': res['outletSection'], 'speedSaved': res['speedSaved'], 'maxSpeedAnywhere': res['maxSpeedAnywhere']}))
for side in ('east', 'south', 'north', 'west'):
    rr = [r for r in rows if r['side'] == side]
    print(side, 'stretches', len(rr), 'open', sum(r['openCells1m'] for r in rr), 'wetEnd', sum(r['wetEndCells'] for r in rr), 'envelope m3/s', round(sum(r['envelopeDV_m3s_per100m'] for r in rr), 1))
