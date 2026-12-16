"""SLR cycle 3 chart (EXP-2026-606/607/609): is the slow LaPlace hollow fill physics or the solver's numerics?"""
import glob, json, sys
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
R = "benchmarks/slr/sandbox/results/"
A = json.load(open(sorted(glob.glob(R + "hollow-A-n0.035-2026-12-12T21*.json"))[-1]))
thin = sorted(glob.glob(R + "hollow-A-thin-n0.035-*.json")); TH = json.load(open(thin[-1])) if thin else None
REF = {n: json.load(open(R + f"exp609-inertial-hollow-n{n}.json")) for n in ("0.035", "0.02", "0.07") if glob.glob(R + f"exp609-inertial-hollow-n{n}.json")}
fig, ax = plt.subplots(1, 3, figsize=(16, 4.9), dpi=150)
a = ax[0]
ref = lambda n: json.load(open(R + f"exp607/ref-h{n}.json"))["out"]
sol = lambda f: [json.loads(l) for l in open(R + "exp607/" + f) if '"t"' in l]
for h, c in (("0.09", "#2471a3"), ("0.05", "#7fb3d5")):
    r = ref(h); a.plot([x["t"] / 3600 for x in r], [x["front"] for x in r], "-", color=c, lw=2.5, alpha=0.5, label=f"independent reference, fed {float(h)*100:.0f} cm deep")
    s = sol(f"solver-h{h}.jsonl"); a.plot([x["t"] / 3600 for x in s], [x["front"] for x in s], "o", color=c, label=f"FloodSim champion, {float(h)*100:.0f} cm (within 3 %)")
for f, c, lab in (("solver-relief0.02-h0.09.jsonl", "#e67e22", "champion, 9 cm, ±2 cm bumpy ground"), ("solver-relief0.05-h0.09.jsonl", "#c0392b", "champion, 9 cm, ±5 cm bumpy ground")):
    s = sol(f); a.plot([x["t"] / 3600 for x in s], [x["front"] for x in s], "s--", color=c, ms=4, label=lab)
a.set_xlabel("hours"); a.set_ylabel("how far the water edge has run, m"); a.set_ylim(0, 620)
a.set_title("607: on a flat field the solver runs the water\nhundreds of metres in 2 h, matching the reference", fontsize=10); a.legend(fontsize=7); a.grid(alpha=0.3)
b = ax[1]
b.plot([s["t"] / 3600 for s in A["series"]], [s["hollowV"] for s in A["series"]], "-o", color="#2471a3", label="FloodSim champion (605)")
if TH: b.plot([s["t"] / 3600 for s in TH["series"]], [s["hollowV"] for s in TH["series"]], "-s", color="#8e44ad", label="champion + thin-film fix (606)")
for n, c, ls in (("0.035", "#27ae60", "-"), ("0.02", "#27ae60", ":"), ("0.07", "#27ae60", "--")):
    if n in REF:
        S = [{"t": 0, "hollowV": 0}] + REF[n]["series"]; b.plot([s["t"] / 3600 for s in S], [s["hollowV"] for s in S], ls, color=c, lw=2, label=f"independent 2D model (609), Manning {n}" + (" (same as champion)" if n == "0.035" else ""))
b.axhline(512, color="#555", ls=":", lw=1); b.text(0.03, 530, "'physics' line: reference within 1.5x of champion", fontsize=7, color="#555")
b.set_xlabel("hours with the lake held at 1.91 m"); b.set_ylabel("water in the hollow, m³ (still water holds 20,391)"); b.set_xlim(0, 2.05)
b.set_title("606/609: on the real hollow an independent model\nis just as slow: the slow fill is physics", fontsize=10); b.legend(fontsize=7, loc="upper left"); b.grid(alpha=0.3)
c_ = ax[2]; labs = ["0-2", "2-5", "5-10", "10-20", "20-30", "30-60", "60+"]; x = range(len(labs)); w = 0.4
c_.bar([i - w / 2 for i in x], A["series"][-1]["wetByBand"], w, color="#2471a3", label="champion at 2 h")
if "0.035" in REF: c_.bar([i + w / 2 for i in x], REF["0.035"]["series"][-1]["wetByBand"], w, color="#27ae60", label="independent model at 2 h")
c_.set_xticks(list(x)); c_.set_xticklabels(labs); c_.set_xlabel("metres behind the rim"); c_.set_ylabel("share of hollow cells wet (> 1 cm)"); c_.set_ylim(0, 1)
c_.set_title("Both models leave the same pattern:\nwet at the rim, a thin creep across the field", fontsize=10); c_.legend(fontsize=8); c_.grid(alpha=0.3, axis="y")
fig.text(0.01, 0.01, "Sea-level rise cycle 3. LaPlace, Louisiana tract: 3DEP 1 m 2021 lidar, rim cells held at 1.91 m, no soaking. Sandboxes on planted and real terrain, no observations. Reference = local-inertial scheme (de Almeida et al. 2012), written fresh.", fontsize=7, color="#555")
fig.tight_layout(rect=(0, 0.03, 1, 1)); out = sys.argv[1]; fig.savefig(out); print("wrote", out)
