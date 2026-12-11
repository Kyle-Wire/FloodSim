"""Chart for drainpath.json: the tide level each drain-flooded sensor starts at, against the levels the modelled drains and the land path open."""
import json, os
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
here = os.path.dirname(os.path.abspath(__file__)); D = json.load(open(os.path.join(here, 'drainpath.json'))); I = {r['sensor']: r for r in json.load(open(os.path.join(here, 'inputs.json')))['rows']}; IN = .0254
R = D['sensors'][::-1]; short = {'Q - Beach 84 St': 'Beach 84 St', 'Q - Beach 84 St (2)': 'Beach 84 St (2)', 'Q - Beach Chn Dr/ Beach 59th St': 'Beach 59th St', 'Q - Beach 35 St/Beach Channel Dr': 'Beach 35th St', 'Q - Beach Channel Dr/Beach 38th St': 'Beach 38th St', 'Q - Church Rd/E 6th Rd': 'Church Rd (Broad Channel)'}
plt.rcParams.update({'font.family': 'DejaVu Sans', 'font.size': 10, 'text.color': '#191919', 'axes.labelcolor': '#191919', 'xtick.color': '#666', 'ytick.color': '#191919'})
fig, ax = plt.subplots(figsize=(11, 6.2)); pk = max(D['peaks_m'].values())
for y, r in enumerate(R):
    o = r['onset']; ax.fill_betweenx([y - .36, y + .36], o - 6 * IN, o + 6 * IN, color='#ececec', lw=0, zorder=0, label='Within 6 in of the real onset' if y == 0 else None); ax.plot([o, o], [y - .36, y + .36], color='#191919', lw=2.5, label='Sensor really starts to flood' if y == 0 else None)
    for k, dy, c, m, t in (('est', .17, '#257de0', 'o', "Drains the app estimates"), ('city', -.17, '#f47230', 'D', "Drains built from the city's records")):
        ax.plot(r['net'][k]['drain_onset'], y + dy, m, ms=10, mfc=c, mec='white', mew=1.5, zorder=3, label=t if y == 0 else None)
    ax.plot(I[r['sensor']]['map_model'], y, 's', ms=8, mfc='white', mec='#666', mew=1.6, zorder=2, label='Land path opens' if y == 0 else None)
ax.axvline(pk, color='#666', lw=1, ls=(0, (4, 3))); ax.text(pk + .006, len(R) - .52, f'highest tide in the\ntwo retest dates, {pk:.2f} m', color='#666', fontsize=9, va='bottom')
ax.set_yticks(range(len(R)), [short[r['sensor']] for r in R]); ax.set_ylim(-.55, len(R) - .1); ax.set_xlim(.78, 1.86); ax.grid(axis='x', color='#eee', lw=.8); ax.set_axisbelow(True); [ax.spines[s].set_visible(False) for s in ('top', 'right', 'left')]; ax.spines['bottom'].set_color('#bbb'); ax.tick_params(left=False)
ax.set_xlabel('Tide level (m NAVD88)'); ax.legend(loc='upper left', bbox_to_anchor=(-.02, -.12), ncol=3, frameon=False, fontsize=9.5, columnspacing=1.6)
ok = sum(abs(r['net']['est']['seen_minus_drain_in']) <= 6 for r in R if r['box'] != 'broadchannel')
fig.suptitle(f'The estimated drains open near the right tide at {ok} of 5 Rockaway sensors', x=.02, ha='left', fontsize=14, fontweight='bold', y=.97)
fig.text(.02, .905, 'A marker right of the dashed line means that path stays shut on both retest tides. Nothing is fitted. At Church Rd the modelled drain\nopens 19 in too low, so the real one is probably held back, or runs somewhere else.', fontsize=9.5, color='#666', va='top')
fig.subplots_adjust(top=.8, bottom=.2, left=.19, right=.97); fig.savefig(os.path.join(here, 'drainpath.png'), dpi=170, facecolor='white')
