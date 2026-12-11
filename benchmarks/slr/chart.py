"""Chart a sea-level fast-loop score (benchmarks/slr/score.mjs). Usage: python benchmarks/slr/chart.py <results dir>"""
import json, sys, os
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
d = sys.argv[1]; S = json.load(open(os.path.join(d, 'score.json'))); R = S['stations']; V = S['verdict']
IN = 39.3701
names = [r['name'].split(',')[0].replace('Galveston Pier 21', 'Galveston') for r in R]
INK, GOOD, BAD, GREY, BLUE = '#1b2a33', '#2e7d5b', '#c0392b', '#9aa5ab', '#2c6fa3'
fig, ax = plt.subplots(1, 3, figsize=(17, 7.4), facecolor='white')
verd = lambda k: 'PASS' if V[k] and V[k]['pass'] else 'FAIL'
y = range(len(R))
# S1
a = ax[0]; m = [r['s1']['miss'] * IN for r in R]
a.barh(y, m, color=[GOOD if abs(v) <= 0.08 * IN else BAD for v in m]); a.axvline(0, color=INK, lw=1)
for x in (-0.08 * IN, 0.08 * IN): a.axvline(x, color=BAD, ls='--', lw=1)
a.plot([r['s1']['trendMiss'] * IN for r in R], y, 'D', color=BLUE, label="FloodSim's 'observed trend' option")
a.plot([r['s1']['noRiseMiss'] * IN for r in R], y, 'x', color=GREY, label='no rise since the 1992 datum')
if V.get('s1c'): a.plot([r['s1']['anchored']['miss'] * IN for r in R], y, 'o', color='#f39c12', mec=INK, ms=8, zorder=5, label=f"fix: start from the measured sea (hindcast from 2016-20): median {V['s1c']['medianAbsMiss']*IN:.1f} in, worst {V['s1c']['maxAbsMiss']*IN:.1f} in, {'PASS' if V['s1c']['pass'] else 'FAIL'}")
a.set_yticks(y); a.set_yticklabels(names); a.invert_yaxis(); a.set_xlabel('model minus measured 2021-2025 mean sea level (inches)')
a.set_title(f"S1  Is today's sea level set right?  {verd('s1')}\nmedian miss {V['s1']['medianAbsMiss']*IN:.1f} in (rule 1.2), worst {V['s1']['maxAbsMiss']*IN:.1f} in (rule 3.1)", fontsize=11, loc='left', color=INK)
a.barh([], [], color=GOOD, label='NOAA Intermediate scenario (what reports use); right of 0 = model sea too high'); a.legend(fontsize=7.5, loc='upper center', bbox_to_anchor=(0.5, -0.11), frameon=False)
# S2
a = ax[1]; m = [r['s2']['dRange'] * IN for r in R]
a.barh(y, m, color=[GOOD if abs(v) <= 0.03 * IN else BAD for v in m]); a.axvline(0, color=INK, lw=1)
for x in (-0.03 * IN, 0.03 * IN): a.axvline(x, color=BAD, ls='--', lw=1)
for i, r in enumerate(R): a.text(max(m[i], 0) + 0.1, i, f"sea +{r['s2']['dMsl']*IN:.1f} in, high tide +{r['s2']['dMhhw']*IN:.1f} in  ({r['s2']['base'][0]}-{str(r['s2']['base'][1])[2:]} to {r['s2']['late'][0]}-{str(r['s2']['late'][1])[2:]})", va='center', fontsize=7.5, color=INK)
a.set_yticks(y); a.set_yticklabels([]); a.invert_yaxis(); a.set_xlim(-1.2, 9.5); a.set_xlabel('extra rise of the daily high tide beyond the mean sea (inches)')
a.set_title(f"S2  Does high tide rise by the same amount as the sea?  {verd('s2')}\n{V['s2']['within']} of {V['s2']['n']} gauges within 1.2 in (rule: 8)", fontsize=11, loc='left', color=INK)
a.text(0.5, -0.17, 'Atlantic City first scored +5.1 in from one bad record year (1927); dropped under amendment A1', transform=a.transAxes, ha='center', fontsize=8, color=INK)
# S3
a = ax[2]; h = 0.27
a.barh([i - h for i in y], [r['s3']['noRise'] for r in R], h, color=GREY, label='no sea-level rise (old period as it was)')
a.barh(list(y), [r['s3']['predicted'] for r in R], h, color=BLUE, label='predicted: old tides lifted by the measured rise')
a.barh([i + h for i in y], [r['s3']['observed'] for r in R], h, color=INK, label='measured, latest 19 years')
for i, r in enumerate(R):
    if not r['s3']['pass']: a.text(r['s3']['observed'] + 0.2, i + h, 'miss', color=BAD, va='center', fontsize=8)
a.set_yticks(y); a.set_yticklabels([]); a.invert_yaxis(); a.set_xlabel("days a year over NOAA's minor flood level"); a.legend(fontsize=7.5, loc='upper center', bbox_to_anchor=(0.5, -0.11), frameon=False)
a.set_title(f"S3  Do flood days grow as lifted water predicts?  {verd('s3')}\n{V['s3']['close']} of {V['s3']['n']} close, {V['s3']['beatNoRise']} of {V['s3']['n']} beat 'no rise' (rule: 8 and 8)", fontsize=11, loc='left', color=INK)
for a in ax: a.set_facecolor('white'); a.spines[['top', 'right']].set_visible(False); a.tick_params(colors=INK)
fig.suptitle("Sea-level rise, fast loop 1: FloodSim's sea-level method against NOAA tide-gauge measurements (10 practice gauges, 10 Dec 2026)", fontsize=13, color=INK, x=0.01, ha='left')
fig.text(0.01, 0.01, 'Data: NOAA CO-OPS monthly means, hourly heights, datums, flood levels, 2022 Interagency scenarios (public domain). Dashed red = pass line. The model side is FloodSim src/compound.js. This tests the sea level FloodSim holds at the edge, not where the water spreads on land.', fontsize=8, color=INK)
fig.tight_layout(rect=(0, 0.04, 1, 0.95)); out = os.path.join(d, 'slr-fastloop1.png'); fig.savefig(out, dpi=150, facecolor='white'); print(out)
