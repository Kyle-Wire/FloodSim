# Snap the NHD stem to the lidar channel: cheapest path over 1 m lidar within 80 m of the stem, cost = 0.05 + (height above the
# lowest ground within 40 m)^2 per metre. Lidar only (no run needed), so it works away from gauges. -> snap-<st>.json
from lib_c import *
import sys,os,json,math,numpy as np
from scipy.ndimage import distance_transform_edt,minimum_filter,gaussian_filter1d; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra; import pickle
prof,_,_=pickle.load(open(os.path.join(os.environ['TEMP'],'control2.pkl'),'rb'))
for site,st in [('05063398','MN'),('010965852','NH'),('01452000','PA')]:
    m=json.load(open(st+'.json')); ny,nx=m['ny'],m['nx']; d,r=run(site,'G3'); rt=json.load(open(d+'/rt1.json',encoding='utf-8')); L,_=lidar_window(rt['zone'],m['x0'],m['y1']-ny,m['x0']+nx,m['y1']); np.where(np.isfinite(L),L,999).astype('<f4').tofile(st+'-lid.f32')
    P=np.array(m['pts']); far=np.ones((ny,nx),bool); D=[]
    for (ax,ay),(bx,by) in zip(P[:-1],P[1:]):
        n=int(max(1,math.hypot(bx-ax,by-ay)*2)); t=np.linspace(0,1,n+1); i=np.round(ax+(bx-ax)*t).astype(int); j=np.round(ay+(by-ay)*t).astype(int); ok=(i>=0)&(j>=0)&(i<nx)&(j<ny); far[j[ok],i[ok]]=False
    ok=(distance_transform_edt(far)<=80)&np.isfinite(L); h=L-minimum_filter(np.where(np.isfinite(L),L,1e9),81); c=.05+h**2; ids=np.full(L.shape,-1); J,I=np.nonzero(ok); ids[J,I]=np.arange(len(J)); R,C,V=[],[],[]
    for dj,di in ((0,1),(1,0),(1,1),(1,-1)):
        a,b=J+dj,I+di; q=(a<ny)&(b<nx)&(b>=0); q[q]&=ok[a[q],b[q]]; R.append(ids[J[q],I[q]]);C.append(ids[a[q],b[q]]);V.append((c[J[q],I[q]]+c[a[q],b[q]])/2*math.hypot(dj,di))
    G=coo_matrix((np.concatenate(V),(np.concatenate(R),np.concatenate(C))),shape=(len(J),)*2).tocsr(); inn=[p for p in P if 0<=p[0]<nx and 0<=p[1]<ny and ok[int(p[1]),int(p[0])]]; near=lambda p:int(np.argmin((I-p[0])**2+(J-p[1])**2)); s,k=near(inn[0]),near(inn[-1]); _,pr=dijkstra(G,directed=False,indices=s,return_predecessors=True); o=[k]
    while o[-1]!=s:o.append(pr[o[-1]])
    o=np.array(o[::-1]); X=gaussian_filter1d(I[o].astype(float),8)[::10]; Y=gaussian_filter1d(J[o].astype(float),8)[::10]; p=prof[st+' G3']; q=(p['x']>-600)&(p['x']<1200); dd=[np.hypot(X-(a-m['x0']),Y-(m['y1']-b)).min() for a,b in zip(p['X'][q],p['Y'][q])]; dn=[np.hypot(np.interp(np.linspace(0,1,5000),np.linspace(0,1,len(P)),P[:,0])-(a-m['x0']),np.interp(np.linspace(0,1,5000),np.linspace(0,1,len(P)),P[:,1])-(m['y1']-b)).min() for a,b in zip(p['X'][q],p['Y'][q])]
    json.dump(np.c_[X,Y].tolist(),open(f'snap-{st}.json','w')); print(st,'offset from the run\'s real channel, median/max m: snapped',round(np.median(dd),1),round(max(dd),1),'| NHD',round(np.median(dn),1),round(max(dn),1))
