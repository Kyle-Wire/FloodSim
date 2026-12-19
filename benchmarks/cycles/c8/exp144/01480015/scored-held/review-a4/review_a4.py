"""Independent A4 review of EXP-2026-144 Red Clay A3 run (fresh code). Reads only review-data/ and run-extract.json.
Never reads levels/gauge files, never forms ground+depth."""
import json, gzip, sys
from collections import deque
import numpy as np, pandas as pd
from pyproj import Transformer

D = '/home/user/FloodSim/benchmarks/cycles/c8/exp144/01480015/scored-held/review-data/'
G = json.load(open(D + 'grid.json'))['solverGrid']
NX, NY, C, X0, Y1 = G['nx'], G['ny'], G['cellM'], G['x0_west_m'], G['y1_north_m']
CL = json.load(open(D + 'control-lines.json'))
BC = json.load(open(D + 'boundary-cells.json'))
RX = json.load(open('/tmp/a4review/run-extract.json'))
df = pd.read_csv(D + 'edge-band.csv.gz')
for c in ['max_depth_m', 'max_speed_ms', 'max_dv_m2s']:
    df[c + '0'] = df[c].fillna(0.0)
out = {}
P = lambda *a: print(*a)

# ---------- (ii) books
b = RX['books']
res = b['inflow'] + b['initial'] + b['rain'] - b['outflow'] - b['stored'] - b['infil']
out['books'] = dict(residual_m3=res, pct_of_inflow=100 * res / b['inflow'],
                    pct_of_inflow_plus_initial=100 * res / (b['inflow'] + b['initial']))
P('(ii) books', out['books'])

# ---------- (i) geometry
tr = Transformer.from_crs(4326, G and 32618, always_xy=True)
def ij(lon, lat):
    x, y = tr.transform(lon, lat)
    return (x - X0) / C - 0.5, (Y1 - y) / C - 0.5
lines = {f['properties']['name']: f['geometry']['coordinates'] for f in CL['analysisGeojson']['features']}
oi = [d['name'] for d in CL['defs']].index('outlet section')
of = [f for f in CL['faces'] if f['line'] == oi]
ends_ij = [ij(*p) for p in lines['outlet section']]
fi = np.array([f['i'] for f in of]); fj = np.array([f['j'] for f in of])
west_face = of[int(np.argmin(fi))]; east_face = of[int(np.argmax(fi))]
outc = BC['outletStage']['cells']; held = BC['heldSide']['cells']
infl = {f['name']: f['cells'] for f in BC['inflows']}
def jrange(cells): return (min(c['j'] for c in cells), max(c['j'] for c in cells))
def irange(cells): return (min(c['i'] for c in cells), max(c['i'] for c in cells))
geo = dict(outlet_line_faces=len(of), outlet_line_ends_ij_from_lonlat=ends_ij,
           face_i_range=(int(fi.min()), int(fi.max())), face_j_range=(int(fj.min()), int(fj.max())),
           west_end_face=west_face, east_end_face=east_face,
           outlet_cells_i=irange(outc), outlet_cells_j=jrange(outc),
           held_cells_i=irange(held), held_cells_j=jrange(held),
           whiteclay_i=irange(infl['White Clay Creek']), whiteclay_j=jrange(infl['White Clay Creek']),
           redclay_i=irange(infl['Red Clay Creek']), redclay_j=jrange(infl['Red Clay Creek']))
# line j at each i (from faces) and the line's distance north of the south edge
linej = {}
for f in of:
    jj = f['j'] if f['axis'] == 1 else f['j']
    linej.setdefault(f['i'], []).append(jj)
lj = np.array([np.mean(v) for k, v in sorted(linej.items())])
geo['line_north_of_south_edge_m'] = (float((NY - lj.max()) * C), float((NY - lj.min()) * C))
# connectivity inside the band, blocked by outlet-line faces
blocked = set()
for f in of:
    if f['axis'] == 0: blocked.add(((f['i'] - 1, f['j']), (f['i'], f['j'])))
    else: blocked.add(((f['i'], f['j'] - 1), (f['i'], f['j'])))
def isblk(a, b2): return (a, b2) in blocked or (b2, a) in blocked
openset = set(zip(df.i[df['mask'] == 1], df.j[df['mask'] == 1]))
inband = set(zip(df.i, df.j))
def fill(seeds):
    seen = set(s for s in seeds if s in openset); q = deque(seen); leak = set()
    while q:
        a = q.popleft()
        for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (a[0] + di, a[1] + dj)
            if not (0 <= n[0] < NX and 0 <= n[1] < NY): continue
            if isblk(a, n): continue
            if n not in inband: leak.add(a); continue   # region touches the band's inner limit: unknown beyond
            if n in openset and n not in seen: seen.add(n); q.append(n)
    return seen, leak
