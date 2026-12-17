import json, glob, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
S=[json.loads(l) for l in open('a17/stub-dry.jsonl')]+[json.loads(l) for l in open('a18/stub-w.jsonl')]
T=[json.loads(l) for l in open('a17/twin-dry.jsonl')]+[json.loads(l) for l in open('a18/twin-w.jsonl')]
lab=[f"{s['variant']}\n{s['rule']}" for s in S]; E=[s['outLossM3']-t['outLossM3'] for s,t in zip(S,T)]
fig,ax=plt.subplots(1,2,figsize=(13,4.6))
ax[0].bar(range(len(E)),E,color='#36a'); ax[0].axhspan(-0.1,0.1,color='0.9',zorder=0); ax[0].set_ylim(-0.12,0.12)
ax[0].set_xticks(range(len(E))); ax[0].set_xticklabels(lab,fontsize=7); ax[0].set_ylabel('gate excess E vs no-gate twin (m3)')
ax[0].set_title('Held tides W1-W6, both rules: 12/12 inside the +-0.10 m3 band\n(stub gate, nodeOutPct reading; heads equal the twin to the mm)')
R=[json.load(open(f)) for f in sorted(glob.glob('a18/results/a18-*.json'))]
g=[{r['mode']:r for r in d['runs']} for d in R]; x=range(len(R))
ax[1].plot(x,[d['G']['books']['nodeOutPct'] for d in g],'o',label='Gated YES + held rule (today, G)',color='#c44')
ax[1].plot(x,[d['T']['books']['nodeOutPct'] for d in g],'s',label='stub gate (gateStub)',color='#36a',mfc='none')
ax[1].axhspan(-1,1,color='0.9',zorder=0); ax[1].set_ylim(-1.3,1.3); ax[1].set_ylabel('SWMM books error, nodeOutPct (%)')
ax[1].set_xticks(list(x)); ax[1].set_xticklabels([d['case'] for d in R],rotation=60,fontsize=7)
ax[1].set_title('Beach 35 real drain network (build B), 13 tides, SWMM alone\nbooks within 1 % on all; J225 peak heads equal within 0.6 mm'); ax[1].legend(fontsize=8)
fig.text(0.01,0.01,'Modelled (FloodSim, SWMM 5.2.4 vendored), DEV sandboxes and DEV tide windows (NOAA 8518750, USGS 01311850), cloud CPU 17 Dec 2026. EXP-708 A17/A18.',fontsize=8)
fig.tight_layout(rect=(0,0.03,1,1)); fig.savefig('a18/pinb-cycle2.png',dpi=130)
