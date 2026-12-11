import sys,os,json,numpy as np; from lib_c import *
for site,st in [('05063398','MN'),('010965852','NH'),('01452000','PA')]:
    d,r=run(site,'G36-K1'); rt=json.load(open(d+'/rt1.json',encoding='utf-8')); w,x0,y1,dx=grid(r,'max_wse'); dp=grid(r,'max_depth')[0]; ny,nx=w.shape; L,_=lidar_window(rt['zone'],x0,y1-ny,x0+nx,y1); z=np.where(dp>.02,w-dp,L); z=np.where(np.isfinite(z),z,999).astype('<f4'); z.tofile(f'{st}.f32'); U=utm(rt['zone']); s=U(rt['stemLL'])
    json.dump(dict(nx=nx,ny=ny,x0=x0,y1=y1,W=rt['bankfull']['W'],g=rt['gaugeXY'],pts=[[(a-x0),(y1-b)] for a,b in s]),open(st+'.json','w'))
