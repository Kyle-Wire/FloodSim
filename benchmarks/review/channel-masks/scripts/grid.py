"""Grid a corridor's lidar to 1 m in UTM 18N: ground DEM (class 2 min, filled), counts, near-ground returns, canopy height.
usage: grid.py <in.npz> <out.npz>"""
import sys, numpy as np
from pyproj import Transformer
from scipy import ndimage as ndi
d=np.load(sys.argv[1]); t=Transformer.from_crs(3857,32618,always_xy=True)
x,y=t.transform(d['x'],d['y']); z=d['z']; c=d['cls']
x0,y0=np.floor(x.min()),np.floor(y.min()); nx=int(x.max()-x0)+1; ny=int(y.max()-y0)+1
ix=(x-x0).astype(int); iy=(y-y0).astype(int); idx=iy*nx+ix
N=nx*ny
def agg(m, f, val, init):
    a=np.full(N,init,float); f.at(a, idx[m], val[m]); return a.reshape(ny,nx)
g=(c==2)
gmin=agg(g,np.minimum,z,np.inf); gmin[np.isinf(gmin)]=np.nan
cnt_all=np.bincount(idx,minlength=N).reshape(ny,nx)
cnt_g=np.bincount(idx[g],minlength=N).reshape(ny,nx)
import os
cnt_b=np.bincount(idx[(c==17)&(os.environ.get('NOBRIDGE')!='1')],minlength=N).reshape(ny,nx)
cnt_w=np.bincount(idx[c==9],minlength=N).reshape(ny,nx)
zmax=agg(np.ones_like(g),np.maximum,z,-np.inf); zmax[np.isinf(zmax)]=np.nan
# fill DEM gaps by nearest (for display / near-ground test)
mask=np.isnan(gmin); ii=ndi.distance_transform_edt(mask,return_distances=False,return_indices=True)
dem=gmin[tuple(ii)]
dem_s=ndi.uniform_filter(dem,3)
near=np.abs(z-dem_s[iy,ix])<0.5
cnt_near=np.bincount(idx[near],minlength=N).reshape(ny,nx)
inside=(cnt_all>0)|ndi.binary_closing(cnt_all>0,iterations=3)
np.savez_compressed(sys.argv[2],x0=x0,y0=y0,dem=dem.astype(np.float32),gfilled=mask,cnt_all=cnt_all.astype(np.uint16),
  cnt_g=cnt_g.astype(np.uint16),cnt_b=cnt_b.astype(np.uint16),cnt_w=cnt_w.astype(np.uint16),cnt_near=cnt_near.astype(np.uint16),chm=(zmax-dem).astype(np.float32))
print(nx,ny,'ground cover %.2f'%(1-mask.mean()))
