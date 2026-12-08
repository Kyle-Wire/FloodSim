import json, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt, numpy as np
d=json.load(open('keep-summary.json'))
V=['main','cand','cand-F1','cand-F2','cand-F3','cand-F4','cand-F6','cand-F7']
lab={'main':'Current model','cand':'Candidate c1','cand-F1':'c1 without F1 carve','cand-F2':'c1 without F2 steep n','cand-F3':'c1 without F3 bridge loss','cand-F4':'c1 without F4 steady fit','cand-F6':'c1 without F6 section gauge','cand-F7':'c1 without F7 entry'}
S={'06709530':'Plum Creek CO','06730200':'Boulder Creek CO'}
C={'06709530':'#2a6fdb','06730200':'#d9822b'}
fig,ax=plt.subplots(1,2,figsize=(14,6.2),gridspec_kw={'width_ratios':[1.05,1]})
# panel A: signed error per measurement (matched rows), per variant
y=np.arange(len(V))[::-1]
for i,v in enumerate(V):
    for k,(s,off) in enumerate([('06709530',0.13),('06730200',-0.13)]):
        e=d['e'][s][v]; vals=[e[q] for q in ['11.1','15.065','32.564']] if s=='06709530' else e
        ax[0].scatter(vals,[y[i]+off]*len(vals),s=46,color=C[s],edgecolor='white',linewidth=1.2,zorder=3,label=S[s] if i==0 else None)
ax[0].axvline(0,color='#444',lw=1)
ax[0].axvspan(-0.30,0.30,color='#2e9e5b',alpha=0.08,zorder=0)
ax[0].text(0.0,-0.75,'pass band ±0.30 m (RT-2 rule)',ha='center',fontsize=8.5,color='#2e7d4f')
ax[0].set_ylim(-1.0,len(V)-0.4)
ax[0].set_yticks(y); ax[0].set_yticklabels([lab[v] for v in V],fontsize=10)
ax[0].set_xlabel('Model level minus USGS field measurement at the gauge (m)\n+ = model too high, − = too low',fontsize=10)
ax[0].set_title('Error at each field measurement (same measurements for every version)',fontsize=11,loc='left')
ax[0].legend(frameon=False,loc='lower right',fontsize=9)
ax[0].grid(axis='x',color='#ddd',lw=0.8); ax[0].set_axisbelow(True)
for s in ['top','right']: ax[0].spines[s].set_visible(False)
import statistics as st
pm=[]
for v in V:
    p=[abs(d['e']['06709530'][v][q]) for q in ['11.1','15.065','32.564']]; b=[abs(x) for x in d['e']['06730200'][v]]; pm.append(st.median(p+b))
main=pm[0]
bars=ax[1].barh(y,pm,color=['#777']+['#2a6fdb']+['#9db8e8']*6,height=0.62,edgecolor='white',linewidth=2)
ax[1].axvline(main,color='#555',lw=1,ls='--'); ax[1].axvspan(main,main+0.05,color='#e0a400',alpha=0.15)
ax[1].text(main+0.025,-0.75,'keep-rule margin (main + 0.05 m)',ha='center',fontsize=8.5,color='#8a6d00')
ax[1].set_ylim(-1.0,len(V)-0.4)
for yy,v in zip(y,pm): ax[1].text(v+0.004,yy,f'{v:.3f} m',va='center',fontsize=9)
ax[1].set_yticks(y); ax[1].set_yticklabels([]); ax[1].set_xlim(0,0.40)
ax[1].set_xlabel('Pooled median |error| over both sites (m), matched measurements',fontsize=10)
ax[1].set_title('Keep rule: candidate within 0.05 m of current model → PASS',fontsize=11,loc='left')
for s in ['top','right']: ax[1].spines[s].set_visible(False)
ax[1].grid(axis='x',color='#ddd',lw=0.8); ax[1].set_axisbelow(True)
fig.suptitle('Flood cycle 1 rehearsal (DEV sites, 14 runs on THE-COW, 8 Dec 2026): the candidate is safe but barely moves the level',fontsize=12.5,x=0.01,ha='left',weight='bold')
fig.text(0.01,0.01,'Matched rows: 3 Plum + 6 Boulder measurements that every version can read (keep.mjs reading: main 0.293, cand 0.292 with unmatched rows). Fix effects on level are 0-8 cm; site errors are 17-110 cm.\nAt Plum, two measurements 0.1 m³/s apart differ by 0.55 m (reference unstable, flagged by RT-1).\nRock River (R3, bridges) not run. F4 is a scoring rule (cand-F4 = cand run scored without it). Spent (DEV) data only: no claim rests on these numbers.',fontsize=8.3,color='#555')
plt.tight_layout(rect=(0,0.07,1,0.95)); plt.savefig('c1_rehearsal.png',dpi=150)
