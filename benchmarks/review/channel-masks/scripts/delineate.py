"""Delineate the creek channel from 3DEP lidar grids (grid.py output) along the OSM creek line.
Water at flight = no ground-level lidar returns near the line; bank top per cross-section = stage of minimum
width/depth ratio above the flight water level (the stage just before the section spills onto the floodplain).
usage: delineate.py <grid.npz> <exp148 geojson> <creek name> <out prefix> [max_half_m] [max_h_m]"""
import sys, json, math, numpy as np
from shapely.geometry import shape, LineString, Polygon, mapping, Point
from shapely.ops import unary_union, linemerge, transform
from pyproj import Transformer
from scipy import ndimage as ndi
gp, gj, name, out = sys.argv[1:5]
HALF=float(sys.argv[5]) if len(sys.argv)>5 else 120; HMAX=float(sys.argv[6]) if len(sys.argv)>6 else 4.0
g=np.load(gp); x0,y0=float(g['x0']),float(g['y0']); dem=g['dem'].astype(float); ny,nx=dem.shape
inc=ndi.binary_closing(g['cnt_all']>0,iterations=3)|(g['cnt_all']>0)
to=Transformer.from_crs(4326,32618,always_xy=True).transform; back=Transformer.from_crs(32618,4326,always_xy=True).transform
d=json.load(open(gj))
area=[shape(f['geometry']) for f in d['features'] if f['properties'].get('layer')=='area' and f['geometry']['type']=='Polygon'][0]
segs=[(shape(f['geometry']),f['properties']['label']) for f in d['features'] if f['properties'].get('layer')=='channel_n' and name in f['properties'].get('label','')]
gauge=[f for f in d['features'] if f['properties'].get('layer')=='gauge'][0]['geometry']['coordinates']
line=linemerge(unary_union([s for s,_ in segs]).intersection(area))
if line.geom_type!='LineString': line=max(line.geoms,key=lambda l:l.length)
L=transform(to,line)
# orient downstream: higher DEM end first
def zat(p):
    i,j=int(p[1]-y0),int(p[0]-x0); return dem[i,j] if 0<=i<ny and 0<=j<nx else np.nan
a,b=L.coords[0],L.coords[-1]
if zat(a)<zat(b): L=LineString(L.coords[::-1])
# model n along line (from the exp148 channel_n segments)
segU=[(transform(to,s),float(lab.split('n ')[-1])) for s,lab in segs]
# water at flight
bridge=ndi.binary_dilation(g['cnt_b']>0,iterations=4)
near0=(((g['cnt_near']==0)&g['gfilled'])|(g['cnt_w']>0))&inc&~bridge
yy,xx=np.mgrid[0:ny,0:nx]
lm=np.zeros((ny,nx),bool)
for s in np.arange(0,L.length,2):
    p=L.interpolate(s); i,j=int(p.y-y0),int(p.x-x0)
    if 0<=i<ny and 0<=j<nx: lm[i,j]=True
dl=ndi.distance_transform_edt(~lm)
lab,nl=ndi.label(ndi.binary_closing(near0&(dl<60),iterations=1))
keep=np.unique(lab[(dl<12)&(lab>0)]); water=np.isin(lab,keep)&(lab>0)
water=ndi.binary_fill_holes(ndi.binary_closing(water,iterations=2))
def samp(px,py):
    j=np.clip(np.round(px-x0).astype(int),0,nx-1); i=np.clip(np.round(py-y0).astype(int),0,ny-1)
    ok=(px-x0>=0)&(px-x0<nx)&(py-y0>=0)&(py-y0<ny)
    return np.where(ok&inc[i,j],dem[i,j],np.nan), np.where(ok,water[i,j],False)
