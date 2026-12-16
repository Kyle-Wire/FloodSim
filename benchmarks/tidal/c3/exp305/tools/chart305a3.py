import json, sys, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
j = json.load(open(sys.argv[1])); tr = j['trace']; h = [r[0]/3600 - 6 for r in tr]
fig, (a, b) = plt.subplots(2, 1, figsize=(9, 6.2), sharex=True, gridspec_kw={'height_ratios': [2, 1]})
a.plot(h, [r[1] for r in tr], color='#222', lw=2.2, label='Inwood 01311850 tide (observed, set on 36 outfalls)')
for k, c, n in ((2, '#1f77b4', 'J225'), (3, '#d62728', 'J216'), (4, '#2ca02c', 'J303')): a.plot(h, [r[k] for r in tr], color=c, lw=1.2, ls='--', label=f'{n} head (modelled)')
for n, c in (('J225', '#1f77b4'), ('J216', '#d62728'), ('J303', '#2ca02c')): a.axhline(j['ground'][n]['ground'], color=c, lw=0.6, alpha=0.5)
a.set_ylabel('m NAVD88'); a.legend(fontsize=8, loc='upper left'); a.grid(alpha=0.3)
a.set_title('EXP-305 A3: SWMM alone on build B (fe923cc1), tide only, 18-19 Apr 2026\nraw continuity %.1f %%, shaft-corrected %.1f %%, with edge half %.1f %%  (A3 line: |both| <= 1 %%)  FAILED' % (j['books']['errorPct'], j['books']['correctedPct'], j['books']['fullyCorrectedPct']), fontsize=10)
b.plot(h, [r[5] for r in tr], color='#9467bd'); b.axhline(0, color='k', lw=0.5); b.set_ylabel('C347 flow m3/s\n(+ to O331X)'); b.set_xlabel('hours from high water 2026-04-19 01:54Z'); b.grid(alpha=0.3)
fig.text(0.01, 0.005, 'Modelled: EPA SWMM 5.2.4 (wasm), FloodSim e61bd3d, no 2D surface. Observed tide: USGS NWIS IV 62620. Faint lines: ground at each junction. 10-min samples.', fontsize=7)
fig.tight_layout(rect=(0, 0.02, 1, 1)); fig.savefig(sys.argv[2], dpi=130)
