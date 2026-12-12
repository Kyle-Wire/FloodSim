# EXP-2026-202 result chart (CPU replay, 30 Oct 2025 DEV storm, real NYC basins, intake per basin scaled). Rows: THE-COW diag/exp202-rows.json, 12 Dec 2026 07:30Z.
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
BLUE,INK,INK2,RED='#257de0','#191919','#666666','#ec4647'
scales=[1,0.5,0.25]
data={'Linden Pl (sensor 0, not confirmed)':([5.48,6.47,9.55],[10.13,11.11,14.20],0.0,'guard: may rise < 2 in'),
      'Bell Blvd (sensor 11.1)':([0.05,0.05,4.89],[2.61,5.75,14.32],11.1,'pass needs >= 8.1 in'),
      'Wallabout St (sensor 18.1)':([0.05,0.05,0.05],[3.60,3.60,3.61],18.1,'reported only')}
fig,axs=plt.subplots(1,3,figsize=(16,5.8),sharey=True)
for ax,(name,(pk,m15,s,note)) in zip(axs,data.items()):
    x=range(3)
    ax.bar(x,pk,width=0.55,color=BLUE,zorder=2)
    ax.plot(x,m15,color=INK2,lw=2,ls=(0,(3,2)),marker='o',ms=6,zorder=3,label='deepest street cell within 15 m')
    for i,v in enumerate(pk): ax.text(i,v+0.4,'dry' if v<=0.06 else f'{v:.1f}',ha='center',fontsize=10,color=INK)
    ax.axhline(s,color=INK,lw=1.5); ax.text(2.35,s+0.4,f'sensor {s:g}',ha='right',fontsize=9.5)
    if 'Bell' in name: ax.axhspan(8.1,14.1,color='#e8f5ec',zorder=0); ax.text(-0.3,13.3,'pass band (within 3 in)',fontsize=8.5,color=INK2)
    if 'Linden' in name: ax.axhspan(5.48,7.48,color='#e8f5ec',zorder=0); ax.text(-0.3,7.7,'Linden may rise < 2 in',fontsize=8.5,color=INK2)
    ax.set_xticks(list(x)); ax.set_xticklabels(['real basins\n(EXP-201)','intake x0.5','intake x0.25'])
    ax.set_title(name,loc='left',fontsize=11.5); ax.set_ylim(0,21)
    for sp in ('top','right'): ax.spines[sp].set_visible(False)
    ax.grid(axis='y',color='#eeeeee',zorder=0)
axs[0].set_ylabel('peak depth at the sensor cell (in)'); axs[0].legend(loc='upper right',frameon=False,fontsize=9)
fig.suptitle('EXP-2026-202: FAIL. Cutting each real basin\'s intake to a quarter gets Bell to only 4.9 in and pushes Linden up 4.1 in; Wallabout stays dry',x=0.01,ha='left',fontsize=12.5,fontweight='bold')
fig.text(0.01,0.01,'CPU dip replay, storm of 30 Oct 2025 (DEV), real NYC DEP basins on synthetic pipes; scale multiplies each grate\'s opening area and weir length. Water books close to <1e-11 %. Bell\'s and Wallabout\'s sensor dips hold only 3.4 and 0.5 in before spilling on the 2 m ground.',fontsize=8.3,color=INK2)
plt.subplots_adjust(left=0.05,right=0.99,top=0.86,bottom=0.15,wspace=0.1)
plt.savefig('10-exp202-intake-cut.png',dpi=150)
