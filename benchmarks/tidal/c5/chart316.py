# EXP-2026-316/317/318 chart: SWMM-alone books on build B by tide and start rule, and the Beach 35 pocket heads (A3 window)
import json, glob, os, datetime as dt
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
here = os.path.dirname(os.path.abspath(__file__)); res = os.path.join(here, 'results')
first = ['a3', '20240409', '20240415', '20241017', '20250114', '20250611', '20251105']
second = ['20240203', '20240703', '20241203', '20250303', '20250803', '20251203']
def load(c): return json.load(open(os.path.join(res, f'exp316-{c}.json')))
fig, (a, b) = plt.subplots(1, 2, figsize=(15, 5.6), gridspec_kw={'width_ratios': [1.5, 1]})
cases = first + second; x = range(len(cases)); col = {'R': '#b0b0b0', 'S': '#4c78a8', 'H': '#e45756', 'G': '#54a24b'}
for k, m in enumerate('RSHG'):
    ys = []
    for c in cases:
        r = {q['mode']: q for q in load(c)['runs']}.get(m); ys.append(r['books']['bookedPct'] if r else float('nan'))
    a.bar([i + (k - 1.5) * 0.2 for i in x], [max(-3, y) for y in ys], 0.2, color=col[m], label={'R': 'R no startStage (clipped at -3 %; real -9 to -15 %)', 'S': 'S startStage', 'H': 'H startStage + held rule (app today)', 'G': 'G held-consistent start (EXP-317)'}[m])
a.axhspan(-1, 1, color='#54a24b', alpha=0.08); a.axhline(1, ls='--', c='k', lw=0.8); a.axhline(-1, ls='--', c='k', lw=0.8)
a.axvline(len(first) - 0.5, c='k', lw=0.6, ls=':'); a.text(len(first) - 0.4, 1.35, 'fetched after A5\n(P3\' confirmation)', fontsize=8)
a.set_xticks(list(x)); a.set_xticklabels(['A3 Inwood\n19 Apr 2026' if c == 'a3' else f'{c[:4]}-{c[4:6]}-{c[6:]}' for c in cases], rotation=55, fontsize=8)
a.set_ylim(-3.2, 1.8); a.set_ylabel('SWMM bookedPct (%)  (+-1 % line)'); a.legend(fontsize=7.5, loc='lower left')
a.set_title('Build B (sha fe923cc1) SWMM alone, 12 h tide windows: books close within +-1 % with startStage', fontsize=10)
r = load('a3'); H = {q['mode']: q for q in r['runs']}['H']; T0 = dt.datetime.fromisoformat(r['hw'].replace('Z', '+00:00')) - dt.timedelta(hours=6)
t = [T0 + dt.timedelta(seconds=row[0]) for row in H['trace']]
b.plot(t, [row[1] for row in H['trace']], c='k', lw=2, label='Inwood 01311850 stage (observed)')
b.plot(t, [row[2] for row in H['trace']], c='#e45756', ls='--', lw=1.5, label='J225 head (modelled, H)')
b.plot(t, [row[3] for row in H['trace']], c='#f58518', ls=':', lw=1.5, label='J216 head (modelled, H)')
b.axhline(1.136, c='#4c78a8', lw=0.8); b.text(t[0], 1.15, 'J225 ground 1.136 m', fontsize=7.5, color='#4c78a8')
b.axhline(1.263, c='#54a24b', lw=0.8); b.text(t[0], 1.28, 'sensor wet level 1.263 m (lidar + 2 in)', fontsize=7.5, color='#54a24b')
on = dt.datetime(2026, 4, 19, 0, 47, tzinfo=dt.timezone.utc); b.axvline(on, c='#54a24b', ls='--', lw=0.8); b.text(on, 0.05, ' FloodNet onset\n 00:47Z (observed)', fontsize=7.5)
b.set_ylabel('m NAVD88'); b.set_xlabel('UTC, 18-19 Apr 2026'); b.legend(fontsize=7.5, loc='lower center')
b.set_title('EXP-318: pipes carry the tide to the Beach 35 grates undamped\n(peak 1.0 cm under, 1 min late; 30-min samples)', fontsize=10)
b.xaxis.set_major_formatter(matplotlib.dates.DateFormatter('%H:%M'))
fig.text(0.01, 0.005, 'Modelled: SWMM 5.2.4 wasm alone, no 2D surface, FloodSim 17865b0 (bookedPct = Core EXP-717). Stage forcing observed: USGS 01311850 (A3) and NOAA 8518750 The Battery NAVD88 6-min as a stand-in (books test only; no sensor read). Tidal cycle 5, 17 Dec 2026.', fontsize=7)
fig.tight_layout(rect=(0, 0.03, 1, 1)); out = '/mnt/project-files/flood-tidal/18-exp316-318-books-fresh-tides.png'
os.makedirs(os.path.dirname(out), exist_ok=True); fig.savefig(out, dpi=130); fig.savefig(os.path.join(here, 'exp316-318.png'), dpi=110); print(out)
