import json, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
def tsv(f):
    r=[l.split('\t') for l in open(f).read().splitlines()[1:]]; return [int(a[0])/3600 for a in r],[float(a[1]) for a in r]
fig,ax=plt.subplots(1,2,figsize=(13,4.8))
for f,lab,st in [('a12/out/v4-a10.tsv','A10 SWMM patch','--'),('a12/out/v4-control.tsv','unpatched control (reference)','-'),('a16/v4-twin.tsv','dead-end twin (held reference)',':'),('a16/v4-stub.tsv','stub gate (gateStub option)','-')]:
    t,h=tsv(f)
    if 'twin' in f: t,h=zip(*[(a,b) for a,b in zip(t,h) if a<=8100/3600])
    ax[0].plot(t,h,st,label=lab,lw=2 if 'stub' in lab else 1.3)
ax[0].axvspan(6000/3600,8100/3600,color='0.9'); ax[0].axvspan(8400/3600,10800/3600,color='#e6f0ff')
ax[0].text(1.75,-0.6,'held',fontsize=9); ax[0].text(2.4,-0.6,'gate reopens',fontsize=9)
ax[0].set_xlabel('hours'); ax[0].set_ylabel('upstream manhole J0 head (m)'); ax[0].set_title('V4 falling tide, SWMM-alone replay\nstub within 0.017 m of the control on reopening')
ax[0].legend(fontsize=8,loc='upper right'); ax[0].set_ylim(-0.7,1.8); ax[0].text(0.1,1.6,'twin shown only while the gate is shut (a dead end then fills up)',fontsize=7.5)
S=[json.loads(l) for l in open('a17/stub-dry.jsonl')]; T=[json.loads(l) for l in open('a17/twin-dry.jsonl')]
lab=[f"{s['variant']} {s['rule']}" for s in S]; En=[s['nodeLossM3']-t['nodeLossM3'] for s,t in zip(S,T)]; Eo=[s['outLossM3']-t['outLossM3'] for s,t in zip(S,T)]
x=range(len(lab)); ax[1].bar([i-0.2 for i in x],En,0.4,label='read with nodePct (A15/A16)',color='#c44'); ax[1].bar([i+0.2 for i in x],Eo,0.4,label='read with nodeOutPct (A17)',color='#36a')
ax[1].axhspan(-0.1,0.1,color='0.9',zorder=0); ax[1].text(-0.4,0.07,'pass band +-0.10 m3',fontsize=8)
ax[1].set_xticks(list(x)); ax[1].set_xticklabels(lab); ax[1].set_ylabel('gate excess E vs no-gate twin (m3)')
ax[1].set_title('Coupled held tides, compound sandbox (44 m pipe, ~15 m3 in)\nheads equal to the mm; gap was the reading'); ax[1].legend(fontsize=8,loc='upper right'); ax[1].set_ylim(-0.25,0.14)
fig.text(0.01,0.01,'Modelled (FloodSim SWMM 5.2.4 vendored, branch rcq6ee), DEV sandboxes, cloud CPU 17 Dec 2026. EXP-708 A16/A17.',fontsize=8)
fig.tight_layout(rect=(0,0.03,1,1)); fig.savefig('a17/pinb-cycle1.png',dpi=130)
