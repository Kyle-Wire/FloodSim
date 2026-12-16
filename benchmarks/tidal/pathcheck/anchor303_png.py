import json, pathlib, sys, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
H = pathlib.Path(__file__).parent; r = json.load(open(H/'anchor303.json'))['rows']
lab = [x['sensor'].replace('Q - ','') + ('' if x['good'] else ' *') for x in r]; M2IN = 39.37
fig, ax = plt.subplots(figsize=(10, 5.2)); y = range(len(r))
ax.scatter([x['point'] for x in r], y, s=90, c='#1f6fb2', label='Point lidar at mapped sensor (current A5 anchor)', zorder=3)
ax.scatter([x['surf10'] for x in r], y, s=90, marker='D', c='#d9822b', label='Lidar low within 10 m + FloodNet "height above local low"', zorder=3)
ax.scatter([x['onset'] for x in r], y, s=110, marker='|', c='k', linewidths=3, label='Observed flood-onset tide (Inwood scale)', zorder=4)
for i, x in enumerate(r):
    ax.plot([x['point'], x['surf10']], [i, i], c='#999', lw=1, zorder=1)
    ax.text(max(x['point'], x['surf10'], x['onset']) + 0.015, i, f"{x['d10_minus_point']*M2IN:+.1f} in", va='center', fontsize=9)
ax.set_yticks(list(y)); ax.set_yticklabels(lab); ax.invert_yaxis(); ax.set_xlabel('Sensor surface level (m NAVD88)')
ax.set_xlim(0.85, 1.85); ax.grid(axis='x', alpha=.3)
fig.suptitle('EXP-2026-303: where is the surface under each tidal sensor?', fontsize=13, x=0.02, ha='left')
ax.set_title('Delta form agrees with point lidar within 2 in at 1 of 4 known-good sensors (rule: all 4). Kept: point lidar.', fontsize=9.5, loc='left')
ax.legend(loc='upper center', bbox_to_anchor=(0.5, -0.13), ncol=1, fontsize=9, frameon=False)
fig.text(0.02, 0.01, '* not a known-good position. Onset cannot judge closed hollows (1st St/104th, Davenport): water enters at the rim, not the surface.\n'
         'Text = (low + delta) minus point lidar. Raw 3DEP 1 m; FloodNet kb2e-tjy3 (NYC Open Data). DEV data only.', fontsize=8, color='#444')
fig.subplots_adjust(left=0.2, bottom=0.33, top=0.87); fig.savefig(sys.argv[1], dpi=150)