rows=[]; left=[]; right=[]
st=np.arange(5,L.length-5,10.0)
for s in st:
    p=L.interpolate(s); q1=L.interpolate(max(0,s-15)); q2=L.interpolate(min(L.length,s+15))
    tx,ty=q2.x-q1.x,q2.y-q1.y; n=math.hypot(tx,ty); nxv,nyv=-ty/n,tx/n
    off=np.arange(-HALF,HALF+0.5,1.0); px=p.x+off*nxv; py=p.y+off*nyv
    z,w=samp(px,py)
    c=np.argmin(np.where(np.abs(off)<=20,np.nan_to_num(z,nan=1e9),1e9))  # thalweg near the line
    wz=z[w]; wz=wz[np.abs(off[w]-off[c])<40]
    ws=np.nanmedian(wz) if wz.size>=3 else z[c]+0.2
    wwid=0
    if w[c] or wz.size>=3:
        k=c; 
        lo=c; hi=c
        while lo>0 and w[lo-1]: lo-=1
        while hi<len(w)-1 and w[hi+1]: hi+=1
        wwid=hi-lo+1 if w[c] else 0
    best=None; curve=[]
    for h in np.arange(0.2,HMAX+1e-6,0.05):
        lev=ws+h; wet=(z<lev)
        lo=c; hi=c
        if not wet[c]: continue
        while lo>0 and wet[lo-1]: lo-=1
        while hi<len(z)-1 and wet[hi+1]: hi+=1
        W=hi-lo+1; A=np.nansum(lev-z[lo:hi+1]); D=A/W
        touch=(lo==0 or hi==len(z)-1 or np.isnan(z[max(lo-1,0)]) or np.isnan(z[min(hi+1,len(z)-1)]))
        curve.append((h,W,D,lo,hi,touch))
    if not curve: continue
    hs=np.array([r[0] for r in curve]); Ws=np.array([r[1] for r in curve]); Ds=np.array([r[2] for r in curve])
    ratio=Ws/Ds
    # bank top = last stage before the first big width jump (overbank), else min W/D
    jump=np.where(np.diff(Ws)>max(6,0.25*np.median(Ws[:5])))[0]
    k=jump[0] if jump.size else int(np.argmin(ratio))
    k=min(k,int(np.argmin(ratio[:k+1])) if k>0 else k) if False else k
    h,W,D,lo,hi,touch=curve[k]
    left.append((px[lo],py[lo])); right.append((px[hi],py[hi]))
    # model n at station: nearest channel_n segment
    nn=min(segU,key=lambda t:t[0].distance(p))[1]
    lon,lat=back(p.x,p.y)
    rows.append(dict(s_m=round(float(s),1),lon=round(lon,6),lat=round(lat,6),ws_flight_m=round(float(ws),2),
        water_width_m=int(wwid),bank_h_m=round(float(h),2),bankfull_width_m=int(W),bankfull_depth_m=round(float(D),2),
        bank_level_m=round(float(ws+h),2),edge_hit=bool(touch),model_n_on_line=nn))
# bankfull mask: smoothed bank level per station, cells below it connected to the water at flight
from scipy.spatial import cKDTree
import shapely
sxy=np.array([to(r['lon'],r['lat']) for r in rows])
for r in rows:
    x,y=to(r['lon'],r['lat']); i,j=int(y-y0),int(x-x0); r['bridge']=bool(bridge[max(i-8,0):i+8,max(j-8,0):j+8].any())
