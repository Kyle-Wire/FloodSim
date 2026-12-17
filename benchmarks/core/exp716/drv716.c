/* EXP-2026-716 per-node storage books on the instrumented SWMM 5.2.4 (benchmarks/core/exp713/native/instrument.patch).
   Re-written from drv.c for this experiment. Usage: drv716 <inp> <R|S|H> <out.csv>
   R = stages set after swmm_start (as A3), S = set before swmm_start (startStage), H = S + coupler held rule on gated
   outfalls (invert while the node upstream holds < 0.01 m). Per non-outfall node it accumulates, after the first step,
   R = (node volume change) - (booked dV of the step) + (half-length x end-area change of every conduit end at that
   node): + = water appears. Split by hour and by whether the node head stood above its crown at the step end. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include "headers.h"
#include "swmm5.h"
extern double *DbgA1,*DbgA2; double *DbgDV=0; extern TRoutingTotals FlowTotals;
static double stor(void){double v=0;for(int i=0;i<Nobjects[NODE];i++)v+=Node[i].newVolume;for(int j=0;j<Nobjects[LINK];j++)v+=Link[j].newVolume;return v;}
#define NH 12
int main(int argc,char**argv){
  const char*inp=argv[1]; char mode=argv[2][0]; const double F3=0.3048*0.3048*0.3048, FT=0.3048;
  FILE*f=fopen("stages.txt","r"); int n; if(fscanf(f,"%d",&n)!=1) return 1;
  char nm[64][64], up[64][64]; double inv[64], upInv[64]; int gated[64], idx[64], ui[64];
  for(int k=0;k<n;k++) if(fscanf(f,"%s %lf %d %s %lf",nm[k],&inv[k],&gated[k],up[k],&upInv[k])!=5) return 1;
  double z[800]; int nz=0; while(nz<800&&fscanf(f,"%lf",&z[nz])==1) nz++; fclose(f);
  if(swmm_open(inp,"o.rpt","o.out")){printf("open err\n");return 1;}
  for(int k=0;k<n;k++){idx[k]=swmm_getIndex(swmm_NODE,nm[k]); ui[k]=strcmp(up[k],"-")?swmm_getIndex(swmm_NODE,up[k]):-1;}
  if(mode!='R') for(int k=0;k<n;k++) swmm_setValue(swmm_NODE_HEAD,idx[k],fmax(z[0],inv[k]));
  if(swmm_start(0)){printf("start err\n");return 1;}
  int NN=Nobjects[NODE],NL=Nobjects[LINK];
  DbgA1=calloc(NL,8);DbgA2=calloc(NL,8);DbgDV=calloc(NN,8);
  double *pa1=calloc(NL,8),*pa2=calloc(NL,8),*pnv=calloc(NN,8),*Rh=calloc((size_t)NN*NH,8),*Rs=calloc(NN,8),*Rf=calloc(NN,8),*maxSur=malloc(NN*8),*Eh=calloc(NH,8),*EGh=calloc(NH,8),*Dh=calloc(NH,8),*Bh=calloc(NH,8);
  for(int i=0;i<NN;i++) maxSur[i]=-1e9;
  for(int j=0;j<NL;j++) if(Link[j].type==CONDUIT){int k=Link[j].subIndex;double L=link_getLength(j)*Conduit[k].barrels;pa1[j]=pa2[j]=L>0?Link[j].newVolume/L:0;}
  for(int i=0;i<NN;i++) pnv[i]=Node[i].newVolume;
  double *v0=calloc(NL,8),*nv0=calloc(NN,8); for(int j=0;j<NL;j++) v0[j]=Link[j].newVolume; for(int i=0;i<NN;i++) nv0[i]=Node[i].newVolume;
  double S0=stor(),b0=FlowTotals.exInflow-FlowTotals.outflow-FlowTotals.flooding,t=0; int first=1; long held=0,gsteps=0;
  double Sp=0,bp=0;
  for(int m=0;m<nz&&t<12*3600-1;m++){
    for(int k=0;k<n;k++){ double L=z[m];
      if(mode=='H'&&gated[k]&&ui[k]>=0){gsteps++; if(t>0&&Node[ui[k]].newDepth*FT<0.01){L=inv[k];held++;}}
      swmm_setValue(swmm_NODE_HEAD,idx[k],fmax(L,inv[k])); }
    double t2=(m+1)*60.0;
    while(t<t2-1e-6){ double el; swmm_step(&el); double now=el*86400; if(now<=t) break; t=now; int h=(int)(t/3600); if(h>=NH)h=NH-1;
      double *r=calloc(NN,8);
      for(int i=0;i<NN;i++) if(Node[i].type!=OUTFALL) r[i]=(Node[i].newVolume-pnv[i])-(first?0:DbgDV[i]);
      double e=0,eg=0;
      for(int j=0;j<NL;j++){ if(Link[j].type!=CONDUIT) continue; int k=Link[j].subIndex; double hL=0.5*link_getLength(j)*Conduit[k].barrels,d1=hL*(DbgA1[j]-pa1[j]),d2=hL*(DbgA2[j]-pa2[j]); int a=Link[j].node1,b=Link[j].node2;
        if(Node[a].type==OUTFALL){e+=d1; if(Outfall[Node[a].subIndex].hasFlapGate) eg+=d1;} else r[a]+=d1;
        if(Node[b].type==OUTFALL){e+=d2; if(Outfall[Node[b].subIndex].hasFlapGate) eg+=d2;} else r[b]+=d2;
        pa1[j]=DbgA1[j]; pa2[j]=DbgA2[j]; }
      for(int i=0;i<NN;i++) pnv[i]=Node[i].newVolume;
      if(first){ double S1=stor(),b1=FlowTotals.exInflow-FlowTotals.outflow-FlowTotals.flooding; printf("step1 storage jump %.1f m3, booked %.1f m3\n",(S1-S0)*F3,(b1-b0)*F3);
        { double lo=0,lg=0,li=0,nd=0,ndt=0; int top[10]={-1,-1,-1,-1,-1,-1,-1,-1,-1,-1};
          for(int j=0;j<NL;j++){ double d=(Link[j].newVolume-v0[j])*F3; int a=Link[j].node1,b=Link[j].node2, o=Node[a].type==OUTFALL||Node[b].type==OUTFALL;
            if(o){lo+=d; int q=Node[a].type==OUTFALL?a:b; if(Outfall[Node[q].subIndex].hasFlapGate) lg+=d;} else li+=d;
            for(int q=0;q<10;q++){ if(top[q]<0||fabs(d)>fabs((Link[top[q]].newVolume-v0[top[q]])*F3)){ for(int r2=9;r2>q;r2--) top[r2]=top[r2-1]; top[q]=j; break; } } }
          for(int i=0;i<NN;i++){ double d=(Node[i].newVolume-nv0[i])*F3; if(Node[i].type==OUTFALL) ndt+=d; else nd+=d; }
          printf("step1 split: outfall links %+.1f (gated %+.1f), interior links %+.1f, junctions %+.1f, outfall nodes %+.1f m3\n",lo,lg,li,nd,ndt);
          printf("step1 top links:"); for(int q=0;q<10&&top[q]>=0;q++){int j=top[q]; printf(" %s %s->%s %+.1f;",Link[j].ID,Node[Link[j].node1].ID,Node[Link[j].node2].ID,(Link[j].newVolume-v0[j])*F3);} printf("\n"); } S0=S1;b0=b1; Sp=S1;bp=b1; first=0; free(r); continue; }
      for(int i=0;i<NN;i++){ if(Node[i].type==OUTFALL) continue; double yc=Node[i].crownElev-Node[i].invertElev, s=(Node[i].newDepth-yc)*FT; if(s>maxSur[i])maxSur[i]=s;
        Rh[(size_t)i*NH+h]+=r[i]; if(Node[i].newDepth>yc&&yc>0) Rs[i]+=r[i]; else Rf[i]+=r[i]; }
      Eh[h]+=e; EGh[h]+=eg; free(r);
      double S=stor(),b=FlowTotals.exInflow-FlowTotals.outflow-FlowTotals.flooding; Dh[h]+=S-Sp; Bh[h]+=b-bp; Sp=S; bp=b;
    }
  }
  FILE*o=fopen(argv[3],"w"); fprintf(o,"node,total_m3,sur_m3,free_m3,max_sur_m,degree,invert_m,full_m,crown_m"); for(int h=0;h<NH;h++) fprintf(o,",h%d",h); fprintf(o,"\n");
  double tot=0,ts=0,tf=0; for(int i=0;i<NN;i++){ if(Node[i].type==OUTFALL) continue; double T=0; for(int h=0;h<NH;h++) T+=Rh[(size_t)i*NH+h]; tot+=T; ts+=Rs[i]; tf+=Rf[i];
    fprintf(o,"%s,%.3f,%.3f,%.3f,%.3f,%d,%.3f,%.3f,%.3f",Node[i].ID,T*F3,Rs[i]*F3,Rf[i]*F3,maxSur[i],Node[i].degree,Node[i].invertElev*FT,Node[i].fullDepth*FT,(Node[i].crownElev-Node[i].invertElev)*FT);
    for(int h=0;h<NH;h++) fprintf(o,",%.3f",Rh[(size_t)i*NH+h]*F3); fprintf(o,"\n"); }
  fclose(o);
  double E=0,EG=0,D=0,B=0; printf("hour  dStorage  booked  unbooked | junctions  outfall-ends (gated)   m3\n");
  for(int h=0;h<NH;h++){ double J=0; for(int i=0;i<NN;i++) if(Node[i].type!=OUTFALL) J+=Rh[(size_t)i*NH+h]; E+=Eh[h];EG+=EGh[h];D+=Dh[h];B+=Bh[h];
    printf("%2d  %+9.1f %+9.1f %+8.1f | %+8.1f  %+8.1f (%+8.1f)\n",h,Dh[h]*F3,Bh[h]*F3,(Dh[h]-Bh[h])*F3,J*F3,Eh[h]*F3,EGh[h]*F3); }
  printf("after step 1: unbooked %+.1f = junctions %+.1f (surcharged %+.1f, free %+.1f) + outfall ends %+.1f (gated %+.1f) m3; held share %.3f\n",(D-B)*F3,tot*F3,ts*F3,tf*F3,E*F3,EG*F3,gsteps?(double)held/gsteps:0);
  swmm_end(); swmm_report(); swmm_close();
  return 0; }
