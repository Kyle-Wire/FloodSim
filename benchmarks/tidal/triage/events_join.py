import json, numpy as np, pandas as pd, datetime as dt
W=pd.read_pickle("wl.pkl")
S=pd.read_csv('floodnet/sensors.csv'); E=pd.read_csv('floodnet/events.csv',usecols=range(11))
E.columns=['name','sid','start','end','peak_in','t2max','t2drain','dur','d4','d12','d24']
E['start']=pd.to_datetime(E.start,format='%m/%d/%Y %I:%M:%S %p'); E['end']=pd.to_datetime(E.end,format='%m/%d/%Y %I:%M:%S %p')
E['t2max']=pd.to_numeric(E.t2max.astype(str).str.replace(',',''),errors='coerce').fillna(0); E['peak_in']=pd.to_numeric(E.peak_in.astype(str).str.replace(',',''),errors='coerce'); E['tpk']=E.start+pd.to_timedelta(E.t2max,unit='m')
tid=set(S[S['Tidally Influenced']=='Yes']['Sensor ID'])
E['tidal']=E.sid.isin(tid)
# held-out days (TEST/SEALED episodes): never read per sensor
sites=json.load(open('../sites.json'))
held=set()
for ep in sites['episodes']:
    if ep['role']!='DEV':
        d0=dt.date.fromisoformat(ep['start'])
        for i in range(-1,ep['days']+1): held.add(d0+dt.timedelta(days=i))   # +-1 day margin
for _d in ('2026-09-26','2026-09-27'): held.add(dt.date.fromisoformat(_d))  # compound thread's TEST days (A1 note 2)
E['lday']=(E.start-pd.Timedelta(hours=5)).dt.date
n0=len(E); E=E[~E.lday.isin(held)].copy(); print("events",n0,"->",len(E),"after dropping held-out days")
# rain proxy: non-tidal sensors with an event overlapping +-3 h of the peak
nt=E[~E.tidal].sort_values('start'); ns=nt.start.values; ne=nt.end.values; nsid=nt.sid.values
T=E[E.tidal].copy()
def nrain(t):
    a=t-np.timedelta64(3,'h'); b=t+np.timedelta64(3,'h')
    m=(ns<=b)&(ne>=a); return len(set(nsid[m]))
T['nrain']=[nrain(t) for t in T.tpk.values]
for (nm,prod),s in W.items():
    if prod!='water_level': continue
    p=W[(nm,'predictions')]
    idx=s.index.values; v=s.values; pv=p.reindex(s.index).values
    mx=[];res=[];lag=[];at=[]
    for t in T.tpk.values:
        i0=np.searchsorted(idx,t-np.timedelta64(4,'h')); i1=np.searchsorted(idx,t+np.timedelta64(4,'h'))
        if i1<=i0: mx.append(np.nan);res.append(np.nan);lag.append(np.nan);at.append(np.nan);continue
        k=i0+np.nanargmax(v[i0:i1]); mx.append(v[k]); res.append(v[k]-pv[k]); lag.append((t-idx[k])/np.timedelta64(1,'m'))
        j=min(np.searchsorted(idx,t),len(v)-1); at.append(v[j])
    T[nm+'_hw']=mx; T[nm+'_res']=res; T[nm+'_lag']=lag; T[nm+'_at']=at
T['depth_m']=T.peak_in*0.0254
T.to_pickle('T.pkl')
print(len(T),"tidal-sensor events;", (T.nrain<=2).sum(),"with <=2 non-tidal sensors wet (dry proxy)")
# per sensor: is flooding tide-driven? compare gauge level at event peak with the gauge's level distribution
out=[]
for sid,g in T.groupby('sid'):
    d=g[g.nrain<=2]
    r=dict(sid=sid,name=g.name.iloc[0],n=len(g),n_dry=len(d),med_hw_all=g.battery_hw.median())
    if len(d)>=8:
        for nm in ('battery','kingspt','sandyhook'):
            x=d[nm+'_hw'].values; y=d.depth_m.values
            A=np.c_[x,np.ones(len(x))]; (a,b),*_=np.linalg.lstsq(A,y,rcond=None); rs=y-A@[a,b]
            # slope-1 fit (what a still-water model does): only the threshold is free
            z0=np.median(x-y); r1=y-(x-z0)
            r.update({nm+'_slope':a,nm+'_rmse_free':rs.std(),nm+'_z0':z0,nm+'_rmse_s1':np.sqrt(np.mean(r1**2)),nm+'_r':np.corrcoef(x,y)[0,1],nm+'_lag':d[nm+'_lag'].median()})
        r['min_hw_dry']=d.battery_hw.min(); r['med_depth_in']=d.peak_in.median(); r['max_depth_in']=d.peak_in.max()
    out.append(r)
O=pd.DataFrame(out).sort_values('n_dry',ascending=False); O.to_csv('per_sensor.csv',index=False)
pd.set_option('display.width',250); pd.set_option('display.max_columns',40)
c=['name','n','n_dry','med_depth_in','max_depth_in','battery_slope','battery_r','battery_rmse_s1','sandyhook_slope','sandyhook_r','sandyhook_rmse_s1','kingspt_slope','kingspt_r','kingspt_rmse_s1','battery_z0','sandyhook_z0','battery_lag','sandyhook_lag']
print(O[O.n_dry>=8][c].round(2).to_string())
