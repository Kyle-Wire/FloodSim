import json,glob,matplotlib; matplotlib.use("Agg"); import matplotlib.pyplot as plt
R={}
for f in glob.glob(__import__('os').path.join(__import__('os').path.dirname(__file__),'results','*.json')):
    for r in json.load(open(f))['runs']: R[r['kind']]=r
C={'free':'#c2410c','gated':'#2563eb','off':'#16a34a'}; L={'free':'free off-site outlet (A7 setup)','gated':'tide-gated off-site outlet (shoreOutfalls)','off':'no drains (control)'}
fig,(a,b)=plt.subplots(1,2,figsize=(12,4.6))
a.axhspan(1.47,1.53,color='#e5e7eb'); a.axhline(1.5,color='k',lw=1,ls='--'); a.text(0.05,1.508,'tide = still water 1.50 m (pass band ±0.03)',fontsize=8)
for k in ('off','gated','free'):
    s=R[k]['series']; a.plot([p['t']/3600 for p in s],[p['sagLevel'] if p['sagLevel'] else float('nan') for p in s],color=C[k],lw=2.2 if k!='off' else 3,ls='-' if k!='off' else ':',label=L[k])
a.text(1.5,1.392,'free outlet: settles 0.114 m low',color=C['free'],fontsize=9)
a.set_ylim(1.3,1.56); a.set_xlabel('hours'); a.set_ylabel('water level at the site sag (m)')
a.set_title('A. Level at the site: gate and no-drains both reach still water',fontsize=10,loc='left'); a.legend(fontsize=8,loc='lower right',frameon=False)
for k in ('free','gated'):
    s=R[k]['series']; b.plot([p['t']/3600 for p in s],[max(p['outVol'],0.1) for p in s],color=C[k],lw=2.2,label=L[k])
b.set_yscale('log'); b.set_xlabel('hours'); b.set_ylabel('water out through the off-site outlet (m³, cumulative)')
b.set_ylim(0.05,1e5); b.text(1.2,2.2e4,'10,682 m³ and still rising',color=C['free'],fontsize=9)
b.text(0.6,4,'77 m³ in the first 30 min, then none\n(3.4 % of inflow, rule < 1 %: FAIL)\nSWMM books −15.8 % through a shut gate',color=C['gated'],fontsize=9)
b.set_title('B. Gate cuts the sink ~140x but leaks once at start-up',fontsize=10,loc='left'); b.legend(fontsize=8,loc='lower right',frameon=False)
for ax in (a,b):
    for sp in ('top','right'): ax.spines[sp].set_visible(False)
fig.suptitle('EXP-2026-600 (CPU sandbox, 120 x 80 m plain, tide through a 2 m gap, 3 h): verdict FAIL on the leak line',fontsize=11,x=0.01,ha='left')
import sys; fig.tight_layout(); fig.savefig(sys.argv[1] if len(sys.argv)>1 else 'exp600-result.png',dpi=150,facecolor='white')
