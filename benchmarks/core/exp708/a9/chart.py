import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt, numpy as np
fig,(a,b)=plt.subplots(1,2,figsize=(13,5.2),dpi=150,gridspec_kw={'width_ratios':[1,1.3]})
def band(ax): ax.axhspan(-1,1,color='#d9f0d3',zorder=0,label='pass line ±1 %'); ax.axhline(0,color='k',lw=.6)
# panel 1: real Edgemere network, SWMM alone, gated ends start dry
cases=['A3 window\n(seen, tuning)','18 Apr 01:00Z\n(unseen)','19 Apr 14:30Z\n(unseen)','TB523 replay\n30 Oct 2025 (unseen)']
ven=[-17.4,-10.845,-12.049,-7.794]; pat=[-1.006,-1.08,-0.003,0.007]
x=np.arange(4); band(a)
a.bar(x-.2,ven,.38,color='#9e9e9e',label='vendored SWMM 5.2.4'); a.bar(x+.2,pat,.38,color='#1f6fb4',label='A6 patch (A8)')
for i,v in enumerate(pat): a.text(i+.2,v-0.6 if v<0 else v+0.3,f'{v:+.2f}',ha='center',fontsize=8,color='#1f6fb4')
for i,v in enumerate(ven): a.text(i-.2,v-0.6,f'{v:+.1f}',ha='center',fontsize=8,color='#555')
a.set_xticks(x,cases,fontsize=8); a.set_ylabel('SWMM continuity error, raw (%)\nnegative = water made'); a.set_ylim(-20,3)
a.set_title('Real tide network (Edgemere, 32 tide gates)\nSWMM alone, tide-gated pipe ends start empty',fontsize=10); a.legend(fontsize=8,loc='lower right')
# panel 2: compound sandbox, coupled 2D + SWMM
c2=['K7 falling\ntide','K14 falling\n(off-site gate)','V4 slower\nfall (unseen)','K5 held 1.5 m\n+ rain','V1 held 1.3 m\n(unseen)','V2 held 2.0 m\n(unseen)']
ven2=[-1.171,-1.157,None,None,None,None]; a8=[-0.044,0.016,None,15.477,None,None]; a9raw=[None,None,0.05,None,8.729,8.727]; a9sh=[None,None,None,None,2.014,2.012]
x=np.arange(len(c2)); band(b)
def bars(vals,off,col,lab):
  xs=[i+off for i,v in enumerate(vals) if v is not None]; vs=[v for v in vals if v is not None]; b.bar(xs,vs,.22,color=col,label=lab)
  for xx,v in zip(xs,vs): b.text(xx,v+0.3 if v>=0 else v-0.8,f'{v:+.2f}',ha='center',fontsize=7,color=col)
bars(ven2,-.33,'#9e9e9e','vendored'); bars(a8,-.11,'#1f6fb4','A8 (A6 patch), raw'); bars(a9raw,.11,'#e08214','A9, raw (V4: same after shaft)'); bars(a9sh,.33,'#b35806','A9, after shaft water (scored)')
b.set_xticks(x,c2,fontsize=8); b.set_ylim(-3,17); b.set_ylabel('SWMM continuity error (%)\npositive = water lost from the books')
b.set_title('Compound sandbox (2D surface + SWMM), shut tide gate\nfalling tides pass; held tides still leak',fontsize=10); b.legend(fontsize=7,loc='upper left')
b.annotate('A8: 3.9 % of the rain put on the channel\nthrough a shut gate; A9 gate-flow read: 0 %',xy=(3,15.4),xytext=(3.3,12.5),fontsize=7,arrowprops=dict(arrowstyle='->',lw=.6))
fig.suptitle('FloodSim Core EXP-2026-708 A8-A9: SWMM flap-gate patch (scratch builds, not in the product). Modelled books, no measurements. 16 Dec 2026',fontsize=10)
fig.text(.01,.01,'Source: FloodSim branch claude/project-thread-vvsnm7, benchmarks/core/exp708/a8, a9. Tide: USGS 01311850 Inwood. Vendored V4/V1/V2 and A9 K7/K14/K5 not run.',fontsize=7,color='#555')
plt.tight_layout(rect=[0,.03,1,.95]); plt.savefig('/mnt/project-files/flood-core/09-exp708-a8a9.png'); print('ok')
