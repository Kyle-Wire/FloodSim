"""EXP-2026-608: spill level of every hollow cell behind the LaPlace rim (priority flood from held lake cells, 4-neighbour,
lake 1.91 m), on the EXP-2026-603 crop. No solver. Writes results/exp608-sills.json and a map npz for the chart."""
import heapq, json, numpy as np, pathlib
here = pathlib.Path(__file__).parent
T = json.load(open(here / "../results/lip-profile-crop.json")); ny, nx = T["ny"], T["nx"]
z = np.array(T["z"], float).reshape(ny, nx); z[z > 50] = 5.0
hol = np.array(T["hollow"], bool).reshape(ny, nx); lake = np.array(T["lake"], bool).reshape(ny, nx)
LAKE = 1.91
# same domain as hollow.mjs: hollow + held cells within 3 cells of it
dom = hol.copy(); fr = hol.copy()
for _ in range(3):
    g = np.zeros_like(fr); g[1:] |= fr[:-1]; g[:-1] |= fr[1:]; g[:, 1:] |= fr[:, :-1]; g[:, :-1] |= fr[:, 1:]
    fr = g & lake & ~dom; dom |= fr
held = dom & lake
spill = np.full((ny, nx), np.inf); pq = []
for j, i in zip(*np.nonzero(held)): spill[j, i] = -np.inf; heapq.heappush(pq, (-np.inf, j, i))
while pq:
    e, j, i = heapq.heappop(pq)
    if e > spill[j, i]: continue
    for dj, di in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        a, b = j + dj, i + di
        if 0 <= a < ny and 0 <= b < nx and hol[a, b]:
            ne = max(e, z[a, b])
            if ne < spill[a, b]: spill[a, b] = ne; heapq.heappush(pq, (ne, a, b))
still = np.where(hol, np.maximum(0, LAKE - z), 0)
head = np.where(hol, LAKE - spill, np.nan)
reach = hol & (spill < LAKE)
bins = [(-9, 0), (0, 0.01), (0.01, 0.02), (0.02, 0.04), (0.04, 9)]
rows = []
for a, b in bins:
    m = hol & (head > a) & (head <= b) if a > -9 else hol & (head <= 0)
    rows.append(dict(head_cm=f"{a*100:.0f}..{b*100:.0f}" if a > -9 else "<=0 (unreachable)", cells=int(m.sum()), still_m3=round(float(still[m].sum()), 1)))
tot = still.sum()
for r in rows: r["share"] = round(r["still_m3"] / tot, 3)
# controlling sills: distinct spill levels that gate the most volume
lv = np.round(spill[reach], 3); vol = still[reach]
u, inv = np.unique(lv, return_inverse=True); vs = np.bincount(inv, vol)
top = sorted(zip(u.tolist(), vs.tolist()), key=lambda x: -x[1])[:8]
out = dict(exp="FloodSim/EXP-2026-608", lake=LAKE, still_m3=round(float(tot), 1), hollow_cells=int(hol.sum()), bins=rows,
           top_spill_levels=[dict(spill=s, still_m3=round(v, 1)) for s, v in top],
           share_head_le_2cm=round(float(still[reach & (head <= 0.02)].sum() / tot), 3))
json.dump(out, open(here / "results/exp608-sills.json", "w"), indent=1); print(json.dumps(out, indent=1))
np.savez_compressed(here / "results/exp608-sills.npz", spill=np.where(np.isfinite(spill), spill, np.nan), z=z, hollow=hol, held=held)
