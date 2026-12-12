"""EXP-2026-403 chart: Westport (CT-1371--1835) wet Sandy marks across S4, S6, S7 (numbers from the scored runs)."""
import os, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
M = 39.37
runs = ['Gauge edge\n(A, product today)', 'Sensor edge +\ndesign river (S4)', 'River off (S6)', 'River off +\nedge fix (S7)']
m5966 = [-0.273, 0.151, 0.161, 0.013]; m5968 = [-0.273, 0.152, 0.163, 0.012]
fig, ax = plt.subplots(figsize=(10, 5.6), facecolor='white'); x = range(len(runs)); w = 0.36
ax.bar([i - w/2 for i in x], [v*M for v in m5966], w, color='#2f6db3', label='mark 5966')
ax.bar([i + w/2 for i in x], [v*M for v in m5968], w, color='#7aa6d6', label='mark 5968')
for i, (a, b) in enumerate(zip(m5966, m5968)):
    for xx, v in ((i - w/2, a), (i + w/2, b)):
        ax.text(xx, v*M + (0.4 if v > 0 else -1.2), f'{v*M:+.1f}', ha='center', fontsize=9)
ax.axhspan(-0.03*M, 0.03*M, color='#3a9a4a', alpha=0.15, label='forecast band for S7 (±0.03 m)')
ax.axhline(0, color='#444', lw=0.8); ax.set_xticks(list(x)); ax.set_xticklabels(runs, fontsize=9)
ax.set_ylabel('model minus mark (inches)'); ax.legend(frameon=False, fontsize=9, loc='lower right')
ax.set_title('EXP-2026-403, Westport CT (Sandy, DEV): the held-edge fix removes the +6 in overshoot', fontsize=11)
fig.text(0.5, 0.01, 'S6 and S7 differ only by the edge fix. The river-flow download failed, so both ran with no river (amendment A1). '
         'Independent check: pass with caveats. One site, two marks.', ha='center', fontsize=8, color='#555')
fig.tight_layout(rect=(0, 0.04, 1, 1)); fig.savefig(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'results', '13-surge-exp403-westport.png'), dpi=130)
