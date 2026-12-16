import json, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt, numpy as np
r=json.load(open('result.json')); K=['battery','inwood','rockaway']; lab={'battery':'The Battery\n(app today)','inwood':'Inwood\n(in the bay)','rockaway':'Rockaway Inlet\n(bay mouth)'}
col={'battery':'#9aa3ad','inwood':'#2a6fdb','rockaway':'#e07b00'}
fig,(a,b)=plt.subplots(1,2,figsize=(12,5.2),gridspec_kw={'width_ratios':[1,1.6]})
v=[r['all'][k]['wet_median_abs_in'] for k in K]
err=[[0,0,0],[0,0,0]]
for i,k in enumerate(K[1:],1):
    d=r['diff_vs_battery'][k]; lo,hi=d['wet_ci90']; base=v[0]; err[0][i]=v[i]-(base+lo); err[1][i]=(base+hi)-v[i]
a.bar([lab[k] for k in K],v,color=[col[k] for k in K],yerr=err,capsize=5)
for i,k in enumerate(K):
    s=r['all'][k]; a.text(i,v[i]+err[1][i]+0.2,f"{v[i]:.1f} in\nbias {s['wet_bias_in']:+.1f}\ncalled wet {100*s['wet_called_wet']:.0f}%\nfalse wet {100*s['false_wet_share']:.1f}%",ha='center',va='bottom',fontsize=8.5)
a.set_ylim(0,7); a.set_ylabel('Typical miss on real floods (median |miss|, in)'); a.set_title('All 6 Hamilton sensors, 250 floods over 3,932 dry-weather high tides',fontsize=10,loc='left')
for sp in ['top','right']: a.spines[sp].set_visible(False); b.spines[sp].set_visible(False)
S=list(r['per_sensor']); x=np.arange(len(S)); w=0.27
for j,k in enumerate(K):
    b.bar(x+(j-1)*w,[r['per_sensor'][s][k]['wet_median_abs_in'] for s in S],w,color=col[k],label=lab[k].replace('\n',' '))
b.set_xticks(x); b.set_xticklabels([s.split(' - ')[1].replace('/','/\n') + f"\n({r['per_sensor'][s]['battery']['n_wet']} floods)" for s in S],fontsize=8.5)
b.set_ylabel('median |miss|, in'); b.legend(frameon=False,fontsize=9); b.set_title('By sensor: Davenport sits in a bowl behind a rim, so a bathtub overfills it (the 2D model handles this)',fontsize=9.5,loc='left')
fig.suptitle('Tidal EXP-2026-301: which tide gauge should set the water level for Jamaica Bay streets?\nRockaway Inlet cuts the typical miss from 4.2 to 1.6 in (90% range of the gain 2.0-2.8 in) with almost no extra false floods',fontsize=11,x=0.01,ha='left')
fig.text(0.01,0.01,'Connected bathtub (no model run): gauge high water minus lidar ground at the sensor, when it tops the land-path crest. FloodNet DEV floods 2021-2026, dry weather only, held-out episodes never read. Bars = 90% bootstrap over high tides.',fontsize=7.5,color='#555')
plt.tight_layout(rect=(0,0.04,1,0.88)); plt.savefig('/mnt/project-files/flood-tidal/11-exp301-edge-gauge.png',dpi=150)
