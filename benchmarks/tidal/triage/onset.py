import json, numpy as np, pandas as pd, datetime as dt
W=pd.read_pickle("wl.pkl"); T=pd.read_pickle("T.pkl")
S=pd.read_csv('floodnet/sensors.csv').set_index('Sensor ID')
E=pd.read_csv('floodnet/events.csv',usecols=range(4)); E.columns=['name','sid','start','end']
E['start']=pd.to_datetime(E.start,format='%m/%d/%Y %I:%M:%S %p'); E['end']=pd.to_datetime(E.end,format='%m/%d/%Y %I:%M:%S %p')
tid=set(S[S['Tidally Influenced']=='Yes'].index)
sites=json.load(open('../sites.json'))
held=set()
for ep in sites['episodes']:
    if ep['role']!='DEV':
        d0=dt.date.fromisoformat(ep['start'])
        for i in range(-1,ep['days']+1): held.add(d0+dt.timedelta(days=i))
for _d in ('2026-09-26','2026-09-27'): held.add(dt.date.fromisoformat(_d))  # compound thread's TEST days (A1 note 2)
E['lday']=(E.start-pd.Timedelta(hours=5)).dt.date; E=E[~E.lday.isin(held)]
nt=E[~E.sid.isin(tid)]; ns=nt.start.values; ne=nt.end.values; nsid=nt.sid.values
# high waters at each gauge
HW={}
for nm in ('battery','kingspt','sandyhook'):
    s=W[(nm,'water_level')]; v=s.values; t=s.index.values
    sm=pd.Series(v).rolling(11,center=True,min_periods=1).mean().values
    k=[i for i in range(60,len(v)-60) if sm[i]==sm[i-60:i+61].max()]
    k=np.array(k); keep=[k[0]]
    for i in k[1:]:
        if (t[i]-t[keep[-1]])>np.timedelta64(8,'h'): keep.append(i)
    keep=np.array(keep); p=W[(nm,'predictions')].reindex(s.index).values
    h=pd.DataFrame(dict(t=t[keep],hw=v[keep],res=v[keep]-p[keep]))
    h['lday']=(h.t-pd.Timedelta(hours=5)).dt.date; h=h[~h.lday.isin(held)]
    # rain proxy per high water
    h['nrain']=[len(set(nsid[(ns<=x+np.timedelta64(4,'h'))&(ne>=x-np.timedelta64(4,'h'))])) for x in h.t.values]
    HW[nm]=h; print(nm,len(h),"high waters; MHW-ish median",h.hw.median().round(3))
pd.to_pickle(HW,'HW.pkl')
rows=[]
for sid in sorted(tid):
    ev=T[T.sid==sid]
    if len(ev[ev.nrain<=2])<8: continue
    a=pd.to_datetime(S.loc[sid,'Date Installed']); b=pd.to_datetime(S.loc[sid,'Date Removed']) if isinstance(S.loc[sid,'Date Removed'],str) else pd.Timestamp('2026-11-23')
    a=max(a, ev.start.min()-pd.Timedelta(days=1)) # first event bounds a late real start
    best=None
    for nm,h in HW.items():
        g=h[(h.t>=a)&(h.t<=b)&(h.nrain<=2)].copy()
        # wet if a sensor event overlaps the window HW-2h..HW+5h (covers the 3.4 h Sound lag)
        es=ev.start.values; ee=ev.end.values; pk=ev.depth_m.values
        w=[];d=[]
        for x in g.t.values:
            m=(es<=x+np.timedelta64(5,'h'))&(ee>=x-np.timedelta64(2,'h'))
            w.append(m.any()); d.append(pk[m].max() if m.any() else 0.0)
        g['wet']=w; g['depth']=d
        if g.wet.sum()<5: continue
        # best single threshold
        c=np.sort(g.hw.unique()); acc=[((g.hw>=x)==g.wet).mean() for x in c]; i=int(np.argmax(acc)); z=c[i]
        # among wet: hit, miss etc
        wetdry=acc[i]; hit=((g.hw>=z)&g.wet).sum(); miss=((g.hw<z)&g.wet).sum(); fa=((g.hw>=z)&~g.wet).sum()
        csi=hit/(hit+miss+fa)
        # depth: slope-1 above threshold vs observed (all high waters, dry ones count as 0)
        pred=np.clip(g.hw-z,0,None); err=pred-g.depth
        wm=g.wet|(g.hw>=z)
        # slope free on wet&above
        gg=g[g.wet]; sl=np.polyfit(gg.hw,gg.depth,1)[0] if len(gg)>5 else np.nan
        r=dict(sid=sid,name=S.loc[sid,'Sensor Name'],gauge=nm,n_hw=len(g),n_wet=int(g.wet.sum()),z0=z,acc=wetdry,csi=csi,
               mae_s1_in=np.abs(err[wm]).median()/0.0254, bias_s1_in=err[wm].mean()/0.0254, slope=sl, per_yr=g.wet.sum()/((b-a).days/365.25),
               lat=S.loc[sid,'Latitude'],lon=S.loc[sid,'Longitude'])
        if best is None or r['csi']>best['csi']: best=r
        g.to_pickle(f'g_{sid}_{nm}.pkl')
    if best: rows.append(best)
R=pd.DataFrame(rows).sort_values('csi',ascending=False); R.to_csv('threshold.csv',index=False)
pd.set_option('display.width',250)
print(R.drop(columns=['sid','lat','lon']).round(2).to_string())
