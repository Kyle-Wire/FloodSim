"""Clip the channel mask to the creek corridor, write GeoTIFF (UTM 18N, 1 m) + GeoJSON (WGS84) + stations CSV,
and fetch NLCD 2021 (MRLC WMS, the model's own land-cover source) and USGS orthoimagery on the same grid.
usage: finalize.py <key> <site> [fallback_width_m]"""
import sys, json, math, csv, io, urllib.request, numpy as np, rasterio, shapely
from rasterio.transform import from_origin
from rasterio import features
from shapely.geometry import shape, mapping, LineString
from shapely.ops import transform as stx
from pyproj import Transformer
from scipy import ndimage as ndi
from PIL import Image
import os; WORK=os.environ.get('VR_WORK','/tmp/vr')  # working folder with the lidar grids and outputs
k,site=sys.argv[1],sys.argv[2]; FB=float(sys.argv[3]) if len(sys.argv)>3 else None
g=np.load(f'{WORK}/{k}_g.npz'); m=np.load(f'{WORK}/{k}-mask.npz'); S=json.load(open(f'{WORK}/{k}-stations.json'))
st=S['stations']; x0,y0=float(g['x0']),float(g['y0']); ny,nx=g['dem'].shape
to=Transformer.from_crs(4326,32618,always_xy=True).transform
L=LineString([to(r['lon'],r['lat']) for r in st])
lm=np.zeros((ny,nx),bool)
for s in np.arange(0,L.length,1.0):
    p=L.interpolate(s); i,j=int(p.y-y0),int(p.x-x0)
    if 0<=i<ny and 0<=j<nx: lm[i,j]=True
dline=ndi.distance_transform_edt(~lm)
inc=ndi.binary_closing(g['cnt_all']>0,iterations=3)|(g['cnt_all']>0)
if FB:   # channel not resolvable from lidar: strip of the USGS-measured width on the creek line
    mask=(dline<=FB/2)&inc; method=f'fallback strip {FB} m (USGS measured width) on the OSM line'
else:
    Wm=S['summary']['median_mask_width_m']; cap=0.75*Wm+5
    mask=m['mask']&(dline<=cap); mask=ndi.binary_opening(mask,iterations=1)
    method=f'lidar water at flight + bank toe (<= flight level + 0.75 m), gaps filled, clipped to {cap:.1f} m from the line'
# widths across stations
for i,r in enumerate(st):
    x,y=to(r['lon'],r['lat']); a=L.interpolate(max(0,L.project(shapely.Point(x,y))-15)); b=L.interpolate(min(L.length,L.project(shapely.Point(x,y))+15))
    tx,ty=b.x-a.x,b.y-a.y; n=math.hypot(tx,ty) or 1; off=np.arange(-80,81,1.0)
    jj=np.clip((x-ty/n*off-x0).astype(int),0,nx-1); ii=np.clip((y+tx/n*off-y0).astype(int),0,ny-1); mm=mask[ii,jj]; c=80
    if mm[c]:
        lo=c; hi=c
        while lo>0 and mm[lo-1]: lo-=1
        while hi<len(mm)-1 and mm[hi+1]: hi+=1
        r['channel_width_m']=int(hi-lo+1)
    else: r['channel_width_m']=0
tr=from_origin(x0,y0+ny,1,1)
out=f'{WORK}/out/{site}'; import os; os.makedirs(WORK+'/out',exist_ok=True)
with rasterio.open(out+'-channel-mask.tif','w',driver='GTiff',height=ny,width=nx,count=1,dtype='uint8',crs='EPSG:32618',transform=tr,compress='deflate') as d:
    d.write(mask[::-1].astype(np.uint8),1); d.update_tags(meaning='1 = channel (observed from USGS 3DEP lidar)',method=method)
back=Transformer.from_crs(32618,4326,always_xy=True).transform
polys=[shapely.geometry.shape(gm) for gm,v in features.shapes(mask[::-1].astype(np.uint8),transform=tr) if v==1]
P=shapely.union_all(polys).simplify(0.7)
json.dump({"type":"FeatureCollection","properties":{"site":site,"crs":"WGS84","method":method,
  "source":"USGS 3DEP lidar point cloud (usgs-lidar-public on AWS, public domain); creek line OSM (ODbL) via the exp148 map","kind":"observed","bucket":"DEV"},
  "features":[{"type":"Feature","geometry":mapping(stx(back,P)),"properties":{"layer":"channel_mask","area_m2":int(mask.sum())}}]},open(out+'-channel.geojson','w'))
with open(out+'-stations.csv','w',newline='') as f:
    w=csv.DictWriter(f,fieldnames=['s_m','lon','lat','ws_flight_m','water_width_m','channel_width_m','bridge','gap_filled','model_n_on_line']); w.writeheader()
    for r in st: w.writerow({kk:r.get(kk) for kk in w.fieldnames})
ch=[r['channel_width_m'] for r in st if not r['bridge'] and r['channel_width_m']>0]
# NLCD 2021 (MRLC WMS, nearest) and USGS imagery on the same grid (2 m pixels)
W,H=nx//2,ny//2; bb=f'{x0},{y0},{x0+nx},{y0+ny}'
def get(u):
    for _ in range(3):
        try: return urllib.request.urlopen(u,timeout=120).read()
        except Exception as e: err=e
    raise err
nl=get(f'https://www.mrlc.gov/geoserver/mrlc_display/wms?service=WMS&version=1.1.1&request=GetMap&layers=NLCD_2021_Land_Cover_L48&styles=&srs=EPSG:32618&bbox={bb}&width={W}&height={H}&format=image/png')
open(out+'-nlcd2021.png','wb').write(nl)
im=get(f'https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/export?bbox={bb}&bboxSR=32618&imageSR=32618&size={W},{H}&format=jpg&f=image')
open(out+'-aerial.jpg','wb').write(im)
summ=dict(site=site,method=method,stations=len(st),median_channel_width_m=float(np.median(ch)) if ch else None,
  p10_p90_channel_width_m=[float(np.percentile(ch,10)),float(np.percentile(ch,90))] if ch else None,
  share_gap_filled=S['summary']['share_gap_filled'],mask_area_m2=int(mask.sum()),gauge_station=S['summary']['gauge_station'],
  grid=dict(crs='EPSG:32618',x0=x0,y0=y0,nx=nx,ny=ny,res_m=1))
json.dump(summ,open(out+'-summary.json','w'),indent=1); print(json.dumps({kk:summ[kk] for kk in ['median_channel_width_m','p10_p90_channel_width_m','mask_area_m2']}))
