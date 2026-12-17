# EXP-314 chart: per-stage-cell GPU/CPU depth-change ratio (1 s from a saved checkpoint), stageEdge off vs on, edge row.
import json, sys, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
F=[('ghost-E0.json','E0 first ckpt t=13832 s, stage -0.29 m'),('ghost-E1.json','E1 first ckpt t=15972 s, stage -0.48 m'),('ghost-E1-rising-t32862.json','E1 rising t=32862 s, stage 0.77 m'),('ghost-E1-highwater-t46652.json','E1 near high water t=46652 s, stage 1.45 m')]
fig,ax=plt.subplots(1,4,figsize=(16,3.6),sharey=False)
for a,(f,t) in zip(ax,F):
    r=json.load(open(f)); off=[c['ratioOff'] for c in r['cellTable'] if c['ratioOff'] is not None]; on=[c['ratioOn'] for c in r['cellTable'] if c['ratioOn'] is not None]
    bins=[0.95+0.0025*i for i in range(41)]
    a.hist([min(max(x,0.95),1.05) for x in off],bins=bins,color='#4a7ab5',alpha=.6,label='stageEdge off'); a.hist([min(max(x,0.95),1.05) for x in on],bins=bins,histtype='step',color='#c0392b',lw=1.5,label='stageEdge on')
    a.axvspan(0.98,1.02,color='#999',alpha=.15); a.set_title(t,fontsize=9); a.set_xlabel('GPU / CPU depth change, edge cells')
ax[0].set_ylabel('stage cells'); ax[0].legend(fontsize=8)
fig.suptitle('EXP-2026-314 Hamilton tide box, sides closed: GPU/CPU ghost ratio (modelled; SwiftShader GPU vs fp64 CPU, 1 s advance; FloodSim 0dd24fb; grey band 0.98-1.02)',fontsize=10)
fig.tight_layout(); fig.savefig('exp314-ghost.png',dpi=110)
