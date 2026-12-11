src=open('s.py').read(); exec(src[:src.index('fig,ax')])
fig,ax=plt.subplots(2,3,figsize=(20,12))
for c,st in enumerate(('MN','NH','PA')):
    m=json.load(open(st+'.json')); rd=lambda f:np.fromfile(f,'<f4').reshape(m['ny'],m['nx']); p=prof[st+' G36-K1']; ig=p['ig']; X,Y=p['X'],p['Y']; L=rd(st+'-lid.f32'); wet=np.fromfile(st+'.f32','<f4').reshape(m['ny'],m['nx'])
    def low(b,s): k=ig+s//10; j,i=int(m['y1']-Y[k]),int(X[k]-m['x0']); t=b[j-12:j+13,i-12:i+13]; q=np.unravel_index(np.nanargmin(t),t.shape); return (j-12+q[0],i-12+q[1])
    for v in ('lid.f32','nhd200.out','nhd600.out','snap200.out','snap600.out'):
        b=rd(f'{st}-{v}'); print(st,v[:-4],[(f'{a}..{e}',round(float(ns['minimax'](b,low(b,a),low(b,e))[0]),2)) for a,e in ((-100,0),(0,100),(100,200),(200,400),(400,600))])
    j,i=int(m['y1']-Y[ig]),int(X[ig]-m['x0']); R=150
    for r,(v,t) in enumerate((('nhd600.out','carve along the mapped (NHD) stem'),('snap600.out','carve along the stem snapped to the lidar channel'))):
        a=ax[r,c]; b=rd(f'{st}-{v}'); w=b[j-R:j+R,i-R:i+R]; a.imshow(b,vmin=w.min(),vmax=w.min()+4,cmap='viridis'); q=np.array(m['pts'] if r==0 else json.load(open(f'snap-{st}.json'))); a.plot(q[:,0],q[:,1],'r--' if r==0 else 'w-',lw=1.3); a.plot(i,j,'*',color='cyan',ms=14); a.set_xlim(i-R,i+R); a.set_ylim(j+R,j-R); a.set_title(f'{st}: {t}',loc='left',fontsize=11)
fig.tight_layout(); fig.savefig('snap.png',dpi=65)
