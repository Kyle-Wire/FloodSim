# P10 step 4 chart: G3 error per site, default read vs SCORE_READ=station (inclusive bound on), from scoreread.json.
import json, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
R = [r for r in json.load(open('scoreread.json')) if r['variant'] == 'G3']
ST = {'09143000': 'CO', '06402430': 'SD', '0242354750': 'AL', '05063398': 'MN', '03202750': 'WV', '01452000': 'PA', '04276842': 'NY', '010965852': 'NH', '03431060': 'TN', '10265150': 'CA'}
fig, ax = plt.subplots(figsize=(8.6, 5.4)); ax.axvspan(-0.30, 0.30, color='#e8f0e8', zorder=0); ax.axvline(0, color='#888', lw=0.8)
for i, r in enumerate(R):
    y = len(R) - 1 - i; d, inc, s = r['defaultError'], r['inclusiveError'], r['stationError']
    ax.annotate('', xy=(s, y), xytext=(d, y), arrowprops=dict(arrowstyle='->', color='#555', lw=1.2))
    ax.plot(d, y, 'o', color='#9aa3ad', ms=8, zorder=3, label='default (filed)' if i == 0 else None)
    ax.plot(inc, y, '|', color='#2c7fb8', ms=14, mew=2, zorder=4, label='inclusive bound only' if i == 0 else None)
    ax.plot(s, y, 'o', color='#d95f02', ms=8, zorder=5, label='station read + inclusive' if i == 0 else None)
    note = ' (no recorded cell within 10 m: 50 m fallback)' if 'W' in r['stationReadsShort'] else ''
    ax.text(max(d, s) + 0.04, y, f"{s:+.2f}{note}", va='center', fontsize=8, color='#333')
ax.set_yticks(range(len(R))); ax.set_yticklabels([ST[r['site']] for r in R][::-1])
ax.set_xlabel('G3 high-flow error, model − measured (m)'); ax.set_xlim(-0.75, 1.45)
ax.set_title('G3: gauge level read at the stem station (10 m) vs the 50 m window', fontsize=11)
ax.legend(loc='upper right', fontsize=8, frameon=False); ax.text(0.29, -0.45, '±0.30 m', ha='right', fontsize=7, color='#5a8a5a')
fig.tight_layout(); fig.savefig('scoreread.png', dpi=150)
