"""Chart for inputs.json: flood onset read off the lidar map (nothing fitted) against the onset each street sensor showed."""
import json, os
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
here = os.path.dirname(os.path.abspath(__file__)); D = json.load(open(os.path.join(here, 'inputs.json'))); IN = .0254
R = [r for r in D['rows'] if r.get('usable') and r.get('onset') and r['sensor'] != 'Q - Davenport Ct 2']
early = lambda r: (r['map_model'] - r['onset']) / IN > 5
plt.rcParams.update({'font.family': 'DejaVu Sans', 'font.size': 10, 'text.color': '#191919', 'axes.labelcolor': '#191919', 'xtick.color': '#666', 'ytick.color': '#666'})
fig, ax = plt.subplots(figsize=(10.5, 7.6)); lo, hi = .88, 1.78
ax.plot([lo, hi], [lo, hi], color='#191919', lw=1.2); ax.fill_between([lo, hi], [lo - 4 * IN, hi - 4 * IN], [lo + 4 * IN, hi + 4 * IN], color='#e9e9e9', lw=0)
ax.text(1.075, 1.083, 'map and sensor agree (grey: within 4 in)', rotation=45, rotation_mode='anchor', color='#666', fontsize=9, transform_rotates_text=True, va='bottom', ha='left')
for k, c, m, t in ((False, '#257de0', 'o', 'Floods once the land path is open, or a little later'), (True, '#f47230', 'D', 'Street floods before any land path is open: water came another way')):
    Q = [r for r in R if early(r) == k]; ax.plot([r['map_model'] for r in Q], [r['onset'] for r in Q], m, ms=9, mfc=c, mec='white', mew=1.5, label=f'{t} ({len(Q)})', zorder=3)
OFF = {'Q - 161st Ave/99th St': (-10, 2, 'right'), 'Q - 102nd St/160th Ave': (-10, 0, 'right'), 'Q - 1st St/104th St': (10, 4, 'left'), 'Q - Davenport Ct 1': (-10, 5, 'right'), 'Q - Beach 84 St': (10, 2, 'left'), 'Q - Beach 84 St (2)': (10, -8, 'left'), 'BX - Ditmars St/Hunter Ave 2': (8, -15, 'left'), 'Q - Russell St 1': (-10, 0, 'right')}
for r in R: dx, dy, ha = OFF.get(r['sensor'], (10, -3, 'left')); ax.annotate(r['sensor'].split(' - ')[1].replace('Brookville Blvd/ ', '').replace('Beach Channel Dr/Beach 38th St', 'Beach 38th St').replace('/Beach Channel Dr', '').replace('Beach Chn Dr/ ', '') + f"  {round((r['onset'] - r['map_model']) / IN):+d} in".replace('+0 in', '0 in'), (r['map_model'], r['onset']), (dx, dy), textcoords='offset points', ha=ha, fontsize=9)
ax.set_xlim(lo, 1.9); ax.set_ylim(1.0, 1.6); ax.set_aspect('equal'); ax.grid(color='#eee', lw=.8); ax.set_axisbelow(True); [ax.spines[s].set_visible(False) for s in ('top', 'right')]; [ax.spines[s].set_color('#bbb') for s in ('left', 'bottom')]
ax.set_xlabel('Tide level at which the lidar map first lets the sea reach the sensor (m NAVD88)'); ax.set_ylabel('Tide level at which the sensor\nactually starts to flood (m NAVD88)')
ax.legend(loc='upper left', bbox_to_anchor=(0, -.1), frameon=False, fontsize=10)
n = sum(map(early, R)); fig.suptitle(f'{n} of {len(R)} tidal street sensors flood before the sea can reach them over land', x=.02, ha='left', fontsize=14, fontweight='bold', y=.97)
fig.text(.02, .915, 'Number after each name: inches the real onset is above (+) or below (-) the map. Nothing is fitted. Jamaica Bay sensors use the\nInwood tide scale; Ditmars St (City Island) uses Kings Point. Model ground: USGS 3DEP lidar.', fontsize=9.5, color='#666', va='top')
fig.subplots_adjust(top=.86, bottom=.16, left=.09, right=.98); fig.savefig(os.path.join(here, 'inputs.png'), dpi=170, facecolor='white')
