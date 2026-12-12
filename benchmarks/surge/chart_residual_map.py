"""Where the Sandy misses sit, by shore type (outside review, 11 Dec 2026): mark minus the sea level a nearby USGS
storm sensor recorded, so the edge-level offset is out and what is left is local (waves, run-up, survey scatter).
python benchmarks/surge/chart_residual_map.py <out dir>.  Data: results/sensor-check.json (sensor_check.py)."""
import json, os, sys, statistics as S
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap, TwoSlopeNorm
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else here
M = [m for m in json.load(open(os.path.join(here, 'results', 'sensor-check.json')))['marks'] if m.get('s4') is not None]
INK, MUTE, GRID, BLUE, ORANGE = '#191919', '#666666', '#e6e6e6', '#257de0', '#f47230'
plt.rcParams.update({'font.family': 'DejaVu Sans', 'font.size': 11, 'axes.edgecolor': GRID, 'text.color': INK, 'axes.labelcolor': MUTE, 'xtick.color': MUTE, 'ytick.color': MUTE})
IN = 39.3701
for m in M: m['up'] = -m['s4'] * IN  # mark minus sensor level, inches: positive = the mark stood above the still sea
cm = LinearSegmentedColormap.from_list('d', [BLUE, '#c9c9c9', ORANGE]); norm = TwoSlopeNorm(0, -30, 30)
KINDS = [('open ocean', 'Open ocean shore', '^'), ('sound', 'Sound shore', 's'), ('bay or harbor', 'Bay or harbor', 'o'), ('tidal river or creek', 'Tidal river or creek', 'D')]
fig, (a, b) = plt.subplots(1, 2, figsize=(13, 6.4), dpi=200, gridspec_kw={'width_ratios': [1.25, 1]})
for k, lab, mk in KINDS[::-1]:
    r = [m for m in M if m['water'] == k]
    sc = a.scatter([m['lon'] for m in r], [m['lat'] for m in r], c=[m['up'] for m in r], cmap=cm, norm=norm, marker=mk, s=34 if k == 'open ocean' else 16, edgecolors='white', linewidths=0.4, label=f'{lab} ({len(r)})', zorder=3 if k == 'open ocean' else 2)
a.set_xlim(-74.6, -71.0); a.set_ylim(39.2, 41.6); a.set_aspect(1.3); a.grid(color=GRID, lw=0.6); a.set_xlabel('Longitude'); a.set_ylabel('Latitude')
a.set_title('Each Sandy high-water mark: how far it stood above\nthe sea level a nearby storm sensor recorded', loc='left', fontsize=12, color=INK)
a.legend(loc='lower right', frameon=False, fontsize=9.5, title='Shore type (marks)', title_fontsize=9.5)
cb = fig.colorbar(sc, ax=a, orientation='horizontal', pad=0.16, fraction=0.045, aspect=40); cb.set_label('Mark minus sensor level (in): orange = mark above the still sea'); cb.outline.set_visible(False)
for txt, xy in [('Atlantic Ocean', (-73.2, 40.25)), ('New Jersey', (-74.55, 40.05)), ('Long Island', (-72.9, 40.62)), ('Connecticut', (-73.4, 41.5))]: a.text(*xy, txt, color=MUTE, fontsize=9.5, style='italic')
y = 0; ticks = []
for k, lab, mk in KINDS:
    v = sorted(m['up'] for m in M if m['water'] == k); n = len(v); q = lambda p: v[min(n - 1, int(p * n))]
    b.plot([q(0.1), q(0.9)], [y, y], color='#c9c9c9', lw=2, solid_capstyle='round', zorder=1); b.plot([q(0.25), q(0.75)], [y, y], color=ORANGE if k == 'open ocean' else BLUE, lw=9, solid_capstyle='round', zorder=2)
    md = S.median(v); md = 0.0 if abs(md) < 0.5 else md; b.plot([md], [y], 'o', color='white', ms=5, zorder=3)
    b.text(q(0.9) + 2, y, f'median {("0" if md == 0 else format(md, "+.0f"))} in, typical miss {S.median(abs(x) for x in v):.0f} in', va='center', fontsize=10, color=INK); ticks.append((y, f'{lab}\n{n} marks')); y -= 1
b.axvline(0, color=MUTE, lw=1); b.set_yticks([t for t, _ in ticks]); b.set_yticklabels([l for _, l in ticks], color=INK); b.set_ylim(y + 0.5, 0.5); b.set_xlim(-40, 75)
b.set_xlabel('Mark minus sensor level (in)'); b.grid(axis='x', color=GRID, lw=0.6); b.set_axisbelow(True)
for sp in ('top', 'right', 'left'): b.spines[sp].set_visible(False); a.spines[sp].set_visible(False) if sp != 'left' else None
b.set_title('Middle half of the marks (thick bar) and middle 80 % (thin line)', loc='left', fontsize=12, color=INK)
fig.text(0.012, 0.03, 'Open ocean marks sit about 10 in above the still sea and scatter three times as wide: waves and run-up, which FloodSim does not model.\nThey are scored apart and do not count toward the pass line. Bay, sound and river marks center on zero.', fontsize=10, color=MUTE, va='bottom')
fig.suptitle('Hurricane Sandy 2012 (practice storm), ' + f'{len(M)} USGS high-water marks with a storm sensor nearby. No model run in this chart.', x=0.01, ha='left', fontsize=10, color=MUTE, y=0.995)
fig.tight_layout(rect=(0, 0.1, 1, 0.97)); p = os.path.join(out, '09-surge-residual-map.png'); fig.savefig(p, facecolor='white'); print(p)
