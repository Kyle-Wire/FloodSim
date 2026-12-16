#!/usr/bin/env python3
"""EXP-2026-619 readout: reached land at 2100 Int in the cells the water-path map gives North Channel, straight vs water
(cls.bin from the two reach1m.py runs; paths are the cloud run's scratch folders). Written fresh 16 Dec 2026."""
import numpy as np, json
from pyproj import Transformer
m=json.load(open('/tmp/slr/out/exp613-nyc-1m.json')); NY,NX=m['mosaic']; e_min,n_min,e_max,n_max=m['utm_box']
A=np.memmap('/tmp/slr/wnyc/cls.bin',np.uint8,'r',shape=(NY,NX)); Bm=np.memmap('/tmp/slr619/w/cls.bin',np.uint8,'r',shape=(NY,NX))
d1=np.load('/tmp/slr619/exp610-nyc-full.npz'); c,a_,f0,e=d1['transform']; n1=d1['near']; nc=list(d1['gauges']).index('8517201')
to_ll=Transformer.from_crs('EPSG:26918','EPSG:4326',always_xy=True)
K=100; ra=rb=0
for bi in range(NY//K):
    a=np.isin(A[bi*K:(bi+1)*K],[2,3]).reshape(K,NX//K,K).sum(axis=(0,2)); b=np.isin(Bm[bi*K:(bi+1)*K],[2,3]).reshape(K,NX//K,K).sum(axis=(0,2))
    js=np.nonzero(a+b)[0]
    if not len(js): continue
    lo,la=to_ll.transform(e_min+js*K+K/2, np.full(len(js), n_max-bi*K-K/2))
    ii=((np.array(la)-f0)/e).astype(int); jj=((np.array(lo)-c)/a_).astype(int)
    ok=(ii>=0)&(ii<n1.shape[0])&(jj>=0)&(jj<n1.shape[1]); sel=np.zeros(len(js),bool); sel[ok]=n1[ii[ok],jj[ok]]==nc
    ra+=a[js][sel].sum(); rb+=b[js][sel].sum()
print('Jamaica Bay (North Channel cells) reached 2100 Int: straight %.2f km2, water %.2f km2, change %+.1f %%'%(ra/1e6,rb/1e6,100*(rb-ra)/ra))
