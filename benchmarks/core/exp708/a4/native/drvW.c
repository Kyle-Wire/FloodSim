/* EXP-708 A5 diag: per gated outfall, integrated net inflow while shut vs its conduit-end storage change (S mode). */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include "headers.h"
#include "swmm5.h"
extern double *DbgA1,*DbgA2; double *DbgDV=0; extern TRoutingTotals FlowTotals;
__attribute__((weak)) int dynwave_flapShut(int i){return 0;} __attribute__((weak)) double dynwave_flapNet(int i){return 0;}
static double stor(void){double v=0;for(int i=0;i<Nobjects[NODE];i++)v+=Node[i].newVolume;for(int j=0;j<Nobjects[LINK];j++)v+=Link[j].newVolume;return v;}
int main(int argc,char**argv){ const double F3=0.3048*0.3048*0.3048, FT=0.3048;
  FILE*f=fopen("stages.txt","r"); int n; if(fscanf(f,"%d",&n)!=1) return 1;
  char nm[64][64], up[64][64]; double inv[64], upInv[64]; int gated[64], idx[64];
  for(int k=0;k<n;k++) if(fscanf(f,"%s %lf %d %s %lf",nm[k],&inv[k],&gated[k],up[k],&upInv[k])!=5) return 1;
  double z[800]; int nz=0; while(nz<800&&fscanf(f,"%lf",&z[nz])==1) nz++; fclose(f);
  swmm_open(argv[1],"o.rpt","o.out"); for(int k=0;k<n;k++) idx[k]=swmm_getIndex(swmm_NODE,nm[k]);
  char mode=argv[2][0]; if(mode!='R') for(int k=0;k<n;k++) swmm_setValue(swmm_NODE_HEAD,idx[k],(mode=='G'&&gated[k])?inv[k]:fmax(z[0],inv[k]));
  swmm_start(0); int NN=Nobjects[NODE],NL=Nobjects[LINK]; DbgA1=calloc(NL,8);DbgA2=calloc(NL,8);DbgDV=calloc(NN,8);
  double *in=calloc(NN,8),*ends=calloc(NN,8),*pa=calloc(NL,8); int *endOf=malloc(NL*sizeof(int));
  for(int j=0;j<NL;j++){ endOf[j]=-1; if(Link[j].type==CONDUIT&&Node[Link[j].node2].type==OUTFALL){endOf[j]=Link[j].node2;int k=Link[j].subIndex;double L=link_getLength(j)*Conduit[k].barrels;pa[j]=L>0?Link[j].newVolume/L:0;} }
  double t=0, S0=stor(), b0=FlowTotals.exInflow-FlowTotals.outflow-FlowTotals.flooding; int first=1; double tp=0;
  for(int m=0;m<nz&&t<12*3600-1;m++){ for(int k=0;k<n;k++) swmm_setValue(swmm_NODE_HEAD,idx[k],fmax(z[m],inv[k]));
    double t2=(m+1)*60.0;
    while(t<t2-1e-6){ double el; swmm_step(&el); double now=el*86400; if(now<=t) break; double dt=now-t; t=now;
      for(int i=0;i<NN;i++) if(Node[i].type==OUTFALL) in[i]+=dynwave_flapNet(i)*dt;
      { static int w=-1, cj=-1, cnt=0; if(w<0){w=swmm_getIndex(swmm_NODE,getenv("WATCH")); for(int j=0;j<NL;j++) if(Link[j].node2==w) cj=j;}
        if(cnt<60 && t>0 && dynwave_flapNet(w)*F3 < -1e-4){ cnt++; int k=Link[cj].subIndex; if(1) printf("t %7.1f dt %5.2f shut %d y %.4f yUp? q %+.5f net %+.5f a2 %.4f upY %.4f\n",t,dt,dynwave_flapShut(w),Node[w].newDepth*FT,Link[cj].newFlow*F3,dynwave_flapNet(w)*F3,DbgA2[cj]*FT*FT,Node[Link[cj].node1].newDepth*FT);} }
      for(int j=0;j<NL;j++) if(endOf[j]>=0){ int k=Link[j].subIndex; double hL=0.5*link_getLength(j)*Conduit[k].barrels; ends[endOf[j]]+=hL*(DbgA2[j]-pa[j]); pa[j]=DbgA2[j]; }
      if(first){ first=0; for(int i=0;i<NN;i++){in[i]=0;ends[i]=0;} S0=stor(); b0=FlowTotals.exInflow-FlowTotals.outflow-FlowTotals.flooding; }
    }
    if((m+1)%60==0){ double si=0,se=0; for(int i=0;i<NN;i++) if(Node[i].type==OUTFALL){si+=in[i];se+=ends[i];}
      printf("h%2d  dStor %+8.1f booked %+8.1f | shut-end net inflow %+8.1f  end-area change %+8.1f m3\n",(m+1)/60,(stor()-S0)*F3,(FlowTotals.exInflow-FlowTotals.outflow-FlowTotals.flooding-b0)*F3,si*F3,se*F3); }
  }
  printf("unbooked after step 1: %+.1f m3 of %.1f m3 inflow\n",(stor()-S0-(FlowTotals.exInflow-FlowTotals.outflow-FlowTotals.flooding-b0))*F3,(FlowTotals.exInflow)*F3); if(0) printf("worst ends (net in vs end change, m3):\n"); for(int i=0;i<NN;i++) if(Node[i].type==OUTFALL&&fabs((in[i]-ends[i])*F3)>3) printf("  %s in %+.1f end %+.1f\n",Node[i].ID,in[i]*F3,ends[i]*F3);
  swmm_end(); swmm_close(); return 0; }
