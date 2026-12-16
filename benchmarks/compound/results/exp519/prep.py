# EXP-519: EXP-516 prep unchanged in method (same grid, grates, tide screen, rain, split); only the outfall classes come from build B. Never opens any flood record.
import json,heapq,re,numpy as np
from scipy import ndimage as nd
E='../exp514/';X=json.load(open(E+'net-edg-real.json',encoding='utf8'));f=X['fine'];nx,ny=f['nx'],f['ny'];t='edg-real'
rd=lambda n,d='<f4':np.fromfile(f'{E}{n}-{t}.bin',d).reshape(ny,nx)
Z=rd('z');W=rd('w','u1')>0;I=rd('infil')*3.6e6;M=np.load(E+'masks.npz');C=M['catch'];pm=M['pool'];s=tuple(M['s']);NB=((1,0),(-1,0),(0,1),(0,-1));N=X['nodes']
def comp(l):
    L,_=nd.label((Z<l)&~W);return L==L[s]
raw=json.load(open('inwood-raw.json'));v=[p[1] for p in raw];drop=[k for k in range(1,len(v)-1) if abs(v[k]-(v[k-1]+v[k+1])/2)>.3];keep=[k for k in range(len(v)) if k not in drop]
tide=[[raw[k][0],float(np.interp(k,keep,[v[q] for q in keep]))] for k in range(len(v))];dropped=[dict(time=raw[k][0],raw=v[k],filled=round(tide[k][1],4)) for k in drop]
low=comp(1.649)
# priority flood for drainage parents
done=W.copy();par=np.full(ny*nx,-1,np.int64);h=[];order=[]
for j,i in zip(*np.where(W)):h.append((float(Z[j,i]),int(j),int(i)))
for j in range(ny):
    for i in((0,nx-1) if 0<j<ny-1 else range(nx)):
        if not done[j,i]:done[j,i]=1;h.append((float(Z[j,i]),j,i))
heapq.heapify(h)
while h:
    l,j,i=heapq.heappop(h);order.append(j*nx+i)
    for dj,di in NB:
        a,b=j+dj,i+di
        if 0<=a<ny and 0<=b<nx and not done[a,b]:done[a,b]=1;par[a*nx+b]=j*nx+i;heapq.heappush(h,(max(l,float(Z[a,b])),a,b))
R=[r['mm'] for r in json.load(open('rain15.json'))];H=[r['mm'] for r in json.load(open('../exp515/rain.json'))]
Rs=[R[k]*(H[k//4]/sum(R[k//4*4:k//4*4+4]) if sum(R[k//4*4:k//4*4+4])>0 else 0) for k in range(48)]
def split(level,grmask):
    A=comp(level);lab=np.where(A,1,np.where(low&(Z<level),2,0));q=[]
    for j,i in zip(*np.where(lab>0)):q.append((float(Z[j,i]),int(j),int(i)))
    heapq.heapify(q)
    while q:
        l,j,i=heapq.heappop(q)
        for dj,di in NB:
            a,b=j+dj,i+di
            if 0<=a<ny and 0<=b<nx and low[a,b] and not lab[a,b]:lab[a,b]=lab[j,i];heapq.heappush(q,(max(l,float(Z[a,b])),a,b))
    assert (lab[low]>0).all();cr=[]
    for a,b in((lab[1:],lab[:-1]),(lab[:,1:],lab[:,:-1])):
        za,zb=(Z[1:],Z[:-1]) if a.shape[0]==ny-1 else (Z[:,1:],Z[:,:-1]);k=(a*b==2);cr+=np.maximum(za,zb)[k].tolist()
    cr=np.sort(cr);W6=[]
    lo=cr[0]
    while lo<1.649:
        k=(cr>=lo)&(cr<lo+.005);W6+=[[round(float(cr[k].mean()),4),int(k.sum())]] if k.any() else [];lo+=.005
    st={}
    for k,nm in((1,'POCKET'),(2,'REST')):
        q=lab==k;z0=float(Z[q].min());lv=[z0]+[float(x) for x in np.arange(np.ceil(z0*100+.5)/100,1.6451,.005)]+[1.651];st[nm]=dict(z0=z0,levels=lv,area=[max(1.2,float((q&(Z<l+1e-6)).sum())) for l in lv])
    zone=np.full(ny*nx,-1,np.int64);best=np.full(ny*nx,9.);gr=[]
    for g in X['inlets']:
        c=divmod(g['fineCell'],nx)
        if not g['grates']:continue
        if grmask[c]:gr.append([N[g['node']]['name'],g['grates'],round(float(Z[c]),4),'POCKET' if lab[c]==1 else 'REST']);continue
        if not C[c] or low[c]:continue
        for dj in range(-3,4):
            for di in range(-3,4):
                a,b=c[0]+dj,c[1]+di;r=(dj*dj+di*di)**.5
                if r<=3 and 0<=a<ny and 0<=b<nx and r<best[a*nx+b]:best[a*nx+b]=r;zone[a*nx+b]=g['node']
    to=np.full(ny*nx,-9,np.int64);fl=lab.ravel()
    for k in order:
        if fl[k]:to[k]=-int(fl[k])
        elif zone[k]>=0:to[k]=zone[k]
        elif par[k]>=0:to[k]=to[par[k]]
    ix=np.where(C.ravel())[0];inf=I.ravel();ro={};rs={};ar={}
    for k in np.unique(to[ix]):
        q=ix[to[ix]==k];nm={-1:'POCKET',-2:'REST',-9:'LOST'}.get(int(k)) or N[k]['name'];w=fl[q]>0;F=lambda RR:[float(np.where(w,r,np.maximum(0,r-inf[q]*.25)).sum())/1000 for r in RR];ro[nm]=F(R);rs[nm]=F(Rs);ar[nm]=len(q)
    return dict(level=level,storage=st,weirs=W6,sill=float(cr[0]),grates=gr,runoff=ro,runoff_scaled=rs,areas=ar)
EB=json.load(open('../../core/exp706a1/raw/edgemere.json'));BI=open('network-edgemere-B.inp').read().replace('\r','')
OF={l.split()[0]:l.split() for l in re.search(r'\[OUTFALLS\]\n([\s\S]*?)(?=\n\[|$)',BI).group(1).split('\n') if l.strip() and not l.startswith(';')}
BO=[n for n in EB['nodesB'] if n['outfall']];assert set(OF)=={n['name'] for n in BO}
J=dict(tide=tide,dropped=dropped,main=split(1.55,low),rain15=R,rain15_scaled=Rs,tideGate=[n['name'] for n in BO if n['offsite'] and OF[n['name']][-1]=='YES'],shore=[n['name'] for n in BO if not n['offsite']],ungated_offsite=[n['name'] for n in BO if n['offsite'] and OF[n['name']][-1]!='YES'])
json.dump(J,open('prep.json','w'));print('dropped',dropped)
print('shore',J['shore'],'gated',len(J['tideGate']),'ungated offsite',J['ungated_offsite'])
for k in('main',):
    q=J[k];print(k,{a:(round(b['z0'],3),b['area'][-1]) for a,b in q['storage'].items()},'sill',round(q['sill'],4),'weirs',q['weirs'],'grates',{a:sum(g[1] for g in q['grates'] if g[3]==a) for a in('POCKET','REST')},'areas',q['areas'],'runoff',{a:round(sum(b)) for a,b in q['runoff'].items()},'total',round(sum(map(sum,q['runoff'].values()))),'scaled',round(sum(map(sum,q['runoff_scaled'].values()))))
