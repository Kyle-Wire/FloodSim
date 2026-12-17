# Core cycle 12 chart: EXP-708 A14 (V4 replay), EXP-722 (stageEdge reach), EXP-723 (tidal books readings). Modelled only.
import json, sys, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
R = 'benchmarks/'
def tsv(f):
    L = open(f).read().splitlines()[1:]; return [int(r.split('\t')[0]) for r in L], [float(r.split('\t')[1]) for r in L], [float(r.split('\t')[3]) for r in L]
fig, ax = plt.subplots(1, 3, figsize=(17, 5.2), gridspec_kw={'width_ratios': [1.6, 1, 1]})
a = ax[0]
for f, lab, c, ls in [('core/exp708/a12/out/v4-a10.tsv', 'A10 patch (end capped at crown)', '#c0392b', '-'), ('core/exp708/a12/out/v4-control.tsv', 'unpatched control (orifice + rule)', '#555', '--'),
                      ('core/exp708/a14/v4-twin.tsv', 'dead-end twin (gate never opens)', '#999', ':'), ('core/exp708/a14/v4-stub.tsv', 'A14 stub gate (no patch)', '#1f77b4', '-')]:
    t, h, tide = tsv(R + f); a.plot([x / 3600 for x in t], h, ls, color=c, lw=2 if 'A14' in lab else 1.4, label=lab)
a.plot([x / 3600 for x in t], tide, color='#2ca02c', lw=1, alpha=.7, label='tide (stage given)')
a.axvspan(8400 / 3600, 10800 / 3600, color='#f5e6a8', alpha=.5, lw=0); a.text(9600 / 3600, 1.62, 'gate reopens', ha='center', fontsize=9)
a.set_xlim(1.5, 3.6); a.set_ylim(0.2, 1.7); a.set_xlabel('time, h'); a.set_ylabel('upstream manhole J0 head, m')
a.set_title('EXP-708 A14: V4 falling tide, SWMM alone (modelled)\nreopening: stub within 0.017 m of control; held: stub 0.09 m below twin', fontsize=10); a.legend(fontsize=8, loc='lower left'); a.grid(alpha=.3)
b = ax[1]; d = json.load(open(R + 'core/exp722/results.json'))['stageEdgeReach']['rows']
labs = ['plain', 'friction', 'stageHead', 'both']; import numpy as np
for k, (sc, c) in enumerate([('weir', '#1f77b4'), ('diag', '#ff7f0e')]):
    v = [max(r['maxDh'], 1e-9) for r in d if r['scene'] == sc]
    b.bar(np.arange(4) + k * 0.38, v, 0.38, color=c, label=sc + (' (walled step)' if sc == 'weir' else ' (45-degree corner)'))
b.set_yscale('log'); b.set_ylim(5e-10, 3e-3); b.set_xticks(np.arange(4) + .19, labs); b.axhline(1e-9, color='k', lw=.6)
b.text(0.19, 2e-9, 'bit-identical', ha='center', fontsize=8); b.set_ylabel('max |h on - h off|, m (120 s)')
b.set_title('EXP-722: stageEdge on vs off, SwiftShader GPU\nacts only with stageHead or thin-film friction', fontsize=10); b.legend(fontsize=8); b.grid(alpha=.3, axis='y')
c = ax[2]; e = {r['mode']: r['books'] for r in json.load(open(R + 'tidal/c4/exp312/exp312-723.json'))['runs']}
keys = [('errorPct', 'raw'), ('fullyCorrectedPct', 'fully corr.'), ('bookedPct', 'bookedPct (717)'), ('nodePct', 'nodePct (721)')]
for k, (m, col) in enumerate([('S', '#1f77b4'), ('H', '#9467bd')]):
    c.bar(np.arange(4) + k * 0.38, [e[m][q] for q, _ in keys], 0.38, color=col, label=m + (' startStage' if m == 'S' else ' startStage + held rule'))
c.axhspan(-1, 1, color='#2ca02c', alpha=.12, lw=0); c.text(3.2, 0.75, "tidal's +-1 % line", fontsize=8, ha='right')
c.set_ylim(-3, 3); c.text(0.6, 2.75, 'H raw +12.1 %', fontsize=8); c.set_xticks(np.arange(4) + .19, [l for _, l in keys], fontsize=8); c.set_ylabel('SWMM books error, % of inflow')
c.set_title('EXP-723: tidal build B, 12 h around high water\nS closes to -0.04 % with the node-area term', fontsize=10); c.legend(fontsize=8, loc='lower right'); c.grid(alpha=.3, axis='y')
fig.text(0.01, 0.01, 'FloodSim branch claude/project-thread-47ol78, vendored SWMM 5.2.4 wasm; all values modelled (synthetic sandbox + EXP-305 A3 network, Inwood 01311850 tide 17-19 Apr 2026). Core cycle 12, 17 Dec 2026.', fontsize=7.5)
plt.tight_layout(rect=(0, 0.03, 1, 1)); plt.savefig(sys.argv[1], dpi=130)
