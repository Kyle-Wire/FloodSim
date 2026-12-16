import json,datetime as dt,sys
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt, matplotlib.dates as md
d=json.load(open('/tmp/fn.json'))
sens=[('BK-wallabout-st-throop-ave-19qu40','Wallabout St/Throop (DEV sensor), 3.96 m','#c0392b',2.6),
('BK-lee-ave-middleton-st-19qok0','Lee/Middleton, 3.66 m','#e67e22',1.4),
('BK-walton-st-marcy-ave-19qww0','Walton/Marcy, 3.66 m','#d4a017',1.4),
('BK-kent-ave-wallabout-st-19r2g0','Kent/Wallabout (1.0 km from outfall), 4.17 m','#2e86c1',1.4),
('BK-wythe-ave-wallabout-st-19qzo0','Wythe/Wallabout (1.1 km from outfall), 3.85 m','#5dade2',1.4),
('BK-halsey-st-throop-ave-2mfhfo','Halsey/Throop (hill, no tide reach), 14.62 m','#7f8c8d',1.4)]
fig,(a1,a2)=plt.subplots(2,1,figsize=(11,8),sharex=True,gridspec_kw={'height_ratios':[1,1.6]})
b=json.load(open('/tmp/w/bat.json'))['data']; p=json.load(open('/tmp/w/pred.json'))['predictions']
f=lambda s:dt.datetime.strptime(s,'%Y-%m-%d %H:%M')
a1.plot([f(r['t']) for r in b],[float(r['v'])*3.281 for r in b],color='#1a5276',lw=2,label='Observed harbor level, The Battery (NOAA 8518750)')
a1.plot([f(r['t']) for r in p],[float(r['v'])*3.281 for r in p],color='#1a5276',lw=1.2,ls='--',label='Predicted tide (no surge)')
mn=(3.105-1.848)*3.281
a1.axhline(mn,color='#922b21',lw=1,ls=':'); a1.text(dt.datetime(2025,10,30,18,2),mn-0.28,'NOS minor coastal flood level',color='#922b21',fontsize=8)
a1.set_ylabel('Water level, ft NAVD88'); a1.legend(loc='upper right',fontsize=8,frameon=False)
a1.set_title('Wallabout, 30 Oct 2025: harbor surge peak and street water nearby (all observed, no model)',fontsize=12,loc='left')
for sid,lab,col,lw in sens:
  x=[r for r in d if r['sensor_id']==sid and r['flood_start_time'].startswith('2025-10-30')][0]
  t0=dt.datetime.fromisoformat(x['flood_start_time'])
  ts=x['flood_profile_time_secs'];ds=x['flood_profile_depth_inches']
  ts=json.loads(ts) if isinstance(ts,str) else ts; ds=json.loads(ds) if isinstance(ds,str) else ds
  a2.plot([t0+dt.timedelta(seconds=float(t)) for t in ts],[float(v) for v in ds],color=col,lw=lw,label=lab)
a2.axhline(4,color='k',lw=0.6,ls=':'); a2.text(dt.datetime(2025,10,30,20,58),4.2,'4 in',fontsize=8)
a2.axvline(dt.datetime(2025,10,30,19,28),color='#555',lw=0.8,ls='--'); a2.text(dt.datetime(2025,10,30,19,30),18.5,'end of peak rain hour\n(EXP-211 timing)',fontsize=8,color='#555')
a2.set_ylabel('Water depth at sensor, in (FloodNet, 1-min)'); a2.legend(fontsize=8,frameon=False,loc='upper right',title='Sensor, ground at sensor (3DEP 10 m, m NAVD88)',title_fontsize=8)
a2.xaxis.set_major_formatter(md.DateFormatter('%H:%M')); a2.set_xlabel('30 Oct 2025, UTC (EDT = UTC-4)')
a2.set_xlim(dt.datetime(2025,10,30,18,0),dt.datetime(2025,10,30,21,15))
fig.text(0.01,0.005,'Sources: NOAA CO-OPS 8518750 verified 6-min; NYC FloodNet events aq7i-eu5q + metadata kb2e-tjy3; USGS 3DEP 1/3 arc-sec; outfall NCB-014 from NYC Citywide Outfalls. FloodSim EXP-2026-213/214, main 226a38b.',fontsize=7,color='#444')
for a in (a1,a2):
  for s in ('top','right'): a.spines[s].set_visible(False)
plt.tight_layout(rect=(0,0.02,1,1)); plt.savefig(sys.argv[1],dpi=150)
