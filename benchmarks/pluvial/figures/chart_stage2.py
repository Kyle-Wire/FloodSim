# Stage 2 diagnosis chart (Model Dev Standard v1.0), street ponding, 11 Dec 2026. Data: two-storms-rows.csv (DEV storms only).
import csv, math, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
rows=[r for r in csv.DictReader(open('two-storms-rows.csv')) if r['A4']]
BLUE,ORANGE,GREY,INK,INK2='#257de0','#f47230','#9c9c9c','#191919','#666666'
fig,axs=plt.subplots(1,3,figsize=(18,7.2),gridspec_kw={'width_ratios':[1.5,1,1]})
# A: model vs sensor per site and storm
ax=axs[0]
def grp(r):
    m,s=float(r['A4']),float(r['sensor'])
    return 'too deep' if m-s>2 else ('too dry' if s-m>2 else 'within 2 in')
order={'too deep':0,'within 2 in':1,'too dry':2}
rows.sort(key=lambda r:(order[grp(r)],float(r['sensor'])-float(r['A4'])))
confirmed_zero={('51st Ave','08-20')}
for i,r in enumerate(rows):
    m,s=float(r['A4']),float(r['sensor']); y=len(rows)-1-i
    ax.plot([s,m],[y,y],color=GREY,lw=2,zorder=1)
    ax.scatter([m],[y],s=70,color=ORANGE,zorder=3,edgecolor='white',linewidth=1.5)
    hollow = s==0 and (r['site'],r['storm']) not in confirmed_zero
    ax.scatter([s],[y],s=70,facecolor='white' if hollow else BLUE,edgecolor=BLUE,linewidth=2,zorder=3)
    ax.text(-0.6,y,f"{r['site']}  ({'Oct 30' if r['storm']=='10-30' else 'Aug 20'})",ha='right',va='center',fontsize=9.5,color=INK)
    ax.text(max(m,s)+0.5,y,grp(r),va='center',fontsize=8.5,color=INK2)
ax.set_yticks([]); ax.set_xlim(-0.5,24); ax.set_xlabel('peak water depth at the sensor (in)')
from collections import Counter; C=Counter(grp(r) for r in rows)
ax.set_title(f"A. Model vs FloodNet sensor, 10 sites x 2 storms (DEV)\n{C['too deep']} too deep, {C['too dry']} too dry, {C['within 2 in']} within 2 in",loc='left',fontsize=11.5)
ax.scatter([],[],color=ORANGE,s=60,label='model (today, A4 score)'); ax.scatter([],[],color=BLUE,s=60,label='sensor')
ax.scatter([],[],facecolor='white',edgecolor=BLUE,linewidth=2,s=60,label='sensor 0, not confirmed (events-only data;\nonly 1 of 10 zeros is confirmed)')
ax.legend(loc='upper right',bbox_to_anchor=(1.0,0.80),fontsize=8.5,frameon=False)
for s in ('top','right','left'): ax.spines[s].set_visible(False)
ax.grid(axis='x',color='#eeeeee')
# B: inlet law ours vs Xia
ax=axs[1]; g=9.81
hs=[i/1000 for i in range(5,301)]
ours=[1000*min(0.5*2*h**1.5*math.sqrt(2*g),0.6*0.2*math.sqrt(2*g*h)) for h in hs]
ax.plot([h*100 for h in hs],ours,color=ORANGE,lw=2.2)
ax.text(30.3,ours[-1],'FloodSim today\n(still water, one grate)',va='center',fontsize=9,color=INK)
for u,a in ((0.1,0.45),(0.6,1.0)):
    q=[1000*0.226*u*0.4*(u/math.sqrt(g*h))**-0.816 for h in hs]
    ax.plot([h*100 for h in hs],q,color=BLUE,lw=2,alpha=a)
    ax.text(30.3,q[-1],f'Xia 2022 as fitted on\nBrooklyn FloodNet, u={u} m/s',va='center',fontsize=8.5,color=INK)
