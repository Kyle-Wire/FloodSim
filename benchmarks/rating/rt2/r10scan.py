# RT-2 Revision 10 redo scan (no level read): for a filed run, count wet cells (max depth > 5 cm, the run's 1 m output grid)
# on the entry-side grid edge outside the channel span the old app closed. The span is rebuilt with entryEdge's old rule
# (lowest edge cell within reach 8 m of the inflow, run of edge cells up to 1.5 m higher, +10 m each side, max 1000 m) on
# the model's cell size, from the 3DEP ground (4 m, diag-setup.mjs) because the built model's zSurf is not saved.
import json, sys, numpy as np
id_ = sys.argv[1]; D = "C:/Users/kylew/rt2-runner/r10"
m = json.load(open(f"{D}/{id_}.json")); g = m["depthGrid"]; import os; F = float(json.load(open(os.path.join(os.path.dirname(os.path.dirname(m["depth"])), "summary.json"), encoding="utf8"))["grid"]["cellM"])
h = np.fromfile(m["depth"], dtype="<f4").reshape(g["ny"], g["nx"]); wet = h > 0.05
cs, x0, y0 = g["cs"], g["x0"], g["y0"]; W, H = g["nx"] * cs, g["ny"] * cs; ytop = y0 + H
dm = m["dem"]; z = np.fromfile(f"{D}/{id_}.dem.f32", dtype="<f4").reshape(dm["ny"], dm["nx"])
ix, iy = m["inflow"]; I, J = ix - x0, ytop - iy  # metres from the west edge and from the top
sides = {"west": I, "east": W - I, "north": J, "south": H - J}; side = min(sides, key=sides.get)
# along-edge position (m) of a point, and the edge profile on the model grid (cells of F m)
L = H if side in ("west", "east") else W; p_in = J if side in ("west", "east") else I
n = int(round(L / F)); pc = (np.arange(n) + 0.5) * F
def demAt(px, py):  # px from west, py from top, metres
    c = np.clip((px // dm["dx"]).astype(int), 0, dm["nx"] - 1); r = np.clip((py // dm["dx"]).astype(int), 0, dm["ny"] - 1); return z[r, c]
inset = F / 2
if side == "west": zs = demAt(np.full(n, inset), pc)
elif side == "east": zs = demAt(np.full(n, W - inset), pc)
elif side == "north": zs = demAt(pc, np.full(n, inset))
else: zs = demAt(pc, np.full(n, H - inset))
ok = np.isfinite(zs) & (zs > -1000)
reach, R = 8, 8 / F; ps = int(p_in // F)
cand = [p for p in range(int(np.floor(ps - R)), int(np.ceil(ps + R)) + 1) if 0 <= p < n and ok[p]]
lo = min(cand, key=lambda p: zs[p]); top = zs[lo] + 1.5; wMax = round(1000 / F)
a = b = lo
while a - 1 >= 0 and ok[a - 1] and zs[a - 1] <= top and b - a < wMax: a -= 1
while b + 1 < n and ok[b + 1] and zs[b + 1] <= top and b - a < wMax: b += 1
mg = int(np.ceil(10 / F)); s0, s1 = max(0, a - mg) * F, (min(n - 1, b + mg) + 1) * F  # closed span, metres along the edge
# wet edge cells on the output grid along that side
if side == "west": e = wet[:, 0]
elif side == "east": e = wet[:, -1]
elif side == "north": e = wet[0, :]
else: e = wet[-1, :]
q = (np.arange(e.size) + 0.5) * cs; wq = q[e]
out = int(((wq < s0) | (wq >= s1)).sum()); out50 = int(((wq < s0 - 50) | (wq >= s1 + 50)).sum())
dist = np.where(wq < s0, s0 - wq, wq - s1 + cs)[(wq < s0) | (wq >= s1)]
print(json.dumps({"outsideDistM": sorted(set(int(np.ceil(d)) for d in dist))[:12], "maxOutsideDistM": int(np.ceil(dist.max())) if dist.size else 0}))
print(json.dumps({"site": id_, "run": m["run"], "entrySide": side, "rt1EntrySide": m["entrySide"], "modelCellM": F,
  "closedSpanM": [round(s0), round(s1)], "channelWidthM": round((b - a + 1) * F), "inflowAlongM": round(p_in),
  "wetEdgeCells": int(e.sum()), "wetEdgeCellsOutside": out, "wetEdgeCellsOutsideSpanPlus50m": out50}))
