"""Fetch USGS 3DEP lidar points (EPT, usgs-lidar-public on AWS, public domain) inside a corridor polygon.
usage: ept_fetch.py <resource> <corridor_3857.wkt> <out.npz>"""
import sys, json, io, urllib.request, concurrent.futures as cf
import numpy as np, laspy
from shapely import wkt, prepared
from shapely.geometry import box
import shapely
BASE='https://s3-us-west-2.amazonaws.com/usgs-lidar-public/'
res, wktf, out = sys.argv[1:4]
poly = wkt.loads(open(wktf).read()); pp = prepared.prep(poly)
def get(u):
    for i in range(4):
        try: return urllib.request.urlopen(u, timeout=60).read()
        except Exception as e: err=e
    raise err
ept = json.loads(get(BASE+res+'/ept.json'))
B = ept['bounds']
def nb(d,x,y,z):
    s=(B[3]-B[0])/2**d
    return B[0]+x*s, B[1]+y*s, B[0]+(x+1)*s, B[1]+(y+1)*s
nodes=[]
def walk(key):
    h=json.loads(get(BASE+res+f'/ept-hierarchy/{key}.json'))
    sub=[]
    for k,c in h.items():
        d,x,y,z=map(int,k.split('-'))
        if not pp.intersects(box(*nb(d,x,y,z))): continue
        if c==-1: sub.append(k)
        elif c>0: nodes.append(k)
    for k in sub: walk(k)
walk('0-0-0-0')
print(len(nodes),'nodes', file=sys.stderr)
def read(k):
    las = laspy.read(io.BytesIO(get(BASE+res+f'/ept-data/{k}.laz')))
    x,y=np.asarray(las.x),np.asarray(las.y)
    m = shapely.contains_xy(poly, x, y)
    return (x[m],y[m],np.asarray(las.z)[m],np.asarray(las.classification)[m].astype(np.uint8),
            np.asarray(las.return_number)[m].astype(np.uint8),np.asarray(las.number_of_returns)[m].astype(np.uint8),
            np.asarray(las.intensity)[m].astype(np.uint16))
parts=[]
with cf.ThreadPoolExecutor(16) as ex:
    for i,p in enumerate(ex.map(read,nodes)):
        parts.append(p)
cols=[np.concatenate([p[i] for p in parts]) for i in range(7)]
np.savez_compressed(out, x=cols[0],y=cols[1],z=cols[2],cls=cols[3],rn=cols[4],nr=cols[5],inten=cols[6])
print(out, len(cols[0]), 'points', np.unique(cols[3],return_counts=True), file=sys.stderr)