ax.axvspan(0.5,3,color='#f2f2f2',zorder=0); ax.text(1.7,285,'thin film\n(light rain)',ha='center',fontsize=8.5,color=INK2)
ax.set_xlim(0,42); ax.set_ylim(0,400); ax.set_xlabel('water depth over the grate (cm)'); ax.set_ylabel('intake per inlet (L/s)')
ax.set_title('B. Grate law vs two references:\nagree on deep ponds, disagree on thin films',loc='left',fontsize=11.5)
ax.text(3.5,392,'Deep pond: Xia field fit takes ~half of ours;\nlab inflow Cd 0.1-0.2 vs our 0.6\n(Gomez, Russo et al., Barcelona grate)\n\nThin film: Xia fit takes 3-5x MORE than ours,\nbut the Sheffield lab inlet (Rubinato 2017,\n8-11 mm) takes 1.5-1.6x LESS (our PV-SS10)',ha='left',va='top',fontsize=8.3,color=INK,bbox=dict(boxstyle='round',fc='white',ec='#dddddd'))
for s in ('top','right'): ax.spines[s].set_visible(False)
ax.grid(color='#eeeeee')
# C: early wetting
ax=axs[2]
def mins(a,b):
    h1,m1=map(int,a.split(':')); h2,m2=map(int,b.split(':')); return (h2*60+m2)-(h1*60+m1)
pts=[]
for r in rows:
    mw=r['model_wet_cell_utc'] or r['model_wet_dip_utc']
    if r['sensor_wet_utc'] and mw: pts.append((f"{r['site']} ({'Oct' if r['storm']=='10-30' else 'Aug'})",mins(mw,r['sensor_wet_utc'])))
pts.sort(key=lambda p:p[1])
for i,(n,d) in enumerate(pts):
    ax.barh(i,min(d,50),color=ORANGE,height=0.55)
    ax.text(min(d,50)+1 if d<=50 else 49,i,f'{d} min' if d<=50 else f'{d/60:.1f} h (model dip wet from\nlight morning rain)',va='center',ha='left' if d<=50 else 'right',fontsize=9 if d<=50 else 8,color=INK if d<=50 else 'white')
ax.set_yticks(range(len(pts))); ax.set_yticklabels([p[0] for p in pts],fontsize=9.5)
ax.axvspan(2,8,color='#dfeaf8',zorder=0); ax.text(5,len(pts)-0.4,'radar rain\nis 2-8 min\nearly',ha='center',va='top',fontsize=8.5,color=INK2)
ax.set_xlabel('model gets wet this many minutes before the sensor'); ax.set_xlim(0,50)
ax.set_title('C. Model wets early at 8 of 10 wet-sensor rows;\nrain timing explains only 2-8 min of it',loc='left',fontsize=11.5)
for s in ('top','right'): ax.spines[s].set_visible(False)
fig.suptitle('Street ponding, Stage 2 diagnosis (11 Dec 2026): two faults pull in opposite directions; the model wets early almost everywhere',x=0.01,ha='left',fontsize=13,fontweight='bold')
fig.text(0.01,0.01,'Data: FloodSim RS/base runs (A4 score), FloodNet NYC open data (DEV storms 30 Oct 2025, 20 Aug 2026 only). Panel B: src/drainage.js inletFlow (A 0.2 m2, P 2 m, Cw 0.5, Co 0.6) vs Xia et al. 2022 Q = k u A Fr^-0.816, k 0.226, A 0.4 m2 (Annis, Badas, Mascaro 2026, AWR 209:105223).\nOcean Pkwy Aug left out (no A4 row). Panel C: first wet time of the sensor cell, else of the dip.',fontsize=8,color=INK2)
plt.subplots_adjust(left=0.13,right=0.985,top=0.86,bottom=0.12,wspace=0.42); plt.savefig("08-stage2-diagnosis.png",dpi=150)
