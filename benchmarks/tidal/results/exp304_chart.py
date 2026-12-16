import sys, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt, numpy as np
S = ['102nd St', '161st Ave', 'Russell St 1', 'Davenport Ct 1', '1st St/104th *']
obs = [9.21, 7.60, 12.83, 19.02, 12.87]; ti = [9.72, 9.06, 13.66, 22.76, 6.38]; tr = [13.10, 10.21, 14.75, 23.79, 7.53]; b1 = [12.93, 10.06, 14.60, 23.72, 7.40]
x = np.arange(len(S)); w = 0.2; fig, ax = plt.subplots(figsize=(10, 5.2))
ax.bar(x - 1.5*w, obs, w, color='#222', label='Observed (FloodNet)')
ax.bar(x - 0.5*w, ti, w, color='#8fb3d9', label='TI: synthetic drains, Inwood edge (11 Dec)')
ax.bar(x + 0.5*w, tr, w, color='#1f6fb2', label='TR2: real NYC drains, Rockaway Inlet edge (EXP-304)')
ax.bar(x + 1.5*w, b1, w, color='#e0a040', label='Bathtub at Rockaway Inlet peak (1.585 m)')
for i in range(len(S)): ax.text(x[i] + 0.5*w, tr[i] + 0.3, f'{tr[i]-obs[i]:+.1f}', ha='center', fontsize=8.5, color='#1f6fb2')
ax.set_xticks(x); ax.set_xticklabels(S); ax.set_ylabel('Peak depth at sensor (in), A5 read'); ax.grid(axis='y', alpha=.3)
fig.suptitle('EXP-2026-304: real drains at Hamilton on the 15 Nov 2024 tide', x=0.02, ha='left', fontsize=13)
ax.set_title('Real drains track the bathtub within 0.2 in; the misses (+1.9 to +4.8 in) come from the edge level. Wet median 3.89 in vs 2.0 limit: not kept.', fontsize=9, loc='left')
ax.legend(loc='upper center', bbox_to_anchor=(0.5, -0.1), ncol=2, fontsize=9, frameon=False)
fig.text(0.02, 0.01, '* printed only (closed hollow, out of verdicts). Blue numbers = TR2 minus observed. Water balance closes (-0.021 %). One spent DEV tide; 0 mm rain.', fontsize=8, color='#444')
fig.subplots_adjust(bottom=0.25, top=0.87); fig.savefig(sys.argv[1], dpi=150)
