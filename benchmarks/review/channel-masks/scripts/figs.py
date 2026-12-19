"""Figures: USGS aerial + lidar channel (observed) vs the model's land cover (NLCD 2021 as FloodSim reads it)."""
import json, numpy as np, rasterio, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from matplotlib.patches import Patch
from PIL import Image
from pyproj import Transformer
import os; WORK=os.environ.get('VR_WORK','/tmp/vr')  # working folder with the lidar grids and outputs
COL={11:(70,107,159),21:(222,197,197),22:(217,146,130),23:(235,0,0),24:(171,0,0),31:(179,172,159),41:(104,171,95),42:(28,95,44),43:(181,197,143),52:(204,184,121),71:(223,223,194),81:(220,217,57),82:(171,108,40),90:(184,217,235),95:(108,159,184)}
NAME={11:'Open water',21:'Dev. open',22:'Dev. low',23:'Dev. medium',24:'Dev. high',31:'Barren',41:'Deciduous forest',42:'Evergreen forest',43:'Mixed forest',52:'Shrub',71:'Grassland',81:'Pasture',82:'Crops',90:'Woody wetland',95:'Herb. wetland'}
MAN={11:0.035,21:0.040,22:0.045,23:0.050,24:0.050,31:0.030,41:0.12,42:0.12,43:0.12,52:0.07,71:0.045,81:0.04,82:0.04,90:0.10,95:0.07}
SITES=[('01467048','Pennypack Creek, Philadelphia PA',(-75.0327,40.0500)),('01480015','Red Clay Creek near Stanton DE',(-75.6399,39.7158)),
       ('01408029','Manasquan River near Allenwood NJ',(-74.1222,40.1467)),('01410784','Great Egg Harbor R. near Sicklerville NJ',(-74.9511,39.7336))]
