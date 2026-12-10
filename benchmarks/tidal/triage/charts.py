import pandas as pd, numpy as np, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
R=pd.read_csv('threshold.csv'); FT=3.28084
plt.rcParams.update({'font.size':10,'axes.spines.top':False,'axes.spines.right':False,'font.family':'DejaVu Sans'})
BL,GR,INK='#2a6fb0','#9aa3ad','#1f2933'
# 1 who is tide-driven
R=R.sort_values('csi'); fig,ax=plt.subplots(figsize=(9,7.2),facecolor='white')
col=[BL if c>=0.45 else GR for c in R.csi]
ax.barh(R.name.str.replace('Q - ','Queens: ').str.replace('BX - ','Bronx: ').str.replace('SI - ','Staten Is: '),R.csi,color=col,height=0.62)
for i,(c,z,g,n) in enumerate(zip(R.csi,R.z0,R.gauge,R.per_yr)):
    ax.text(c+0.01,i,(f"starts at {z*FT:.1f} ft, {n:.0f} floods/yr" if c>=0.45 else "tide level does not explain it"),va='center',fontsize=8.5,color=INK)
ax.axvline(0.45,color=INK,lw=0.8,ls=':'); ax.set_xlim(0,1.12)
ax.set_xlabel("How cleanly one harbor level separates flood from no-flood tides (1 = perfectly)")
ax.set_title("14 of 23 'tidal' street sensors flood when the harbor passes a fixed level",loc='left',fontsize=11.5,color=INK)
fig.text(0.01,0.01,"Dry-weather high tides only, Jan 2021 to Nov 2026, held-out test days left out. Level = NOAA gauge high water above NAVD88 (Sandy Hook, Battery or Kings Point,\nwhichever fits best). Sensors with fewer than 8 dry floods are not shown (44 of 67). Gap: sensor downtime is unknown, so some 'dry' tides may be outages.",fontsize=7.5,color='#52606d')
fig.tight_layout(rect=(0,0.05,1,1)); fig.savefig('/mnt/project-files/flood-tidal/01-which-sensors-are-tidal.png',dpi=170)
# 2 one sensor
import glob
g=pd.read_pickle(glob.glob('g_Q-beach-84-st-*_sandyhook.pkl')[0]); z=float(R[R.name=='Q - Beach 84 St'].z0.iloc[0])
fig,ax=plt.subplots(figsize=(9,5.6),facecolor='white')
d=g[~g.wet]; w=g[g.wet]
ax.scatter(d.hw*FT,d.depth*0,s=7,color=GR,alpha=0.35,label=f"high tide, street stayed dry ({len(d):,})",zorder=2)
ax.scatter(w.hw*FT,w.depth/0.0254,s=14,color=BL,alpha=0.7,label=f"high tide, street flooded ({len(w):,})",zorder=3,edgecolor='white',lw=0.3)
x=np.linspace(z,g.hw.max(),20); ax.plot(x*FT,(x-z)/0.0254,color=INK,lw=1.6,label="still-water ('bathtub') line: 1 in of street water per 1 in of harbor")
from scipy.stats import theilslopes
ww=w[w.hw>=z]; ts=theilslopes(ww.depth,ww.hw); sl=[ts[0],ts[1]]; xx=np.linspace(-sl[1]/sl[0],w.hw.max(),20); ax.plot(xx*FT,np.polyval(sl,xx)/0.0254,color=BL,lw=1.6,ls='--',label=f"what the sensor did: {sl[0]:.2f} in per in (median fit)")
ax.axvline(z*FT,color=INK,lw=0.8,ls=':'); ax.text(z*FT+0.03,ax.get_ylim()[1]*0.93,f"flooding starts near {z*FT:.1f} ft",fontsize=9,color=INK)
ax.set_xlabel("High water at NOAA Sandy Hook, ft above NAVD88"); ax.set_ylabel("Peak water on the street, inches"); ax.legend(frameon=False,fontsize=8.5,loc='upper left',bbox_to_anchor=(0,0.88))
ax.set_title("Beach 84 St, Rockaway: every dry-weather high tide since Dec 2021",loc='left',fontsize=11.5,color=INK)
fig.text(0.01,0.01,"FloodNet NYC street sensor (NYC Open Data) against NOAA CO-OPS 8531680. About 89 floods a year. Held-out test days left out.",fontsize=7.5,color='#52606d')
fig.tight_layout(rect=(0,0.04,1,1)); fig.savefig('/mnt/project-files/flood-tidal/02-beach-84-tide-vs-depth.png',dpi=170)
print(sl, z)
