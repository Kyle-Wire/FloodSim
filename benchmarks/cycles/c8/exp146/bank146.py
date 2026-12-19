# FloodSim/EXP-2026-146 A1 (c), DEM part (CPU, no level read, no comparison with e). Bank rule as fixed in the proposal
# (c3ea695): along the run's gauge-section faces, on the run's own 2 m ground: channel low = the minimum ground; each bank = the
# maximum ground within W_bf/2 + 20 m of the low on that side; bank = the lower of the two; depth = bank - low.
# Face ground = the lower of the two cells' z beside the face (cells outside the solver mask are left out).
#   python bank146.py <ground dir> <out json> [W_bf m, default 30]
# <ground dir> holds ground-*.json from ground146.mjs, and optionally the Red Clay A4 export (app-meta.json + app-z.bin + app-mask.bin).
import sys, os, json, glob, math
import numpy as np
from pyproj import Transformer
G, OUT = sys.argv[1], sys.argv[2]; WBF = float(sys.argv[3]) if len(sys.argv) > 3 else 30.0
recs = [json.load(open(f, encoding='utf-8')) for f in sorted(glob.glob(os.path.join(G, 'ground-*.json')))]
A4 = os.environ.get('A4_DIR')
if A4:  # Red Clay held: the solver grid read on 19 Dec for the A4 review (run FLOOD-PHL-20261219-0014), same layout as the scored run
    M = json.load(open(os.path.join(A4, 'app-meta.json'), encoding='utf-8')); nx, ny = M['nx'], M['ny']
    z = np.fromfile(os.path.join(A4, 'app-z.bin'), '<f4').reshape(ny, nx); m = np.fromfile(os.path.join(A4, 'app-mask.bin'), 'u1').reshape(ny, nx)
    L = next(k for k, d in enumerate(M['lines']['defs']) if 'gauge' in d['name'].lower()); fz = lambda i, j: (float(z[j, i]), int(m[j, i])) if 0 <= i < nx and 0 <= j < ny else (None, 0)
    faces = []
    for q in M['lines']['faces']:
        if q['line'] != L: continue
        a = (q['i'] - 1, q['j']) if q['axis'] == 0 else (q['i'], q['j'] - 1); (zA, mA), (zB, mB) = fz(*a), fz(q['i'], q['j'])
        faces.append({'i': q['i'], 'j': q['j'], 'axis': q['axis'], 'zA': zA, 'zB': zB, 'mA': mA, 'mB': mB})
    recs.append({'project': 'RT-3 01480015 A join tide area held', 'nx': nx, 'ny': ny, 'cellM': M['cellM'], 'fine': M['fine'], 'line': {'name': M['lines']['defs'][L]['name'], 'ends': M['lines']['defs'][L]['ends']}, 'faces': faces, 'from': 'A4 export (run -0014)'})
out = []
for r in recs:
    d, f = r['cellM'], r['fine']; tr = Transformer.from_crs(4326, 32600 + int(f['zone']), always_xy=True)
    Ln = None  # chainage: face centres projected on their own principal axis (the line ends in run.lines are not used)
    pts = []
    for q in r['faces']:
        zs = [zz for zz, mm in ((q['zA'], q['mA']), (q['zB'], q['mB'])) if zz is not None and mm]
        if not zs: continue
        # face centre: x-face (axis 0) at x0 + i d, cell-row centre; y-face (axis 1) at y1 - j d, cell-column centre
        x = f['x0'] + (q['i'] if q['axis'] == 0 else q['i'] + 0.5) * d; y = f['y1'] - (q['j'] + 0.5 if q['axis'] == 0 else q['j']) * d
        pts.append((x, y, min(zs)))
    XY = np.array([(p[0], p[1]) for p in pts]); c0 = XY.mean(0); w, V = np.linalg.eigh(np.cov((XY - c0).T)); u = V[:, -1]
    pts = sorted(((float((p[0] - c0[0]) * u[0] + (p[1] - c0[1]) * u[1]), p[2], p[0], p[1]) for p in pts)); Ln = pts[-1][0] - pts[0][0]
    s = np.array([p[0] for p in pts]); g = np.array([p[1] for p in pts]); k = int(np.argmin(g)); lo = float(g[k]); R = WBF / 2 + 20
    left = g[(s < s[k]) & (s >= s[k] - R)]; right = g[(s > s[k]) & (s <= s[k] + R)]
    bl = float(left.max()) if len(left) else None; br = float(right.max()) if len(right) else None; bank = min(b for b in (bl, br) if b is not None) if (bl is not None or br is not None) else None
    w2 = np.abs(s - s[k]) <= WBF / 2; md = float(np.mean(bank - g[w2])) if bank is not None else None; mdc = float(np.mean(np.maximum(0, bank - g[w2]))) if bank is not None else None  # 408058b: mean depth over the cells within W_bf/2 of the low
    out.append({'project': r['project'], 'from': r.get('from', 'ground146.mjs'), 'section': r['line']['name'], 'section_len_m': round(Ln, 1), 'low_at_utm': [round(pts[k][2], 1), round(pts[k][3], 1)], 'faces_used': len(pts),
                'channel_low_m': round(lo, 3), 'low_at_chainage_m': round(float(s[k]), 1), 'W_bf_m': WBF, 'search_m': R,
                'bank_left_m': None if bl is None else round(bl, 3), 'bank_right_m': None if br is None else round(br, 3), 'bank_m': None if bank is None else round(bank, 3),
                'dem_depth_below_bank_m': None if bank is None else round(bank - lo, 3), 'dem_mean_depth_m': None if md is None else round(md, 3), 'dem_mean_depth_clip0_m': None if mdc is None else round(mdc, 3), 'mean_cells': int(w2.sum()), 'both_banks_inside_window': bool(len(left) > 0 and len(right) > 0 and abs(s[k] - s[0]) >= R and abs(s[-1] - s[k]) >= R)})
json.dump({'rule': 'c3ea695: low = min ground on the gauge-section faces; bank each side = max ground within W_bf/2 + 20 m of the low; bank = lower; depth = bank - low',
           'face_ground': 'lower of the two solver cells beside each face, masked cells left out (m NAVD88, the app\'s own 2 m bed)', 'sites': out}, open(OUT, 'w', encoding='utf-8'), indent=1)
for o in out: print(o['project'], '| low', o['channel_low_m'], 'bank', o['bank_m'], '(L', o['bank_left_m'], 'R', o['bank_right_m'], ') depth', o['dem_depth_below_bank_m'], '| faces', o['faces_used'], '| window inside section', o['both_banks_inside_window'])
