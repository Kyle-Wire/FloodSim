"""Chart for EXP-2026-421: modelled (hybrid H, blend R) vs measured 10 m wind at Michael's bay stations, 9-11 Oct 2018.
  python benchmarks/surge/regional/chart_421.py <bay-wind.json> <out.png>"""
import sys, json, math, datetime as dt
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt, matplotlib.dates as mdates
d = json.load(open(sys.argv[1])); S = d['stations']
ids = ['8729108', 'KPAM', 'KECP', '8729210', '8728690', 'KAAF', '8727520']
fig, ax = plt.subplots(len(ids), 2, figsize=(13, 2.0 * len(ids)), sharex=True)
T = lambda s: dt.datetime.fromisoformat(s.replace('Z', ''))
dfrom = lambda u, v: (math.degrees(math.atan2(-u, -v)) + 360) % 360
for r, id in enumerate(ids):
    s = [x for x in S[id]['series'] if x['t'] >= '2018-10-09T00']
    t = [T(x['t']) for x in s]; o = [x for x in s if x['o']]
    a = ax[r, 0]
    a.plot(t, [math.hypot(x['m']['ue'], x['m']['vn']) for x in s], color='#c0392b', lw=1.6, label='modelled (open water, 10-min)')
    a.plot([T(x['t']) for x in o], [x['o']['spd'] for x in o], color='#1f4e79', lw=1.6, label='measured (station)')
    a.set_ylabel('m/s'); a.set_title(f"{S[id]['name']} ({id}) wind speed", fontsize=9, loc='left')
    a.axvline(dt.datetime(2018, 10, 10, 17, 30), color='0.5', ls=':', lw=1)
    b = ax[r, 1]
    b.scatter(t, [dfrom(x['m']['ue'], x['m']['vn']) for x in s], s=6, color='#c0392b')
    b.scatter([T(x['t']) for x in o], [dfrom(x['o']['ue'], x['o']['vn']) for x in o], s=6, color='#1f4e79')
    b.set_ylim(0, 360); b.set_yticks([0, 90, 180, 270, 360]); b.set_yticklabels(['N', 'E', 'S', 'W', 'N'])
    b.set_title('direction wind comes from', fontsize=9, loc='left'); b.axvline(dt.datetime(2018, 10, 10, 17, 30), color='0.5', ls=':', lw=1)
    if S[id]['last'] < '2018-10-11':
        a.text(0.99, 0.85, f"station stops {S[id]['last'][8:10]} Oct {S[id]['last'][11:16]}Z", transform=a.transAxes, ha='right', fontsize=7.5, color='#1f4e79')
ax[0, 0].legend(fontsize=7.5, loc='upper left')
for a in ax[-1]: a.xaxis.set_major_locator(mdates.HourLocator(byhour=[0, 12])); a.xaxis.set_major_formatter(mdates.DateFormatter('%d Oct\n%HZ'))
fig.suptitle('EXP-2026-421 (DEV): Hurricane Michael 2018, FloodSim regional surge wind (hybrid H, blend R) vs measured station wind\n'
             'Dotted line = landfall 10 Oct ~17:30Z. Measured: NOAA CO-OPS 6-min (tide-gauge piers), ASOS via NCEI ISD (airfields). '
             'Modelled = open-water wind; a right model reads 0.9-1.5 x a station. Model run FloodSim 25hf7v.', fontsize=9)
fig.tight_layout(rect=(0, 0, 1, 0.95)); fig.savefig(sys.argv[2], dpi=130)
