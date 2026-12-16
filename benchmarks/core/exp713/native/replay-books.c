#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include "headers.h"
#include "swmm5.h"
extern double *DbgA1,*DbgA2; double *DbgDV=0; extern TRoutingTotals FlowTotals;
static double stor(void){double v=0;for(int i=0;i<Nobjects[NODE];i++)v+=Node[i].newVolume;for(int j=0;j<Nobjects[LINK];j++)v+=Link[j].newVolume;return v;}
int main(int argc,char**argv){
  FILE*f=fopen("x.txt","r"); int N,O,R; fscanf(f,"%d %d %d",&N,&O,&R);
  char (*nn)[64]=malloc(N*64),(*on)[64]=malloc(O*64); for(int i=0;i<N;i++)fscanf(f,"%s",nn[i]); for(int k=0;k<O;k++)fscanf(f,"%s",on[k]);
  double *rows=malloc(sizeof(double)*R*(1+N+O)); char tok[64];
  for(int r=0;r<R*(1+N+O);r++){fscanf(f,"%s",tok); rows[r]=strcmp(tok,"nan")?atof(tok):NAN;} fclose(f);
  const double F3=0.3048*0.3048*0.3048;
  swmm_open("network.inp","o.rpt","o.out"); int *ni=malloc(4*N),*oi=malloc(4*O);
  for(int i=0;i<N;i++)ni[i]=swmm_getIndex(swmm_NODE,nn[i]); for(int k=0;k<O;k++)oi[k]=swmm_getIndex(swmm_NODE,on[k]);
  int pr=argc>1?atoi(argv[1]):0; if(pr>=0) for(int k=0;k<O;k++){double z=rows[pr*(1+N+O)+1+N+k]; if(!isnan(z)) swmm_setValue(swmm_NODE_HEAD,oi[k],z);}
  swmm_start(0); int NN=Nobjects[NODE],NL=Nobjects[LINK];
  DbgA1=calloc(NL,8);DbgA2=calloc(NL,8);DbgDV=calloc(NN,8);
  double *pa1=calloc(NL,8),*pa2=calloc(NL,8),*pnv=calloc(NN,8),*R_=calloc(NN,8),*prev=calloc(N,8);
  for(int j=0;j<NL;j++) if(Link[j].type==CONDUIT){int k=Link[j].subIndex;double L=link_getLength(j)*Conduit[k].barrels;pa1[j]=pa2[j]=L>0?Link[j].newVolume/L:0;}
  for(int i=0;i<NN;i++)pnv[i]=Node[i].newVolume;
  double SA=stor(),BA=FlowTotals.exInflow-FlowTotals.outflow-FlowTotals.flooding,E=0,EG=0,J=0,t=0,tp=0; int first=1; double S0=0,B0=0;
  for(int r=0;r<R;r++){ double *row=rows+r*(1+N+O), tt=row[0], dt=tt-tp; if(dt<=0) continue;
    for(int i=0;i<N;i++){double v=row[1+i]-prev[i]; if(ni[i]>=0&&(v!=0||prev[i]!=0)) swmm_setValue(swmm_NODE_LATFLOW,ni[i],v/dt); prev[i]=row[1+i];}
    for(int k=0;k<O;k++){double z=(r==0&&pr==1)?rows[1*(1+N+O)+1+N+k]:row[1+N+k]; if(!isnan(z)) swmm_setValue(swmm_NODE_HEAD,oi[k],z);}
    while(t<tt-1e-6){ double el; swmm_step(&el); double now=el*86400; if(now<=t)break; t=now;
      for(int i=0;i<NN;i++) if(Node[i].type!=OUTFALL) R_[i]+=(Node[i].newVolume-pnv[i])-(first?0:DbgDV[i]);
      for(int j=0;j<NL;j++){ if(Link[j].type!=CONDUIT)continue; int k=Link[j].subIndex; double hL=0.5*link_getLength(j)*Conduit[k].barrels, d1=hL*(DbgA1[j]-pa1[j]), d2=hL*(DbgA2[j]-pa2[j]); int a=Link[j].node1,b=Link[j].node2;
        if(Node[a].type==OUTFALL){E+=d1; if(Outfall[Node[a].subIndex].hasFlapGate)EG+=d1;} else R_[a]+=d1;
        if(Node[b].type==OUTFALL){E+=d2; if(Outfall[Node[b].subIndex].hasFlapGate)EG+=d2;} else R_[b]+=d2; pa1[j]=DbgA1[j];pa2[j]=DbgA2[j]; }
      for(int i=0;i<NN;i++)pnv[i]=Node[i].newVolume;
      if(first){S0=stor();B0=FlowTotals.exInflow-FlowTotals.outflow-FlowTotals.flooding; printf("step1 jump %.1f m3 (booked %.1f)\n",(S0-SA)*F3,(B0-BA)*F3); E=EG=0; for(int i=0;i<NN;i++)R_[i]=0; first=0;}
    }
    tp=tt;
    if(r%240==239||r==R-1){double S=stor(),b=FlowTotals.exInflow-FlowTotals.outflow-FlowTotals.flooding,sr=0;for(int i=0;i<NN;i++)sr+=R_[i];
      printf("t %6.0f s  storage %+8.1f booked %+8.1f  unbooked %+8.1f | outfall ends %+8.1f (gated %+8.1f) junctions %+8.1f m3\n",t,(S-S0)*F3,(b-B0)*F3,((S-S0)-(b-B0))*F3,E*F3,EG*F3,sr*F3);}
  }
  printf("top junction residuals:\n"); char *used=calloc(NN,1);
  for(int q=0;q<10;q++){int best=-1;double bv=0;for(int i=0;i<NN;i++)if(!used[i]&&fabs(R_[i])>bv){bv=fabs(R_[i]);best=i;} if(best<0)break; used[best]=1; printf("  %-8s %+8.1f m3  deg %d\n",Node[best].ID,R_[best]*F3,Node[best].degree);}
  swmm_end(); swmm_report(); swmm_close(); return 0; }
