import sys,os,json,heapq,numpy as np; import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt, pickle
prof,rows,info=pickle.load(open(os.path.join(os.environ['TEMP'],'control2.pkl'),'rb'))
src=open(r'C:\Users\kylew\FloodSim-c2\benchmarks\cycles\c2\control\sill.py',encoding='utf-8').read(); ns={'heapq':heapq,'np':np}; exec(src[src.index('def minimax'):src.index('fig, ax')],ns)
fig,ax=plt.subplots(1,3,figsize=(20,6.5))
for a,st in zip(ax,('MN','NH','PA')):
    m=json.load(open(st+'.json')); rd=lambda f:np.fromfile(f,'<f4').reshape(m['ny'],m['nx']); z0=rd(st+'.f32'); z=rd(st+'-600.out'); p=prof[st+' G36-K1']; ig=p['ig']; X,Y=p['X'],p['Y']
    def low(b,s): k=ig+s//10; j,i=int(m['y1']-Y[k]),int(X[k]-m['x0']); t=b[j-12:j+13,i-12:i+13]; q=np.unravel_index(np.nanargmin(t),t.shape); return (j-12+q[0],i-12+q[1])
    for s0,s1 in ((0,100),(100,400)):
        print(st,s0,s1,'sill before',round(ns['minimax'](z0,low(z0,s0),low(z0,s1))[0],2),'after monoStem',round(ns['minimax'](z,low(z0,s0),low(z0,s1))[0],2))
    j,i=int(m['y1']-Y[ig]),int(X[ig]-m['x0']); R=130; v=np.nanmin(z0[j-R:j+R,i-R:i+R]); a.imshow(z0,vmin=v,vmax=v+5,cmap='viridis'); c=np.where(z0-z>.02,z0-z,np.nan); im=a.imshow(c,cmap='Reds',vmin=0,vmax=3); q=np.array(m['pts']); a.plot(q[:,0],q[:,1],'m--',lw=1,label='mapped (NHD) stem'); a.plot(X-m['x0'],m['y1']-Y,'w-',lw=1.2,label='real channel'); a.plot(i,j,'*',color='cyan',ms=14); a.set_xlim(i-R,i+R); a.set_ylim(j+R,j-R); a.set_title(f'{st}: what monoStem cuts (red, m) on the G36 K 1 bed',fontsize=11,loc='left'); a.legend(fontsize=8); plt.colorbar(im,ax=a,shrink=.8)
fig.tight_layout(); fig.savefig('mono.png',dpi=75)
