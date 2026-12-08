import json, sys, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
d=json.load(open(sys.argv[1])); rows=sorted(d['rows'],key=lambda r:r['error'])
fig,ax=plt.subplots(figsize=(12,7.5)); fig.patch.set_facecolor('white')
for i,r in enumerate(rows):
    lab=f"{r['state']} {r['id']}"
    if r['missedDn1k']: c,txt='#c0392b','listed bridge 12 m below gauge, NOT in OSM'
    elif r['nextDnS'] is not None and r['nextDnS']<=1000: c,txt='#2a7d3c',f"listed bridge {r['nextDnS']} m below, in OSM"
    elif r['nextDnS'] is not None: c,txt='#7f8c8d',f"nearest listed bridge {r['nextDnS']} m below, in OSM"
    else: c,txt='#7f8c8d','no listed bridge below gauge (within 2 km)'
    a=r.get('nbiWithin100m')
    if a is not None and a<0: txt+=f'; road bridge AT gauge ({-a} m above, in OSM)'
    if r['id']=='01115276': txt='no listed bridge; dams upstream'
    if r['id']=='13047600': txt+=' (canal, not the river)'
    ax.barh(i,r['error'],color=c,height=0.7)
    ax.text(max(r['error'],0)+0.05,i,txt,va='center',fontsize=8.5,color='#333')
ax.set_yticks(range(len(rows))); ax.set_yticklabels([f"{r['state']} {r['id']}" for r in rows],fontsize=9)
ax.axvspan(-0.3,0.3,color='#2a7d3c',alpha=0.08); ax.axvline(0,color='#999',lw=0.8)
ax.set_xlim(-0.6,7.2); ax.set_xlabel('FloodSim level error at gauge (m, + = too high)')
ax.set_title('Do bridges missing from OpenStreetMap explain the flood misses? No.\nUS bridge register (NBI) vs OSM along each of the 23 DEV rivers',loc='left',fontsize=13,weight='bold')
ax.text(0.98,0.04,"Only 1 of 23 sites has a listed bridge in 1 km downstream that OSM lacks (OK, 0.85 m miss).\n"
 "Pass line met on a technicality: median 0.85 vs 0.54 m, gap 0.31 m, but n = 1.\n"
 "The five worst sites have no missing bridge below the gauge. More listed bridges below = smaller misses (rho -0.25).\n"
 "Lead found after the fact (untested): 9 sites with a road bridge 3-79 m ABOVE the gauge miss by median 1.07 m vs 0.52 m.\n"
 "Green band: pass (within 0.30 m). Source: FHWA NBI (NTAD, June 2023), OSM, USGS NLDI; protocol NBI-1.",
 transform=ax.transAxes,ha='right',va='bottom',fontsize=8.5,color='#444',bbox=dict(fc='white',ec='#ddd'))
for sp in ['top','right']: ax.spines[sp].set_visible(False)
plt.tight_layout(); plt.savefig(sys.argv[2],dpi=150,facecolor='white')
