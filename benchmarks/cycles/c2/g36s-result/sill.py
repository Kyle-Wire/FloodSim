# model bed along the channel and the sill below the gauge, G36-K1 against G36S, from the top-step grids
# needs %TEMP%/control2.pkl from ../control/control.py.   py -3 -W ignore sill.py 05063398 MN
import sys,os,heapq,pickle,numpy as np; sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','stemsnap')); from lib_c import *
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','control','sill.py'),encoding='utf-8').read(); ns={'heapq':heapq,'np':np}; exec(src[src.index('def minimax'):src.index('fig, ax')],ns)
prof=pickle.load(open(os.path.join(os.environ['TEMP'],'control2.pkl'),'rb'))[0]; site,st=sys.argv[1:3]; p=prof[st+' G36-K1']; ig=p['ig']; X,Y=p['X'],p['Y']
for v in ('G3','G36-K1','G36S'):
    d,r=run(site,v); w,x0,y1,dx=grid(r,'max_wse'); dp=grid(r,'max_depth')[0]; z=np.where(dp>.02,w-dp,np.nan).astype('f4')
    def low(s):
        k=ig+s//10; j,i=int(y1-Y[k]),int(X[k]-x0); t=z[j-12:j+13,i-12:i+13]; q=np.unravel_index(np.nanargmin(t),t.shape); return (j-12+q[0],i-12+q[1])
    print(st,v,os.path.basename(r),'low bed every 20 m',[(s,round(float(z[low(s)]),2)) for s in range(-40,221,20)]); 
    for a,b in ((0,100),(100,400),(400,700)):
        try: m=ns['minimax'](np.where(np.isfinite(z),z,9999),low(a),low(b)); print('   sill',a,b,round(float(m[0]),2))
        except Exception as e: print('   sill',a,b,'failed',repr(e))
    wl=[round(float(np.nanmedian(w[int(y1-Y[ig+s//10])-4:int(y1-Y[ig+s//10])+5,int(X[ig+s//10]-x0)-4:int(X[ig+s//10]-x0)+5])),2) for s in (0,100,200,400,700)]; print('   water at 0/100/200/400/700 m',wl)