reg, leak = fill([(c['i'], c['j']) for c in outc])
wc = [(c['i'], c['j']) for c in infl['White Clay Creek']]; rc = [(c['i'], c['j']) for c in infl['Red Clay Creek']]
hs = [(c['i'], c['j']) for c in held]
geo['outlet_side_region_cells'] = len(reg)
geo['outlet_side_region_touches_band_inner_limit_cells'] = len(leak)
geo['whiteclay_cells_on_outlet_side'] = sum(c in reg for c in wc)
geo['whiteclay_cells_total'] = len(wc)
geo['redclay_cells_on_outlet_side'] = sum(c in reg for c in rc)
geo['held_cells_on_outlet_side'] = sum(c in reg for c in hs)
# wet cells in the outlet-side region and the wet path linking White Clay to the outlet
dfi = df.set_index(['i', 'j'])
wetreg = [c for c in reg if dfi.at[c, 'max_depth_m0'] > 0.05]
geo['outlet_side_region_wet_cells'] = len(wetreg)
# gaps: open cells between the line ends and the box edges, on the end rows
def rowopen(j, i0, i1): return [i for i in range(i0, i1 + 1) if (i, j) in openset]
geo['open_cells_west_of_line_on_end_row'] = rowopen(west_face['j'], 0, west_face['i'] - 1)
geo['open_cells_east_of_line_on_end_row_count'] = len(rowopen(east_face['j'], east_face['i'] + 1, NX - 1))
out['geometry'] = geo
P('(i)', json.dumps(geo, default=str, indent=1))

# ---------- (iii) held-edge leak bound
hj = sorted(c['j'] for c in held); hi = held[0]['i']
assert all(c['i'] == hi for c in held) and hi == NX - 1
step3_total = 45.59 * (1 + 1.516)
lim = 0.05 * step3_total
leakb = {}
for off_m in (0, 2, 6, 10, 20):
    ii = hi - int(round(off_m / C))   # cell whose centre is off_m+1 m from the edge line
    sub = df[(df.i == ii) & (df.j.isin(hj))].copy()
    sub['st'] = sub.j // 50   # 100 m stretches
    g = sub.groupby('st')
    Lstretchmax = float((g['max_dv_m2s0'].max() * 100).sum())          # stretch max x 100 m
    Lcells = float((sub['max_dv_m2s0'] * C).sum())                       # sum per 2 m cell
    Lsep = float((sub['max_depth_m0'] * sub['max_speed_ms0'] * C).sum())  # separate maxima (looser)
    leakb[off_m] = dict(i=ii, cells=len(sub), wet_gt5cm=int((sub.max_depth_m0 > 0.05).sum()),
                        open=int((sub['mask'] == 1).sum()),
                        max_depth=float(sub.max_depth_m0.max()), max_speed=float(sub.max_speed_ms0.max()),
                        max_dv=float(sub.max_dv_m2s0.max()),
                        L_stretchmax_x100m=Lstretchmax, L_sum_cells=Lcells, L_depth_x_speed_sep=Lsep)
out['held_leak'] = dict(limit_m3s=lim, step3_both=step3_total, by_offset_m=leakb)
P('(iii) limit', lim); [P(' ', k, v) for k, v in leakb.items()]
# whole held-side region inside 20 m: max over all band cells near east edge in held rows
near = df[(df.i >= hi - 10) & (df.j.isin(hj))]
out['held_leak']['within20m_max_dv'] = float(near.max_dv_m2s0.max())

# ---------- (iv) wet open edge cells by edge
edges = dict(north=df.j == 0, south=df.j == NY - 1, west=df.i == 0, east=df.i == NX - 1)
iv = {}
for name, m in edges.items():
    e = df[m]
    op = e[(e['mask'] == 1) & (e.wall == 0)]
    other = op[op.inflow.isna() & (op.outlet_stage == 0) & (op.held_side == 0)]
    iv[name] = dict(cells=len(e), open=len(op), inflow=int(op.inflow.notna().sum()),
                    outlet=int((op.outlet_stage == 1).sum()), held=int((op.held_side == 1).sum()),
                    open_other=len(other), open_other_wet=int((other.max_depth_m0 > 0.05).sum()),
                    wet_inflow=int((op.inflow.notna() & (op.max_depth_m0 > 0.05)).sum()),
                    wet_outlet=int(((op.outlet_stage == 1) & (op.max_depth_m0 > 0.05)).sum()),
                    wet_held=int(((op.held_side == 1) & (op.max_depth_m0 > 0.05)).sum()),
                    wet_any_depth_gt0_other=int((other.max_depth_m0 > 0).sum()))
