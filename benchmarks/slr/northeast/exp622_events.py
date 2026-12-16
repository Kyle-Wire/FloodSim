#!/usr/bin/env python3
"""EXP-2026-622 post-hoc readout (after the verdict, labelled post hoc): every dry H1 flood event with its gauge high water and
that high water's percentile among DEV high waters. Reads results/exp622-residuals.csv.  python3 exp622_events.py"""
import sys, os, json
sys.path.insert(0, os.getcwd())
import numpy as np, pandas as pd, exp616_floodnet as e616, exp622_heldout as x
TID=x.TID
sens=pd.read_csv(os.path.join(TID,'data','floodnet-sensors.csv')).rename(columns={'Sensor ID':'sid'})
tid=set(sens[sens['Tidally Influenced']=='Yes'].sid)
E=pd.read_csv(os.path.join(TID,'data','floodnet-events-slim.csv')); E.columns=['name','sid','start','end','peak_in','t2max']+list(E.columns[6:])
E['start']=pd.to_datetime(E.start,format='%m/%d/%Y %I:%M:%S %p'); E['end']=pd.to_datetime(E.end,format='%m/%d/%Y %I:%M:%S %p')
E['t2max']=pd.to_numeric(E.t2max.astype(str).str.replace(',',''),errors='coerce').fillna(0)
E['tpk']=(E.start+pd.to_timedelta(E.t2max,unit='m')).astype('datetime64[ns]')
held=e616.held_days(); E=E[~(E.start-pd.Timedelta(hours=5)).dt.date.isin(held)]
nt=E[~E.sid.isin(tid)]; ns,ne,nsid=nt.start.values,nt.end.values,nt.sid.values
T=E[E.sid.isin(tid)].copy(); T['nrain']=[len(set(nsid[(ns<=t+np.timedelta64(3,'h'))&(ne>=t-np.timedelta64(3,'h'))])) for t in T.tpk.values]
HW={g:e616.hilo(g,os.environ.get('COOPS_CACHE', '/tmp/coops')) for g in e616.GAUGES}; HW={g:h[~(h.t-pd.Timedelta(hours=5)).dt.date.isin(held)].sort_values('t').reset_index(drop=True) for g,h in HW.items()}
HW['northchannel']=HW['sandyhook'].assign(v=HW['sandyhook'].v+x.NC_OFF)
R=pd.read_csv('results/exp622-residuals.csv'); R=R[R.set=='H1']
out=[]
for _,r in R.iterrows():
    h=HW[r.gauge]; d=T[(T.sid==r.sid)&(T.nrain<=2)]
    for t,pk in zip(d.tpk,d.peak_in):
        k=h.t.searchsorted(pd.Timestamp(t).as_unit(h.t.dt.unit)); c=h.iloc[max(k-1,0):k+1]; c=c[(c.t-t).abs()<=pd.Timedelta(hours=4)]
        if not len(c): continue
        v=c.v.max(); out.append(dict(sid=r.sid,H=v,pct=round(float((h.v<v).mean()*100),1),depth_in=pk,z_low=r.z_low,S=r.S,
            dt_h=round(float((t-c.loc[c.v.idxmax(),'t'])/pd.Timedelta(hours=1)),1)))
O=pd.DataFrame(out); O['side']=np.where(O.H<O.z_low-0.15,'below',np.where(O.H>O.S+0.15,'above','inside'))
print(O.to_string())
print(O.groupby('side').agg(n=('H','size'),pct_med=('pct','median'),depth_med=('depth_in','median')))
O.to_csv('results/exp622-events.csv',index=False)
# tidal-looking events: H in top 10 % of DEV high waters
top=O[O.pct>=90]; print('events at top-10% tides',len(top),'of',len(O)); print(top.side.value_counts())