hb=np.array([r['bank_h_m'] for r in rows]); ok=np.array([not r['bridge'] and not r['edge_hit'] for r in rows])
hb_s=np.array([np.median(hb[max(0,i-5):i+6][ok[max(0,i-5):i+6]]) if ok[max(0,i-5):i+6].any() else np.nan for i in range(len(rows))])
hb_s=np.where(np.isnan(hb_s),np.nanmedian(hb_s),hb_s)
ws=np.array([r['ws_flight_m'] for r in rows]); ws_s=ndi.median_filter(ws,size=7,mode='nearest')
lvl=ws_s+hb_s
for r,a,b in zip(rows,hb_s,lvl): r['bank_h_smooth_m']=round(float(a),2); r['bank_level_smooth_m']=round(float(b),2)
# channel mask = water at flight + low bank toe (<= flight level + TOE m, within 5 m of the water),
# gaps along the line (bridges, dense cover) filled with a strip of the local median water width
TOE=0.75
cand=dl<45
ci=np.where(cand); dd,k=cKDTree(sxy).query(np.c_[ci[1]+x0+0.5,ci[0]+y0+0.5])
dw=ndi.distance_transform_edt(~water)
low=np.zeros((ny,nx),bool); low[ci]=(dem[ci]<=ws_s[k]+TOE)&(dw[ci]<=5)
lab2,_=ndi.label(low|water); mask=np.isin(lab2,np.unique(lab2[water&(lab2>0)]))&(lab2>0)
ww=np.array([r['water_width_m'] for r in rows],float); good=ww>=4
wmed=np.array([np.median(ww[max(0,i-10):i+11][good[max(0,i-10):i+11]]) if good[max(0,i-10):i+11].any() else np.nan for i in range(len(rows))])
wmed=np.where(np.isnan(wmed),np.nanmedian(wmed),wmed)
strip=np.zeros((ny,nx),bool); strip[ci]=dd<=np.maximum(wmed[k]/2,2)
covered=np.array([mask[int(y-y0),int(x-x0)] for x,y in sxy])
gapst=~covered
fill=np.zeros((ny,nx),bool); fill[ci]=strip[ci]&gapst[k]
lm2=np.zeros((ny,nx),bool)
for s_ in np.arange(0,L.length,1.0):
    p=L.interpolate(s_); i,j=int(p.y-y0),int(p.x-x0)
    if 0<=i<ny and 0<=j<nx: lm2[i,j]=True
dline=ndi.distance_transform_edt(~lm2)
fill&= dline<=np.nanmedian(wmed)/2+1
for r,f in zip(rows,gapst): r['gap_filled']=bool(f)
mask=ndi.binary_fill_holes(ndi.binary_opening(mask|fill,iterations=1))
# width of the mask across each station
for r,(x,y),i in zip(rows,sxy,range(len(rows))):
    p=Point(x,y); s=st[i]; q1=L.interpolate(max(0,s-15)); q2=L.interpolate(min(L.length,s+15))
    tx,ty=q2.x-q1.x,q2.y-q1.y; n=math.hypot(tx,ty); off=np.arange(-60,61,1.0)
    px=x-ty/n*off; py=y+tx/n*off; jj=np.clip((px-x0).astype(int),0,nx-1); ii=np.clip((py-y0).astype(int),0,ny-1)
    mm=mask[ii,jj]; c=60
    if mm[c]:
        lo=c; hi=c
        while lo>0 and mm[lo-1]: lo-=1
        while hi<len(mm)-1 and mm[hi+1]: hi+=1
        r['mask_width_m']=int(hi-lo+1)
    else: r['mask_width_m']=0
poly=shapely.union_all([shapely.box(j+x0,i+y0,j+x0+1,i+y0+1) for i,j in zip(*np.where(mask))]).simplify(1.0)
polyw=transform(back,poly)
gx,gy=to(*gauge); gi=min(range(len(rows)),key=lambda i: math.hypot(*np.subtract(to(rows[i]['lon'],rows[i]['lat']),(gx,gy))))
summ=dict(creek=name,stations=len(rows),line_m=round(L.length),gauge_station=rows[gi],
  median_bankfull_width_m=float(np.median([r['bankfull_width_m'] for r in rows])),median_mask_width_m=float(np.median([r['mask_width_m'] for r in rows if not r['bridge']])),share_gap_filled=round(float(np.mean([r['gap_filled'] for r in rows])),2),
  median_water_width_m=float(np.median([r['water_width_m'] for r in rows if r['water_width_m']>0] or [0])),
  share_line_n_ge_0_1=round(float(np.mean([r['model_n_on_line']>=0.1 for r in rows])),2),
  mask_area_m2=int(mask.sum()))
json.dump(dict(summary=summ,stations=rows),open(out+'-stations.json','w'),indent=1)
np.savez_compressed(out+'-mask.npz',mask=mask,water=water,x0=x0,y0=y0)
json.dump({"type":"FeatureCollection","features":[{"type":"Feature","geometry":mapping(polyw),"properties":{"layer":"channel","kind":"observed (3DEP lidar)"}}]},open(out+'-channel.geojson','w'))
print(json.dumps(summ,indent=1))
