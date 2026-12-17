# Core cycle 10 chart: EXP-720 (node-area term vs SWMM's books loss, shaft reading) and EXP-708 A11 (gate vs twin).
import json, sys, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
R = 'benchmarks/core/'
r720 = [json.loads(l) for l in open(R + 'exp720/run720.jsonl') if '"summary"' not in l]
r719 = [json.loads(l) for l in open(R + 'exp719/run719.jsonl') if '"summary"' not in l]
a11 = [json.loads(l) for f in ['gated-a', 'gated-b', 'twin-a', 'twin-b'] for l in open(R + f'exp708/a11/out/{f}.jsonl')]
fig, ax = plt.subplots(1, 3, figsize=(16, 5.2), dpi=150)
a = ax[0]; lo, hi = -2.5, 18
a.plot([lo, hi], [lo, hi], color='#888', lw=1, label='k = 1 (no fit)')
a.scatter([r['nodeAreaM3'] for r in r720 if not r['surcharged']], [r['lossM3'] for r in r720 if not r['surcharged']], s=28, color='#1f77b4', label='720 unseen, below crown')
a.scatter([r['nodeAreaM3'] for r in r720 if r['surcharged']], [r['lossM3'] for r in r720 if r['surcharged']], s=28, color='#d62728', label='720 unseen, surcharged')
a.set(xlabel='node-area term (m³): node storage minus booked conduit storage', ylabel="SWMM's books loss (m³) = raw % x inflow", title='EXP-720: SWMM books error = node-area term\n21 unseen still fills, R² 0.9999, 21/21 within 0.10 m³ / 10 %')
a.legend(fontsize=8, loc='upper left'); a.grid(alpha=.3)
a = ax[1]; s = [r for r in r720 if r['surcharged']]; x = range(len(s))
a.bar([i - 0.2 for i in x], [r['shaftResidM3'] for r in s], 0.4, color='#ff7f0e', label="EXP-701 shaft reading's leftover")
a.bar([i + 0.2 for i in x], [r['residM3'] for r in s], 0.4, color='#2ca02c', label='node-area leftover')
a.axhline(0, color='k', lw=.7); a.set_xticks(list(x)); a.set_xticklabels([f"{r['net']} {int(r['fill']*100)}%" + (' ms0.5' if r['minSurf'] != 1.2 else '') for r in s], rotation=60, fontsize=7)
a.set(ylabel='books left unexplained (m³)', title='Surcharged fills: shaft reading over-reads\n(median |left| 0.38 vs 0.04 m³)'); a.legend(fontsize=8); a.grid(alpha=.3, axis='y')
a = ax[2]; vs = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6']
g = {r['variant']: r for r in a11 if not r['twin'] and r['rule'] == 'stage'}; t = {r['variant']: r for r in a11 if r['twin'] and r['rule'] == 'stage'}
x = range(len(vs))
a.bar([i - 0.27 for i in x], [g[v]['residM3'] for v in vs], 0.27, color='#9467bd', label='gated (A10 build), after node-area')
a.bar([i for i in x], [t[v]['residM3'] for v in vs], 0.27, color='#8c564b', label='no-gate twin, after node-area')
a.bar([i + 0.27 for i in x], [g[v]['residM3'] - t[v]['residM3'] for v in vs], 0.27, color='#17becf', label='gate excess E = gated - twin')
a.axhspan(-0.10, 0.10, color='#2ca02c', alpha=.08, label='pass band ±0.10 m³'); a.axhline(0.37, color='#d62728', ls='--', lw=1, label="A10's '0.37 m³' (H2 expected +0.3..0.4)")
a.set_xticks(list(x)); a.set_xticklabels(vs); a.set(ylabel='m³', ylim=(-0.25, 0.45), title='EXP-708 A11: held tide, gate vs no-gate twin\n(stage rule; local rule identical) PASS')
a.legend(fontsize=7, loc='upper right'); a.grid(alpha=.3, axis='y')
fig.text(0.01, 0.005, 'Modelled (SWMM 5.2.4 vendored; A10 = scratch patched build, not vendored). Cloud CPU, 16 Dec 2026. FloodSim Core cycle 10, branch claude/project-thread-gbbmk3. Sandbox cases only (DEV).', fontsize=7, color='#555')
plt.tight_layout(rect=(0, 0.02, 1, 1)); plt.savefig(sys.argv[1]); print('saved', sys.argv[1])
