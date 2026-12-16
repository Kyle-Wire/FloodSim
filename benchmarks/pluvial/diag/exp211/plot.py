import json,sys
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
D='C:/Users/kylew/FloodSim-pond3/benchmarks/pluvial/diag/exp211/'
fig,axs=plt.subplots(1,2,figsize=(13,5),gridspec_kw={'width_ratios':[3,2]})
col={'w-free':'#888','w-S':'#bbb','w-T035':'#7fb3d5','w-T070':'#2471a3','w-T100':'#1b2631','w-T070dry':'#e67e22'}
for j,c in col.items():
    i=json.load(open(D+j+'.json')); i=i.get('info',i); e=i['exp211']; H=e['H_in']
    t=[r[0]/3600 for r in e['trace_low']]; d=[max(0,r[1]-H) for r in e['trace_low']]
    axs[0].plot(t,d,color=c,lw=2 if j!='w-S' else 4,ls='--' if j=='w-T070dry' else '-',label=j,zorder=3 if j!='w-S' else 2)
tr=e['trunk']
for a,b,lab,cl in [(tr['peak_hour_s'][0],tr['peak_hour_s'][1],'peak rain hour','#d6eaf8'),(tr['rise_start_s'],tr['fall_end_s'],'trunk hydrograph (rise-hold-fall)','#fdebd0')]:
    axs[0].axvspan(a/3600,b/3600,color=cl,alpha=.6,zorder=0,label=lab)
axs[0].set_xlim(12,19); axs[0].set_xlabel('hours from model start (storm 30 Oct 2025, start 04:04 UTC)')
axs[0].set_ylabel('FloodNet-datum reading (in) = depth on 1 m low - H (9.13 in)')
axs[0].set_title('Wallabout St & Throop Ave: modelled reading at the sensor low'); axs[0].legend(fontsize=8,loc='upper left'); axs[0].grid(alpha=.3)
i=json.load(open(D+'l-T070.json')); i=i.get('info',i); e=i['exp211']; H=e['H_in']; tr=e['trunk']
t=[r[0]/3600 for r in e['trace_low']]; d=[max(0,r[1]-H) for r in e['trace_low']]
axs[1].axvspan(tr['peak_hour_s'][0]/3600,tr['peak_hour_s'][1]/3600,color='#d6eaf8',alpha=.6,label='peak rain hour')
axs[1].axvspan(tr['rise_start_s']/3600,tr['fall_end_s']/3600,color='#fdebd0',alpha=.6,label='trunk hydrograph')
axs[1].plot(t,d,color='#2471a3',lw=2,label='l-T070 (tide kept)'); axs[1].set_xlim(0,20)
axs[1].set_title('Linden (Whitestone Expwy): l-T070'); axs[1].set_xlabel('hours from model start (04:14 UTC)'); axs[1].set_ylabel('reading (in), H = 4.69 in'); axs[1].legend(fontsize=8); axs[1].grid(alpha=.3)
fig.text(0.01,0.01,'MODELLED, not observed. FloodSim CPU solver + SWMM 5.2.4, EXP-2026-211 (pond3 f4f4e7c), real NYC DEP inlets, 1 m downscaled depth (downscaleDepth). w-S and w-free overlap.',fontsize=8)
plt.tight_layout(rect=(0,0.03,1,1)); plt.savefig(D+'exp211-low-traces.png',dpi=130)