USGSW={'01467048':(25.2,'25.7 / 24.7 m at 63-65 m3/s'),'01480015':(23.2,'median 23.2 m (10 visits)'),'01408029':(27.5,'median 27.5 m (9 visits)'),'01410784':(5.5,'4.8-9.8 m (9 visits)')}
MODELW={'01467048':151,'01480015':29,'01408029':87,'01410784':31}
to=Transformer.from_crs(4326,32618,always_xy=True).transform
rows=[]
for site,title,(lon,lat) in SITES:
    p=f'{WORK}/out/{site}'
    with rasterio.open(p+'-channel-mask.tif') as d: mask=d.read(1)[::-1].astype(bool); x0,y0=d.transform.c,d.transform.f-d.height
    ny,nx=mask.shape
    nl=np.asarray(Image.open(p+'-nlcd2021.png').convert('RGB'))[::-1]  # 2 m px, north-up -> flip to south-up
    cls=np.zeros(nl.shape[:2],np.uint8); best=np.full(nl.shape[:2],1e9)
    for c,rgb in COL.items():
        dd=((nl.astype(int)-rgb)**2).sum(-1); s=dd<best; cls[s]=c; best[s]=dd[s]
    cls[best>300]=0
    m2=mask[:cls.shape[0]*2:2,:cls.shape[1]*2:2]
    cc=cls[:m2.shape[0],:m2.shape[1]][m2]
    u,n=np.unique(cc[cc>0],return_counts=True); share={int(a):round(float(b)/n.sum(),3) for a,b in zip(u,n)}
    nvals=np.array([MAN.get(int(c),0.045) for c in cc[cc>0]])
    st=json.load(open(p+'-summary.json'))
    rows.append(dict(site=site,title=title,share=share,forest_wet=round(float(np.mean(nvals>=0.1)),3),median_n=float(np.median(nvals)),mean_n=round(float(nvals.mean()),3),
       lidar_w=st['median_channel_width_m'],p1090=st['p10_p90_channel_width_m'],usgs_w=USGSW[site][0],model_w=MODELW[site],method=st['method']))
    # figure: crop to 1.2 km window around gauge
    X,Y=to(lon,lat); cx,cy=int(X-x0),int(Y-y0); h=550
    j0,j1=max(cx-h,0),min(cx+h,nx); i0,i1=max(cy-h,0),min(cy+h,ny)
    aer=np.asarray(Image.open(p+'-aerial.jpg').convert('RGB').resize((nx,ny)))[::-1]
    rgb=np.zeros((cls.shape[0],cls.shape[1],3),np.uint8)
    for c,v in COL.items(): rgb[cls==c]=v
    rgb=np.asarray(Image.fromarray(rgb).resize((nx,ny),Image.NEAREST))
    fig,ax=plt.subplots(1,2,figsize=(16,8.6))
    ext=[j0-cx,j1-cx,i0-cy,i1-cy]
    for a,img,t in [(ax[0],aer,'USGS orthoimagery (observed) + channel from 3DEP lidar (observed)'),(ax[1],rgb,'Model land cover: NLCD 2021, as FloodSim reads it (modelled input)')]:
        a.imshow(img[i0:i1,j0:j1],origin='lower',extent=ext)
        a.contour(np.arange(j0,j1)-cx,np.arange(i0,i1)-cy,mask[i0:i1,j0:j1].astype(float),levels=[0.5],colors='cyan' if a is ax[0] else 'black',linewidths=1.6)
        a.plot(0,0,marker='*',color='magenta',ms=16,mec='k'); a.set_title(t,fontsize=11); a.set_xlabel('metres east of the gauge'); a.set_ylabel('metres north of the gauge')
    pres=[c for c in COL if (cls[(i0)//2:i1//2,j0//2:j1//2]==c).any()]
    ax[1].legend(handles=[Patch(color=np.array(COL[c])/255,label=f'{NAME[c]} (n {MAN[c]})') for c in pres]+[Patch(fc='none',ec='black',label='real channel (lidar)')],loc='lower left',fontsize=8,framealpha=0.9)
    r=rows[-1]
    fig.suptitle(f"{title} (USGS {site}, DEV)\nReal channel {r['lidar_w']:.0f} m wide (lidar), USGS hand-measured {USGSW[site][1]}; "
                 f"{r['forest_wet']*100:.0f}% of real-channel cells read as forest/wetland in the model (n >= 0.10)",fontsize=11)
    fig.text(0.01,0.01,f"Sources: USGS 3DEP lidar point cloud (public domain); USGS The National Map orthoimagery (public domain); NLCD 2021 (MRLC, public domain); USGS field measurements (exp150). Star = gauge.\nMethod: {r['method']}. Made 19 Dec 2026, FloodSim branch mls5pz.",fontsize=7.5,wrap=True)
    plt.tight_layout(rect=[0,0.08,1,0.94]); plt.savefig(f'{WORK}/out/{site}-channel-vs-landcover.png',dpi=100); plt.close()
json.dump(rows,open(WORK+'/out/summary.json','w'),indent=1)
# summary chart
fig,ax=plt.subplots(1,2,figsize=(14,5))
lab=[r['title'].split(',')[0].split(' near')[0] for r in rows]; x=np.arange(4)
ax[0].bar(x-0.27,[r['lidar_w'] for r in rows],0.27,label='real channel, 3DEP lidar (observed)',color='#1f77b4')
ax[0].errorbar(x-0.27,[r['lidar_w'] for r in rows],yerr=np.array([[r['lidar_w']-r['p1090'][0],r['p1090'][1]-r['lidar_w']] for r in rows]).T,fmt='none',ecolor='k',capsize=3)
ax[0].bar(x,[r['usgs_w'] for r in rows],0.27,label='USGS hand measurements at the gauge (observed)',color='#2ca02c')
ax[0].bar(x+0.27,[r['model_w'] for r in rows],0.27,label='model water width at the same flow (modelled)',color='#d62728')
for i,r in enumerate(rows): ax[0].text(i+0.27,r['model_w']+2,f"{r['model_w']}",ha='center',fontsize=9)
ax[0].set_xticks(x,lab); ax[0].set_ylabel('width (m)'); ax[0].set_title('Channel width: real vs model'); ax[0].legend(fontsize=8)
ax[1].bar(x,[r['forest_wet']*100 for r in rows],color='#2e7d32'); ax[1].set_xticks(x,lab); ax[1].set_ylim(0,100)
for i,r in enumerate(rows): ax[1].text(i,r['forest_wet']*100+2,f"{r['forest_wet']*100:.0f}%\nmean n {r['mean_n']}",ha='center',fontsize=9)
ax[1].set_ylabel('% of real-channel cells'); ax[1].set_title('Real channel cells the model treats as forest or wetland (n >= 0.10)')
fig.text(0.01,0.01,'Lidar width = median over stations every 10 m along the OSM creek line inside the model area (whiskers 10th-90th pct).\nSicklerville lidar sees swamp water 50-100 m wide, so its mask is a 7 m strip from the USGS widths (not resolved). Model widths from exp150. DEV gauges. 19 Dec 2026.',fontsize=7.5)
ax[1].set_ylim(0,112); plt.tight_layout(rect=[0,0.07,1,1]); plt.savefig(WORK+'/out/channel-summary.png',dpi=100)
for r in rows: print(r['site'],r['lidar_w'],r['usgs_w'],r['model_w'],r['forest_wet'],r['mean_n'],r['share'])
