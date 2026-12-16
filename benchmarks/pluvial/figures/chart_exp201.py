# EXP-2026-201 result chart (CPU dip replay, 30 Oct 2025 DEV storm). Numbers from THE-COW diag/exp201-rows.json, 12 Dec 2026 03:21Z.
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
BLUE,ORANGE,AQUA,GREY,INK,INK2='#257de0','#f47230','#00b894','#7a7a7a','#191919','#666666'
sites=[('Linden Pl','0 (not confirmed)',0.0,{'assumed':(12.16,16.81,1.0),'corner':(5.78,10.43,1.0),'real':(5.48,10.13,0.16)},None,'dip holds 11.8 in before it spills'),
       ('Wallabout St','18.1',18.1,{'assumed':(0.05,6.15,0.01),'corner':(0.05,3.62,0.19),'real':(0.05,3.60,0.08)},(15.11,27.57),'dip holds 0.5 in before it spills'),
       ('Bell Blvd','11.1',11.1,{'assumed':(6.68,16.21,1.0),'corner':(0.05,9.22,0.95),'real':(0.05,2.61,0.67)},(16.18,25.72),'dip holds 3.4 in before it spills')]
fig,axs=plt.subplots(1,3,figsize=(17,6.4),sharey=True)
cols={'assumed':ORANGE,'corner':AQUA,'real':BLUE}
for ax,(name,lab,sens,arms,off,note) in zip(axs,sites):
    xs=list(arms)+(['drains off'] if off else [])
    for i,k in enumerate(xs):
        v,m15,fill=(arms[k] if k in arms else (off[0],off[1],None))
        c=cols.get(k,GREY)
        ax.bar(i,v,width=0.55,color=c,zorder=2)
        ax.plot([i-0.3,i+0.3],[m15,m15],color=c,lw=2,ls=(0,(3,2)),zorder=3)
        ax.text(i,v+0.4,f'{v:.1f}' if v>0.06 else 'dry',ha='center',fontsize=10,color=INK)
        if fill is not None: ax.text(i,-2.2,f'nearest grate\n{int(round(fill*100))}% full',ha='center',fontsize=8,color=INK2)
    ax.axhline(sens,color=INK,lw=1.5,zorder=1); ax.text(len(xs)-0.55,sens+0.4,f'sensor {lab}',ha='right',fontsize=9.5,color=INK)
    ax.set_xticks(range(len(xs))); ax.set_xticklabels(xs,fontsize=10); ax.set_ylim(-3.5,30)
    ax.set_title(f'{name}\n{note}',loc='left',fontsize=11.5)
    for s in ('top','right'): ax.spines[s].set_visible(False)
    ax.grid(axis='y',color='#eeeeee',zorder=0)
axs[0].set_ylabel('peak depth at the sensor cell (in)')
axs[0].plot([],[],color=GREY,lw=2,ls=(0,(3,2)),label='deepest street cell within 15 m (M15)'); axs[0].legend(loc='upper right',frameon=False,fontsize=9)
fig.suptitle('EXP-2026-201 (CPU replay, storm of 30 Oct 2025): the corner rule lands where the city map does; with drains in the right places, the too-dry sites get drier',x=0.01,ha='left',fontsize=12.5,fontweight='bold')
fig.text(0.01,0.01,'Bars: sensor-cell peak. Assumed = today\'s synthetic grates; corner = A10.1 kerb-corner rule; real = NYC DEP catch basins; all on the same synthetic pipes. "dry" = under 0.05 in. Water books close to <1e-11 % in all 11 runs. Linden\'s October zero is not confirmed by FloodNet records.',fontsize=8.3,color=INK2)
plt.subplots_adjust(left=0.05,right=0.99,top=0.82,bottom=0.12,wspace=0.12)
plt.savefig('09-exp201-inlet-sets.png',dpi=150)
