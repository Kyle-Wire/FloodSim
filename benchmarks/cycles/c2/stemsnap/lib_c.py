import json, os, glob, math, re, numpy as np
from urllib.parse import urlparse, parse_qs
P=os.path.join(os.path.expanduser('~'),'Documents','FloodSim Projects'); ROOT=r'C:\Users\kylew\FloodSim-c2'
def utm(zone):
    from pyproj import Transformer
    t=Transformer.from_crs(4326,32600+zone,always_xy=True); return lambda a:np.array([t.transform(x,y) for x,y in a])
def run(site,cfg):
    d=os.path.join(P,f'C2 {site} {cfg}'); r=sorted(x for x in glob.glob(d+'/runs/2*') if os.path.exists(x+'/rt2-score.json'))[-1]; return d,r
def grid(r,n):
    h=dict(l.split() for l in open(f'{r}/grids/{n}.hdr').read().strip().splitlines()); nx,ny=int(h['ncols']),int(h['nrows'])
    z=np.fromfile(f'{r}/grids/{n}.f32','<f4').reshape(ny,nx); dx=float(h['cellsize']); x0=float(h['xllcorner']); y1=float(h['yllcorner'])+ny*dx
    return np.where(z>-1000,z,np.nan),x0,y1,dx
def lidar_window(zone,x0,y0,x1,y1):
    """finest cached 3DEP tile values on a 1 m grid (row 0 = north)"""
    nx,ny=int(x1-x0),int(y1-y0); out=np.full((ny,nx),np.nan,'f4'); ts=[]
    for f in glob.glob(ROOT+r'\.cache\*.json'):
        try: u=json.load(open(f,encoding='utf-8')).get('url','')
        except Exception: continue
        if '3DEPElevation' not in u or 'exportImage' not in u: continue
        q=parse_qs(urlparse(u).query); b=[float(v) for v in q['bbox'][0].split(',')]; n=[int(v) for v in q['size'][0].split(',')]
        if int(q.get('bboxSR',['0'])[0])!=32600+zone or b[0]>=x1 or b[2]<=x0 or b[1]>=y1 or b[3]<=y0: continue
        ts.append(((b[2]-b[0])/n[0],b,n,f[:-5]))
    X=x0+.5+np.arange(nx); Y=y1-.5-np.arange(ny)
    for dx,b,n,f in sorted(ts,key=lambda t:-t[0]):
        if os.path.getsize(f)<n[0]*n[1]*4: continue
        z=np.fromfile(f,'<f4',n[0]*n[1]).reshape(n[1],n[0]); i=np.floor((X-b[0])/dx).astype(int); j=np.floor((b[3]-Y)/((b[3]-b[1])/n[1])).astype(int)
        ok=(i>=0)&(i<n[0]); okj=(j>=0)&(j<n[1]); sub=z[np.ix_(j[okj],i[ok])]; sub=np.where(np.isfinite(sub)&(sub>-1000),sub,np.nan); t=out[np.ix_(okj,ok)]; out[np.ix_(okj,ok)]=np.where(np.isfinite(sub),sub,t)
    return out,sorted({round(t[0],2) for t in ts})
