"""EXP-2026-417 A1 numbers: Westport S7E0 (stageEdge off) and S7E (on) on one commit, the saved 2c5ad67 S7 as a third
column, and the 3 h CPU reference. Writes benchmarks/surge/results/exp417/exp417-results.json and prints a summary.
  python benchmarks/surge/exp417-report.py <ref dir with gpu-off.json gpu-on.json cpu.json>
"""
import json, os, sys, statistics as stt
import numpy as np

PROJ = os.path.join(os.path.expanduser("~"), "Documents", "FloodSim Projects")
SITE = "CT-1371--1835"
HERE = os.path.dirname(os.path.abspath(__file__))
REF = sys.argv[1] if len(sys.argv) > 1 else None
CORNER = 3  # solver cells (2 m)


def latest(variant):
    d = os.path.join(PROJ, f"Surge {SITE} {variant}", "runs")
    r = sorted(x for x in os.listdir(d) if x[:2] == "20" and os.path.exists(os.path.join(d, x, "surge-score.json")))[-1]
    return os.path.join(d, r)


def grid(run, name):
    hdr = dict(l.split(None, 1) for l in open(os.path.join(run, "grids", name + ".hdr")).read().splitlines() if l.strip())
    nc, nr = int(hdr["ncols"]), int(hdr["nrows"])
    a = np.fromfile(os.path.join(run, "grids", name + ".f32"), dtype="<f4").reshape(nr, nc).astype(np.float64)
    a[a == float(hdr["nodata_value"])] = np.nan
    return a


def to_solver(a, nx, ny):
    """1 m output grid (south row first, as the solver; checked on the Westport edges) -> 2 m solver grid: mean of each 2x2 block, and the block spread."""
    f = a.shape[1] // nx
    b = a[: ny * f, : nx * f].reshape(ny, f, nx, f)
    return np.nanmean(b, axis=(1, 3)), np.nanmax(b, axis=(1, 3)) - np.nanmin(b, axis=(1, 3))


def run_numbers(variant):
    run = latest(variant)
    sm = json.load(open(os.path.join(run, "summary.json"), encoding="utf-8"))
    sc = json.load(open(os.path.join(run, "surge-score.json"), encoding="utf-8"))
    marks = {str(m["id"]): {"model_m": m.get("model"), "observed_m": m.get("observed"), "error_m": m.get("error"), "wet": m.get("wet"), "call": m.get("call")} for m in sc.get("marks", [])}
    b = sm.get("books") or {}
    cpl = sm.get("coupling")
    swmm = None
    if isinstance(cpl, dict):
        swmm = {k: cpl.get(k) for k in ("continuity", "continuityError", "routingError", "runoffError", "swmmContinuity") if k in cpl}
    return run, sm, {"run": os.path.basename(run), "commit": sm.get("commit"), "marks": marks, "edge_peak_m": (sm.get("tide") or {}).get("peak"),
        "edge_cells": (sm.get("tide") or {}).get("edgeCells"), "stageHead": (sm.get("tide") or {}).get("stageHead", False), "stageEdge": (sm.get("tide") or {}).get("stageEdge", False),
        "inflow_entries": len(sm.get("inflow") or []), "drainage": sm.get("drainage"), "swmm": swmm or ("no SWMM in this run: drains off (drainSrc none), so no SWMM continuity error exists" if not cpl else cpl),
        "surface_books": {k: b.get(k) for k in ("initial", "rain", "infil", "outflow", "stored")}, "surface_mass_rel": ((sm.get("results") or {}).get("surfaceMass") or {}).get("rel"), "network": (sm.get("results") or {}).get("network")}


out = {"exp": "FloodSim/EXP-2026-417", "amendment": "A1 (coordinator cmsg_013HE6sc1CeGVyUp17zsv9Um87NRMMbZj1xH9YPydoCZxY): off and on on one commit",
       "runs": {"FLOOD-VDSANDYM-20261216-0005": "S7E0 stageEdge off", "FLOOD-VDSANDYM-20261216-0006": "S7E stageEdge on", "FLOOD-VDSANDYM-20261216-0007": "GPU 3 h probes", "FLOOD-VDSANDYM-20261216-0008": "CPU reference", "failed_or_cancelled": {"FLOOD-VDSANDYM-20261216-0001": "failed before the GPU (no .cache in the new worktree)", "0002-0004": "cancelled with it"}},
       "units": "m (depth, level NAVD88); ratios dimensionless", "data": "DEV: Sandy 2012 marks 5966/5967/5968, Westport CT; modelled (GPU fp32, CPU fp64)"}
cols = {}
for v, key in (("S7E0", "off"), ("S7E", "on"), ("S7", "saved_2c5ad67_off")):
    run, sm, num = run_numbers(v); cols[key] = (run, sm, num); out[key] = num

