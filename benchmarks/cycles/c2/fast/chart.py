"""Cycle 2 fast-loop chart: per DEV site, RT-3 A vs G1 (and G12 at bridge sites) error. python chart.py fast.json out.png"""
import json, sys
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
d = json.load(open(sys.argv[1])); S = d['sites']
fig, ax = plt.subplots(figsize=(10, 5.2), dpi=150)
x = range(len(S)); w = 0.27
for k, (key, col, lab) in enumerate([('A', '#9aa5b1', 'RT-3 A (no carve)'), ('G1', '#2b6cb0', 'G1 flight-day channel'), ('G12', '#d97706', 'G1 + G2 bridge scour')]):
    xs = [i + (k - 1) * w for i in x]; ys = [s.get(key) for s in S]
    ax.bar([a for a, y in zip(xs, ys) if y is not None], [y for y in ys if y is not None], w, color=col, label=lab)
    for a, y in zip(xs, ys):
        if y is None and key != 'G12': ax.text(a, 0.02, 'not\nscored', ha='center', fontsize=6, color='#b91c1c')
ax.axhline(0, color='k', lw=0.8); ax.axhspan(-0.3, 0.3, color='#16a34a', alpha=0.08, label='±0.30 m (RT pass size)')
ax.set_xticks(list(x)); ax.set_xticklabels([f"{s['state'][:12]}\n{s['id']}" + ('\n(bridge)' if s['bridge'] else '') for s in S], fontsize=7)
ax.set_ylabel('model − measured level at high flows (m)')
ax.set_title(f"Flood cycle 2 fast loop: G1 {d['G1']['verdict']} (median |err| {d['G1'].get('medianBase')} → {d['G1'].get('medianCand')} m), G2 {d['G2']['verdict']}", fontsize=10)
ax.legend(fontsize=7, loc='upper left'); fig.text(0.01, 0.005, 'DEV sites only (spent). Positive = model reads high. Data gaps marked "not scored".', fontsize=7, color='#555')
fig.tight_layout(); fig.savefig(sys.argv[2])
