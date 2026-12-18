# EXP-2026-708 A19 chart: compound K5 (rain, tide-locked, shut gate), local rule. Modelled (CPU solver + SWMM), sandbox.
import json, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
R = 'results/'
def run(f, c): return [r for r in json.load(open(R + f))['runs'] if r['case'] == c][0]
b, n, t = run('a19-base-local.json', 'K5'), run('a19-new-local.json', 'K5'), run('a19-twin-K5.json', 'K5')
fig, ax = plt.subplots(1, 2, figsize=(12, 4.6))
for r, lab, st in [(b, 'old default: SWMM Gated YES outfall', '-'), (n, 'new default: stub gate (vendored SWMM parts)', '-'), (t, 'reference: no-gate dead end (twin)', ':')]:
    s = r['series']; ax[0].plot([q['t'] / 3600 for q in s], [q['sag'] for q in s], st, lw=2, label=lab)
ax[0].set(xlabel='hours', ylabel='street water depth at the sag (m)', title='K5: rain behind a shut tide gate (sandbox, modelled)')
ax[0].legend(fontsize=8, loc='lower right')
ax[0].annotate('old build: the tide fills the pipe behind the shut gate\n(unbooked), so ~11 m3 more rain stays on the street:\nsag 7 mm high. New build = the no-gate reference.', xy=(1.6, b['series'][-1]['sag']), xytext=(0.9, 0.08), fontsize=8, arrowprops=dict(arrowstyle='->'))
rows = [l for l in map(json.loads, open('compound.jsonl')) if l['rule'] == 'local']
cs = [r['case'] for r in rows]; x = range(len(cs))
d = [(r['peakSagNew'] - r['peakSagBase']) * 1000 if r['peakSagBase'] is not None else 0 for r in rows]
ax[1].bar(x, d, color='tab:orange'); ax[1].axhline(-50, ls='--', c='k', lw=1); ax[1].axhline(50, ls='--', c='k', lw=1)
ax[1].set_xticks(list(x), cs); ax[1].set_ylim(-60, 100); ax[1].set(ylabel='change in peak sag level, new - old (mm)', title='Gated compound cases, local rule: change in peak street level')
ax[1].text(0.02, 0.97, 'dashed: A19 line +-50 mm. K4: street stays dry on both.\nStreet checks unchanged. Raw SWMM books K7/K14 -1.2 % -> -0.1 %;\nK5/K9 now route rain into the pipe: raw +12.8 % (no-gate twin +15.4 %),\nnode-area reading -0.75 % (twin -0.73 %).', transform=ax[1].transAxes, fontsize=8, va='top')
fig.suptitle('FloodSim EXP-2026-708 A19: stub tide gate as the default, with/without reruns (cloud CPU, 18 Dec 2026, FloodSim main 5d60840a vs branch)', fontsize=10)
fig.tight_layout(); fig.savefig('pinb-cycle3.png', dpi=130)