nx, ny = cols["on"][1]["grid"]["nx"], cols["on"][1]["grid"]["ny"]
# whole map on the 1 m output grids as written (depth there is level minus the 1 m ground, so 2x2 blocks differ)
raw = {k: np.nan_to_num(grid(cols[k][0], "max_depth")) for k in cols}
f = raw["on"].shape[1] // nx
wse = {k: to_solver(grid(cols[k][0], "max_wse"), nx, ny)[0] for k in cols}
fd = {k: to_solver(grid(cols[k][0], "final_depth"), nx, ny)[0] for k in cols}
d = raw["on"] - raw["off"]
NR, NC = d.shape
rr, cc = np.mgrid[0:NR, 0:NC]
corner = np.zeros_like(d, bool)
for c0 in (0, NC - 1):
    for r0 in (0, NR - 1):
        corner |= (np.abs(cc - c0) < CORNER * f) & (np.abs(rr - r0) < CORNER * f)
def ext(x):
    k = int(np.nanargmax(np.abs(x))); return {"max_abs_m": float(np.abs(x).flat[k]), "signed_m": float(x.flat[k]), "at_row_col_1m": [int(k // NC), int(k % NC)]}
out["map_peak_depth_on_minus_off"] = {"all": ext(d), "within_3_cells_of_a_corner": ext(np.where(corner, d, 0)), "away_from_corners": ext(np.where(corner, 0, d)),
    "cells_1m_moved_over_5mm": int((np.abs(d) > 0.005).sum()), "cells_1m_moved_over_5mm_away_from_corners": int(((np.abs(d) > 0.005) & ~corner).sum()),
    "cells_1m_changed_at_all": int((d != 0).sum()), "grid": "max_depth.f32 at 1 m as written; corner zone = within 3 solver cells (6 m) of each box corner"}
out["map_peak_depth_saved_minus_off"] = {"all": ext(raw["saved_2c5ad67_off"] - raw["off"]), "cells_1m_changed_at_all": int((raw["saved_2c5ad67_off"] != raw["off"]).sum())}

if REF:
    G = {s: json.load(open(os.path.join(REF, f"gpu-{s}.json"), encoding="utf-8")) for s in ("off", "on")}
    Cp = json.load(open(os.path.join(REF, "cpu.json"), encoding="utf-8"))
    st = G["off"]["cap"]["stageCells"]
    same = {k: G["off"]["cap"][k] == G["on"]["cap"][k] for k in ("z", "manning", "mask", "infil", "rainField", "h0", "stageCells", "bc")}
    near = lambda k: min(abs(k % nx - ci) + 0 for ci in (0, nx - 1)) <= CORNER and min(abs(k // nx - cj) for cj in (0, ny - 1)) <= CORNER
    cells = []
    for m, k in enumerate(st):
        i, j = k % nx, k // nx
        cells.append({"k": k, "ij": [i, j], "side": "west" if i == 0 else "east" if i == nx - 1 else "south" if j == 0 else "north", "corner": bool(near(k)),
            "max_level_m": {c: float(wse[c][j, i]) for c in wse}, "max_depth_m": {c: float(wse[c][j, i] - G["off"]["cap"]["z"][k]) for c in wse}, "final_depth_1m_block_mean_m": {c: float(fd[c][j, i]) for c in fd}})
    tC = {round(s["t"], 3): s["h"] for s in Cp["samples"]}
    rat = {"off": [], "on": []}
    per_t = []
    for s in ("off", "on"):
        for smp in G[s]["samples"]:
            t = round(smp["t"], 3)
            if t not in tC or t == 0: continue
            for m, k in enumerate(st):
                g, c = smp["h"][m][0], tC[t][m][0]
                if c > 0.01:
                    rat[s].append((t, m, g / c))
    def summ(v, sel=lambda m: True):
        x = [r for (t, m, r) in v if sel(m)]
        return {"n": len(x), "min": min(x), "median": stt.median(x), "max": max(x), "within_0.99_1.01": sum(0.99 <= r <= 1.01 for r in x) / len(x)} if x else None
    for m, cl in enumerate(cells):
        cl["gpu_over_cpu"] = {s: {f"{t:.0f}s": round(r, 5) for (t, mm, r) in rat[s] if mm == m} for s in rat}
        cl["depth_3h_m"] = {"gpu_off": G["off"]["samples"][-1]["h"][m][0], "gpu_on": G["on"]["samples"][-1]["h"][m][0], "cpu": Cp["samples"][-1]["h"][m][0]}
    out["cpu_reference"] = {"window_s": [0, 10800], "sample_every_s": 600, "inputs_identical_off_vs_on": same, "cpu_steps": Cp.get("steps"), "cpu_wall_s": Cp.get("wallS"),
        "gpu_wall_s": {s: G[s].get("wallS") for s in G}, "wet_threshold_cpu_m": 0.01,
        "edge_depth_gpu_off_over_cpu": {"all": summ(rat["off"]), "corner": summ(rat["off"], lambda m: cells[m]["corner"]), "not_corner": summ(rat["off"], lambda m: not cells[m]["corner"])},
        "edge_depth_gpu_on_over_cpu": {"all": summ(rat["on"]), "corner": summ(rat["on"], lambda m: cells[m]["corner"]), "not_corner": summ(rat["on"], lambda m: not cells[m]["corner"])}}
    out["stage_edge_cells"] = cells

dst = os.path.join(HERE, "results", "exp417"); os.makedirs(dst, exist_ok=True)
json.dump(out, open(os.path.join(dst, "exp417-results.json"), "w", encoding="utf-8"), indent=1)
print(json.dumps({k: v for k, v in out.items() if k != "stage_edge_cells"}, indent=1)[:6000])