out['edges'] = iv
P('(iv)'); [P(' ', k, v) for k, v in iv.items()]
# trying to rebuild the 1,099 "side" count
eb = df[df.i >= NX - 2]
cand = {
 'east_2cols_wet': int((eb.max_depth_m0 > 0.05).sum()),
 'east_col_wet_any': int((df[df.i == NX - 1].max_depth_m0 > 0).sum()),
 'held_wet_any_depth': int((df[df.held_side == 1].max_depth_m0 > 0).sum()),
}
for k in (1, 2, 3, 5):
    s = df[((df.i >= NX - k) | (df.i < k) | (df.j < k) | (df.j >= NY - k))]
    s = s[(s['mask'] == 1) & s.inflow.isna() & (s.outlet_stage == 0)]
    cand[f'ring{k}_open_nonin_nonout_wet'] = int((s.max_depth_m0 > 0.05).sum())
    cand[f'ring{k}_open_nonin_nonout_wetany'] = int((s.max_depth_m0 > 0).sum())
out['side_1099_candidates'] = cand
P('1099 candidates', cand)

# ---------- (v) other checks
v = {}
v['sink_cells'] = int(df.sink.sum())
v['mask_vs_wall_inconsistent'] = int(((df['mask'] == 1) == (df.wall == 1)).sum())
v['wall_cells_wet'] = int(((df.wall == 1) & (df.max_depth_m0 > 0)).sum())
# wet open cells touching a wall cell (4-neighbour), within the band
wallset = set(zip(df.i[df.wall == 1], df.j[df.wall == 1]))
wet = df[(df['mask'] == 1) & (df.max_depth_m0 > 0.05)]
touch = [(r.i, r.j, r.max_depth_m0, r.max_speed_ms0) for r in wet.itertuples()
         if any((r.i + a, r.j + bb) in wallset for a, bb in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
v['wet_open_cells_touching_wall'] = len(touch)
if touch:
    t = np.array([[x[2], x[3]] for x in touch])
    v['touching_wall_max_depth'] = float(t[:, 0].max()); v['touching_wall_max_speed'] = float(t[:, 1].max())
    v['touching_wall_depth_gt_0p5'] = int((t[:, 0] > 0.5).sum())
hc = df[df.held_side == 1]
v['held_cells_in_band'] = len(hc)
v['held_wet_gt5cm'] = int((hc.max_depth_m0 > 0.05).sum())
v['held_max_speed'] = float(hc.max_speed_ms0.max()); v['held_max_dv'] = float(hc.max_dv_m2s0.max())
v['held_ground_range'] = (float(hc.ground_m.min()), float(hc.ground_m.max()))
v['held_cells_ground_below_0p97'] = int((hc.ground_m < 0.97).sum())  # cells the fixed tide level covers
oc = df[df.outlet_stage == 1]
v['outlet_cells_in_band'] = len(oc); v['outlet_max_speed'] = float(oc.max_speed_ms0.max())
v['outlet_flux_proxy_sum_dv_x2m'] = float((oc.max_dv_m2s0 * C).sum())
out['other'] = v
P('(v)', v)
json.dump(out, open('/tmp/a4review/out/review_a4.json', 'w'), indent=1, default=str)

# where the outlet-side region runs past the band (unknown beyond), and the end gaps' flow
lk = np.array(sorted(leak))
out['geometry']['region_exits_band_at'] = dict(
    west=int(((lk[:, 0] < 100)).sum()), east=int((lk[:, 0] >= NX - 100).sum()),
    west_j=(int(lk[lk[:, 0] < 100][:, 1].min()), int(lk[lk[:, 0] < 100][:, 1].max())) if (lk[:, 0] < 100).any() else None,
    east_j=(int(lk[lk[:, 0] >= NX - 100][:, 1].min()), int(lk[lk[:, 0] >= NX - 100][:, 1].max())) if (lk[:, 0] >= NX - 100).any() else None)
wg = df[(df.j == west_face['j']) & (df.i < west_face['i']) & (df['mask'] == 1)]
out['geometry']['west_gap'] = dict(cells=len(wg), width_m=len(wg) * C, sum_maxdv_x2m=float((wg.max_dv_m2s0 * C).sum()))
eg = df[(df.j == east_face['j']) & (df.i > east_face['i']) & (df['mask'] == 1)]
out['geometry']['east_gap'] = dict(cells=len(eg), width_m=len(eg) * C, wet=int((eg.max_depth_m0 > 0.05).sum()),
                                   sum_maxdv_x2m=float((eg.max_dv_m2s0 * C).sum()))
so = df[(df.j == NY - 1) & (df['mask'] == 1) & (df.outlet_stage == 0)]
out['edges']['south_nonoutlet_ground'] = dict(min=float(so.ground_m.min()), median=float(so.ground_m.median()),
                                              below_0p97=int((so.ground_m < 0.97).sum()))
P('extra', out['geometry']['region_exits_band_at'], out['geometry']['west_gap'], out['geometry']['east_gap'], out['edges']['south_nonoutlet_ground'])
json.dump(out, open('/tmp/a4review/out/review_a4.json', 'w'), indent=1, default=str)
