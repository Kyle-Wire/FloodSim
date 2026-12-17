# EXP-519 summary + chart. Never opens any flood record.
import json,matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
r=json.load(open('runs.json'));p=json.load(open('prep.json'));o=json.load(open('../exp516/exp516.json'));M=('x1','x08','x2')
worst=max(abs(r[f'{k}_{s}']['continuityPct']) for k in M for s in('none','rain'));a={k:r[k+'_rain']['added_in'] for k in M}
line='VOID' if worst>1 else 'PASS: rain is testable, T3 EXP-2026-520 may queue once approved' if a['x1']>=1 and a['x2']>=.7 else 'tide-only' if a['x1']<1 else 'pipe-limited: no T3'
S=lambda q:{k:v for k,v in q.items() if k!='series'};V=json.load(open('verifier/res.json')) if __import__('os').path.exists('verifier/res.json') else None
tab={k:dict(tide_only_m=r[k+'_none']['pocketPeak_m'],tide_rain_m=r[k+'_rain']['pocketPeak_m'],added_in=r[k+'_rain']['added_in'],cont_dry_pct=r[k+'_none']['continuityPct'],cont_wet_pct=r[k+'_rain']['continuityPct']) for k in M+('flap_x1',)}
gr=json.load(open('grates-vs-rim.json'))
J=dict(exp='FloodSim/EXP-2026-519',bucket='DEV',tier='T2',region='new-york-ny',capability='new-york-ny.flood-compound',approval='standing approval 12 Dec (coordinator)',run_id=None,run_id_note='CHI tools/os not on THE-COW: followed by hand',
 input=dict(file='C:/Users/kylew/sparc-scratch/core/exp706a1/raw/edgemere-B.inp',sha256='fe923cc1206ff23603988e99931bf8e804268e830485a6371576e668fc348c76',build='FloodSim claude/project-thread-fsgkde f067f6f, EXP-706 A1 T0 build B'),
 table=tab,added_in=a,largest_abs_continuity_pct=worst,pass_line_outcome=line,exp516_added_in={k:o['added_in'][k] for k in M},
 tide_only_rise_vs_516_m=round(r['x1_none']['pocketPeak_m']-o['runs']['x1_none']['pocketPeak_m'],4),
 network=dict(kept_nodes=r['x1_none']['nodes'],outfalls=r['x1_none']['outfalls'],diag=r['x1_none']['diag'],grates_on_kept_nodes=gr['grates_on_kept_nodes'],grates_on_kept_nodes_gt_0p3_below_rim=len(gr['below_rim_gt_0p3'])),
 dropped_tide=p['dropped'],rain_total_mm=sum(p['rain15']),independent_check=V,runs={k:S(v) for k,v in r.items()})
json.dump(J,open('exp519.json','w'),indent=1)
fig,ax=plt.subplots(figsize=(8.6,5.2),dpi=160);fig.patch.set_facecolor('#fcfcfb');ax.set_facecolor('#fcfcfb')
L=['×0.8','×1','×2'];K=['x08','x1','x2'];import numpy as np;x=np.arange(3);w=.36
b1=ax.bar(x-w/2,[o['added_in'][k] for k in K],w,color='#a9c8ee',label='EXP-516: EXP-509 network (only ROC-532 joined)')
b2=ax.bar(x+w/2,[a[k] for k in K],w,color='#2a78d6',label='EXP-519: Core A1 build B (ROC-651 + ROC-670 joined, ROC-532 gone)')
ax.bar_label(b1,fmt='%.2f',padding=2,fontsize=9);ax.bar_label(b2,fmt='%.2f',padding=2,fontsize=9)
ax.plot([.62,1.38],[1,1],c='#52514e',lw=1.4);ax.text(1.4,1.0,' pass x1 ≥ 1.0',va='center',fontsize=8.5,color='#52514e')
ax.plot([1.62,2.38],[.7,.7],c='#52514e',lw=1.4);ax.text(2.4,.7,' pass x2 ≥ 0.7',va='center',fontsize=8.5,color='#52514e')
ax.set_xticks(x,L);ax.set_xlabel('Pipe diameter factor');ax.set_ylabel('Depth added by rain at the tide peak (in)');ax.set_ylim(0,max(o['added_in'].values())*1.28);ax.set_xlim(-.6,2.95)
ax.grid(axis='y',color='#e8e7e3');ax.set_axisbelow(True);[ax.spines[s].set_visible(False) for s in('top','right')];ax.legend(frameon=False,fontsize=8.5,loc='upper right')
ax.set_title(f'Beach 35th St pocket, 30 Oct 2025: MODELLED depth added by rain (SWMM only)\nEXP-519 outcome: {line.split(":")[0]}  ·  max |continuity| {worst:.2f} %',loc='left',fontsize=10.5)
fig.text(.01,.01,'Modelled, not observed. Model: FloodSim f067f6f build B (.inp fe923cc1…c76), EPA SWMM 5.2.4. \nRain: NOAA MRMS RadarOnly 15-min; tide: USGS 01311850 Inwood 6-min (screened); pipes/outfalls: NYC DEP open data via FloodSim build.\n Period 30 Oct 2025 12:00Z–31 Oct 00:00Z. Units: inches (1 in = 25.4 mm).',fontsize=7,color='#52514e')
fig.tight_layout(rect=(0,.06,1,1));fig.savefig('exp519-chart.png');print(line,worst,a,J['tide_only_rise_vs_516_m'])
