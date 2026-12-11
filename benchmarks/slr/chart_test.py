"""Chart the held-out (TEST) sea-level look and the window tuning. Usage:
python benchmarks/slr/chart_test.py <test results dir> <gridzip-lab results/physics dir>"""
import json, sys, os
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
d, g = sys.argv[1], sys.argv[2]
T = json.load(open(os.path.join(d, 'score.json'))); T5 = json.load(open(os.path.join(d, 'score_window5.json')))
R2 = json.load(open(os.path.join(g, 'sealevel_p43_round2.json'))); PT = json.load(open(os.path.join(g, 'sealevel_p43_test.json')))
R, V, V5 = T['stations'], T['verdict'], T5['verdict']; IN = 39.3701
names = [r['name'].split(',')[0] for r in R]; y = list(range(len(R)))
INK, GOOD, BAD, GREY, BLUE, ORANGE = '#1b2a33', '#2e7d5b', '#c0392b', '#9aa5ab', '#2c6fa3', '#f39c12'
fig, ax = plt.subplots(1, 4, figsize=(22, 7.6), facecolor='white', gridspec_kw={'width_ratios': [1, 0.8, 1, 1]})
fig.suptitle('Sea-level rise method on 12 tide gauges it had never seen (one look, 10 Dec 2026): all three checks pass', fontsize=15, color=INK, x=0.01, ha='left', weight='bold')
a = ax[0]; m = [r['s1']['miss'] * IN for r in R]; c5 = [r['s1']['anchored']['miss'] * IN for r in T5['stations']]
a.barh(y, m, color=GOOD, label='NOAA Intermediate curve as served (right of 0 = model sea too high)'); a.plot(c5, y, 'o', color=ORANGE, mec=INK, ms=9, label='with the measured-sea switch (5-year window, hindcast from 2016-20)')
a.axvline(0, color=INK, lw=1)
for x in (-0.08 * IN, 0.08 * IN): a.axvline(x, color=BAD, ls='--', lw=1)
a.text(0.08 * IN, -0.75, 'pass line 3.1 in', color=BAD, fontsize=8, ha='center')
a.set_yticks(y); a.set_yticklabels(names); a.invert_yaxis(); a.set_xlabel('model minus measured 2021-2025 mean sea level (inches)')
a.set_title(f"1  Is today's sea level set right?  PASS\ncurve: median miss {V['s1']['medianAbsMiss']*IN:.1f} in, worst {V['s1']['maxAbsMiss']*IN:.1f} in\nswitch on: median {V5['s1c']['medianAbsMiss']*IN:.1f} in, worst {V5['s1c']['maxAbsMiss']*IN:.1f} in", fontsize=11, loc='left', color=INK)
a.legend(fontsize=8, loc='upper center', bbox_to_anchor=(0.5, -0.1), frameon=False)
a = ax[1]; m = [r['s2']['dRange'] * IN for r in R]
a.barh(y, m, color=[GOOD if abs(v) <= 0.03 * IN else BAD for v in m]); a.axvline(0, color=INK, lw=1)
for x in (-0.03 * IN, 0.03 * IN): a.axvline(x, color=BAD, ls='--', lw=1)
a.set_yticks(y); a.set_yticklabels([]); a.invert_yaxis(); a.set_xlim(-1.6, 1.6); a.set_xlabel('extra rise of the daily high tide\nbeyond the rise of the mean sea (inches)')
a.set_title(f"2  Does high tide rise as much\nas the sea?  PASS\n{V['s2']['within']} of {V['s2']['n']} gauges within 1.2 in (need 10)", fontsize=11, loc='left', color=INK)
a = ax[2]; h = 0.27
a.barh([i - h for i in y], [r['s3']['observed'] for r in R], h, color=INK, label='measured flood days per year, recent years')
a.barh(y, [r['s3']['predicted'] for r in R], h, color=[GOOD if r['s3']['pass'] else BAD for r in R], label='predicted: old tides lifted by the measured rise (red = outside the rule)')
a.barh([i + h for i in y], [r['s3']['noRise'] for r in R], h, color=GREY, label='if the sea had not risen (the old years\' own count)')
a.set_yticks(y); a.set_yticklabels([]); a.invert_yaxis(); a.set_xlabel("days per year over NOAA's minor-flood level")
a.set_title(f"3  Do flood days follow the rise?  PASS\n{V['s3']['close']} of {V['s3']['n']} close (need 10), {V['s3']['beatNoRise']} of {V['s3']['n']} better than no rise", fontsize=11, loc='left', color=INK)
a.legend(fontsize=8, loc='upper center', bbox_to_anchor=(0.5, -0.1), frameon=False)
a = ax[3]; N = list(range(1, 16)); H = [R2['grid']['table'][str(n)][0] * IN for n in N]
a.plot(N, H, '-o', color=BLUE, label='10 gauges used for tuning'); a.plot([5, 11], [PT['H_built'] * IN, PT['H_pin'] * IN], 's', color=ORANGE, mec=INK, ms=11, label='12 held-out gauges (only 5 and 11 were read)')
a.axhline(PT['H_raw'] * IN, color=ORANGE, ls=':', lw=1.5); a.text(15, PT['H_raw'] * IN + 0.008, 'held-out gauges, switch off', color='#b9770e', fontsize=8, ha='right')
a.annotate('tuning picked 11 years', (11, H[10]), (7.2, H[10] - 0.07), fontsize=9, color=BLUE, arrowprops=dict(arrowstyle='->', color=BLUE))
a.annotate('on unseen gauges 11 is worse than 5:\nthe gain was noise, window stays 5', (11, PT['H_pin'] * IN), (5.6, PT['H_pin'] * IN + 0.11), fontsize=9, color='#b9770e', arrowprops=dict(arrowstyle='->', color='#b9770e'))
a.set_ylim(0.3, 1.0); a.set_xlabel('years of tide-gauge record averaged to set "today"'); a.set_ylabel('typical miss five years ahead (inches)')
a.set_title('4  Tuning the switch: Bayesian optimization + compressor\nA longer window looked better on the tuning gauges.\nThe held-out gauges said no. Compressor: nothing else missing.', fontsize=11, loc='left', color=INK)
a.legend(fontsize=8, loc='upper center', bbox_to_anchor=(0.5, -0.1), frameon=False)
for a in ax: a.spines[['top', 'right']].set_visible(False); a.tick_params(colors=INK)
fig.text(0.01, 0.005, 'Data: NOAA CO-OPS tide gauges (public domain). Gaps: Mayport has too few recent years for panel 4. The 12 gauges are now used up; a final exam needs new ones.', fontsize=8.5, color=INK)
fig.tight_layout(rect=(0, 0.03, 1, 0.94)); out = os.path.join(d, 'slr-test-look.png'); fig.savefig(out, dpi=130); print(out)
