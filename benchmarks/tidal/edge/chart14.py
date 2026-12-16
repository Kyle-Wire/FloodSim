"""Chart 14 (EXP-2026-306/307): the Rockaway Inlet step and the wind lead. Writes chart14.png (project files flood-tidal/14-...)."""
import json, os, sys
import numpy as np, pandas as pd, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
here = os.path.dirname(os.path.abspath(__file__)); IN = 0.0254; BREAK = pd.Timestamp('2023-10-02T14:42Z')
def S(f):
    h = json.load(open(os.path.join(here, '..', 'gauge', f)))['hw']; return pd.Series([r[1] for r in h], index=pd.to_datetime([r[0] for r in h], utc=True)).sort_index()
r, i, b = S('hw-01311875.json'), S('hw-01311850.json'), S('hw-8518750.json')
m = pd.merge_asof(r.rename('rk').to_frame(), i.rename('inw').to_frame(), left_index=True, right_index=True, tolerance=pd.Timedelta('3h'), direction='nearest')
m = pd.merge_asof(m, b.rename('bat').to_frame(), left_index=True, right_index=True, tolerance=pd.Timedelta('3h'), direction='nearest').dropna()
mo = m.assign(rb=(m.rk - m.bat) / IN, ib=(m.inw - m.bat) / IN).resample('MS')[['rb', 'ib']].median()
inp = {x['sensor']: x for x in json.load(open(os.path.join(here, '..', 'pathcheck', 'inputs.json')))['rows']}
T = pd.read_csv(os.path.join(here, '..', 'gauge', 'exp301-residuals.csv')); T['t'] = pd.to_datetime(T.t, utc=True)
R = T[(T.obs_in >= 2) & (T.sensor == 'Q - Russell St 1')].copy(); R['sb'] = (inp['Q - Russell St 1']['g_model'] + R.obs_in * IN - R.L_battery) / IN
G = json.load(open(os.path.join(here, 'gauge_step.json')))
O = pd.read_csv(os.path.join(here, 'street_below_step.csv'))
fig, ax = plt.subplots(1, 2, figsize=(14, 5.6), gridspec_kw={'width_ratios': [1.35, 1]})
a = ax[0]
a.plot(mo.index, mo.rb, color='#c0392b', lw=2, label='Rockaway Inlet gauge minus Battery (monthly median)')
a.plot(mo.index, mo.ib, color='#2c7fb8', lw=2, label='Inwood gauge minus Battery (monthly median)')
a.scatter(R.t, R.sb, s=14, color='#555', alpha=.55, label='Russell St 1 street water level minus Battery (each flood)')
for lo, hi in ((R.t.min(), BREAK), (BREAK, R.t.max())):
    D = R[(R.t >= lo) & (R.t < hi)]; a.hlines(D.sb.median(), lo, hi, color='#222', lw=2.5, ls='--')
a.axvline(BREAK, color='#c0392b', ls=':', lw=1.5); a.text(BREAK, a.get_ylim()[1] * .97 if a.get_ylim()[1] > 0 else 8, '  break 2 Oct 2023\n  (after the 29 Sep storm)', color='#c0392b', va='top', fontsize=9)
go, st = G['gauge_only'], G['street']['russell1']
a.set_title(f"Rockaway Inlet jumps +{go['rk_minus_bat']/IN:.1f} in against the Battery; the street moves only "
            f"+{st['d_battery']['change_m']/IN:.1f} in\n(90 % range {st['d_battery']['ci90'][0]/IN:+.1f} to {st['d_battery']['ci90'][1]/IN:+.1f} in). Rule needed <= 0.6 in: no verdict, but most of the jump is not in the streets", fontsize=10.5, loc='left')
a.set_ylabel('high water above the Battery (inches)'); a.legend(fontsize=8.5, loc='lower left', framealpha=.9); a.grid(alpha=.3)
a.set_ylim(-4, 12)
a = ax[1]; col = {'Q - Russell St 1': '#2ca25f', 'Q - 102nd St/160th Ave': '#8856a7', 'Q - 161st Ave/99th St': '#e6550d'}
for s, D in O.groupby('sensor'): a.scatter(D.wind_axis, D.y, s=18, alpha=.7, color=col[s], label=s.replace('Q - ', ''))
k = np.polyfit(O.wind_axis, O.y, 1); xx = np.linspace(O.wind_axis.min(), O.wind_axis.max(), 2); a.plot(xx, np.polyval(k, xx), color='k', lw=2)
gw = G['gate_step_removed']['wind_axis']
a.axhline(0, color='#999', lw=1); a.axvline(0, color='#999', lw=1)
a.set_xlabel('wind along the bay, 3 h before high water (m/s)\n<- from the NE (pushes water out)      from the SW (pushes water in to Hamilton) ->')
a.set_ylabel('gauge minus street (inches; + = street below the gauge)')
a.set_title(f"Wind: a real but small lead (rank corr {gw["rho"]:.2f}, group p {gw["fam_p"]:.3f}).\nForecast gain {gw["gain"]:.2f} in of a {G["gate_step_removed"]["typical"]:.1f} in typical miss (step removed)", fontsize=10.5, loc='left')
a.legend(fontsize=8.5); a.grid(alpha=.3)
fig.text(0.01, 0.005, 'Hamilton Beach open streets, FloodNet floods >= 2 in on DEV dry-weather tides 2021-2026 (TEST/SEALED days dropped). Street level = lidar ground + FloodNet peak. '
         'Wind: NOAA Sandy Hook 8531680. Gauges: USGS 01311875, 01311850, NOAA 8518750. EXP-2026-306/307.', fontsize=8, color='#444')
plt.tight_layout(rect=(0, 0.03, 1, 1)); plt.savefig(os.path.join(here, 'chart14.png'), dpi=110)
