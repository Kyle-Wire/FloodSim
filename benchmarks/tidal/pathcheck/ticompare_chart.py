"""Chart of ticompare.json: observed depth against TO (Battery tide) and TI (Inwood tide), both reads. -> ticompare.png"""
import json, os
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
here = os.path.dirname(os.path.abspath(__file__)); d = json.load(open(os.path.join(here, 'ticompare.json'), encoding='utf-8'))
INK, MUTE, GRID, TO, TI = '#0b0b0b', '#52514e', '#e4e3df', '#2a78d6', '#eb6834'
plt.rcParams.update({'font.family': 'Segoe UI', 'font.size': 10, 'text.color': INK, 'axes.labelcolor': MUTE, 'xtick.color': MUTE, 'ytick.color': INK})
R = d['rows']; R = sorted(R, key=lambda r: (r['date'], r['box'] != 'hamilton')); n = len(R)
ys = [n - i + (0.8 if r['date'] == '2024-11-15' else 0) for i, r in enumerate(R)]
f, ax = plt.subplots(1, 2, figsize=(11.5, 6.6), sharey=True, sharex=True, facecolor='#fcfcfb')
for a, s, t in ((ax[0], 'pt', 'At the sensor point'), (ax[1], '5m', 'Deepest water within 5 m (the read the rule uses)')):
    a.set_facecolor('#fcfcfb')
    for y, r in zip(ys, R):
        a.plot([r['obs'], r['ti_' + s]], [y, y], color='#c9c8c3', lw=1.5, zorder=1)
        a.scatter(r['to_' + s], y + 0.17, s=52, color=TO, edgecolor='#fcfcfb', lw=1.5, zorder=3); a.scatter(r['ti_' + s], y - 0.17, s=52, color=TI, edgecolor='#fcfcfb', lw=1.5, zorder=4)
        a.plot([r['obs']] * 2, [y - 0.36, y + 0.36], color=INK, lw=2.6, zorder=2)
    m = d['stats']; a.set_title(f"{t}\nmedian miss where it flooded: {m['to_' + s]['wet_median_abs_miss_in']:.1f} in (Battery), {m['ti_' + s]['wet_median_abs_miss_in']:.1f} in (Inwood)", loc='left', fontsize=10.5, color=INK)
    a.set_xlim(-0.8, 27); a.grid(axis='x', color=GRID, lw=0.8); a.set_axisbelow(True); a.set_xlabel('Depth at high tide, inches')
    for k in ('top', 'right', 'left'): a.spines[k].set_visible(False)
    a.spines['bottom'].set_color(GRID); a.tick_params(length=0)
ax[0].set_yticks(ys); ax[0].set_yticklabels([r['name'].replace('Q - ', '') for r in R])
for date, lab in (('2024-11-15', '15 Nov 2024'), ('2025-03-01', '1 Mar 2025')): ax[0].text(-0.015, max(y for y, r in zip(ys, R) if r['date'] == date) + 0.62, lab, transform=ax[0].get_yaxis_transform(), ha='right', color=INK, fontsize=10, fontweight='semibold')
h = [plt.Line2D([], [], color=INK, lw=2.6, marker='|', ls='', ms=13, mew=2.6), plt.Line2D([], [], color=TO, marker='o', ls='', ms=7), plt.Line2D([], [], color=TI, marker='o', ls='', ms=7)]
f.suptitle('The bay tide gets closer at most sensor points, but overshoots within 5 m', x=0.012, ha='left', fontsize=14, fontweight='semibold')
f.legend(h, ['Observed', 'Model, Battery tide (TO)', 'Model, Inwood tide (TI)'], loc='upper left', bbox_to_anchor=(0.005, 0.945), ncol=3, frameon=False)
f.tight_layout(rect=(0, 0, 1, 0.91)); f.savefig(os.path.join(here, 'ticompare.png'), dpi=160)
