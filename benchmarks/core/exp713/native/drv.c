#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include "headers.h"
#include "swmm5.h"
extern double *DbgA1,*DbgA2; double *DbgDV=0;
extern TRoutingTotals FlowTotals;
static double stor(void){double v=0;for(int i=0;i<Nobjects[NODE];i++)v+=Node[i].newVolume;for(int j=0;j<Nobjects[LINK];j++)v+=Link[j].newVolume;return v;}
int main(int argc,char**argv){
  const char* inp=argc>1?argv[1]:"a3.inp";
  FILE*f=fopen("stages.txt","r"); int n; fscanf(f,"%d",&n); char nm[64]; double inv[64]; int idx[64];
  char names[64][64];
  for(int k=0;k<n;k++){fscanf(f,"%s %lf",names[k],&inv[k]);}
  double z[800]; int nz=0; while(nz<800 && fscanf(f,"%lf",&z[nz])==1) nz++; fclose(f);
  if(swmm_open(inp,"o.rpt","o.out")) {printf("open err\n");return 1;}
  int pre=argc>2&&!strcmp(argv[2],"pre"); if(pre) for(int k=0;k<n;k++) swmm_setValue(swmm_NODE_HEAD,swmm_getIndex(swmm_NODE,names[k]),fmax(z[0],inv[k]));
  if(swmm_start(0)){printf("start err\n");return 1;}
  for(int k=0;k<n;k++) idx[k]=swmm_getIndex(swmm_NODE,names[k]);
  int NN=Nobjects[NODE], NL=Nobjects[LINK];
  DbgA1=calloc(NL,8);DbgA2=calloc(NL,8);DbgDV=calloc(NN,8);
  double *pa1=calloc(NL,8),*pa2=calloc(NL,8),*pnv=calloc(NN,8),*R=calloc(NN,8);
  /* initial areas: from initial link volumes, unknown split -> take a1=a2=vol/L */
  for(int j=0;j<NL;j++){ if(Link[j].type==CONDUIT){int k=Link[j].subIndex; double L=link_getLength(j)*Conduit[k].barrels; pa1[j]=pa2[j]=L>0?Link[j].newVolume/L:0;} }
  for(int i=0;i<NN;i++) pnv[i]=Node[i].newVolume;
  double *v0=calloc(NL,8); for(int j=0;j<NL;j++) v0[j]=Link[j].newVolume; double nv0=0; for(int i=0;i<NN;i++) nv0+=Node[i].newVolume;
  double SA=stor(), BA=FlowTotals.exInflow-FlowTotals.outflow-FlowTotals.flooding; FILE*csv=fopen(argc>3?argv[3]:"u.csv","w"); fprintf(csv,"t_s,tide_m,unbooked_m3\n");
  double S0=SA, E=0, jump=0; double t=0, last=0; int step=0;
  double b0 = FlowTotals.exInflow-FlowTotals.outflow-FlowTotals.flooding;
  const double F3=0.3048*0.3048*0.3048;
  int first=1;
  for(int m=0;m<nz && t<12*3600-1;m++){
    for(int k=0;k<n;k++) swmm_setValue(swmm_NODE_HEAD,idx[k],fmax(z[m],inv[k]));
    double t2=(m+1)*60.0;
    while(t<t2-1e-6){
      double el; swmm_step(&el); double now=el*86400; if(now<=t) break; t=now; step++;
      /* per-step decomposition */
      for(int i=0;i<NN;i++) if(Node[i].type!=OUTFALL) R[i]+= (Node[i].newVolume-pnv[i]) - (first?0:DbgDV[i]);
      for(int j=0;j<NL;j++){ if(Link[j].type!=CONDUIT) continue; int k=Link[j].subIndex; double hL=0.5*link_getLength(j)*Conduit[k].barrels;
        double d1=hL*(DbgA1[j]-pa1[j]), d2=hL*(DbgA2[j]-pa2[j]); int n1=Link[j].node1,n2=Link[j].node2;
        if(Node[n1].type==OUTFALL) E+=d1; else R[n1]+=d1;
        if(Node[n2].type==OUTFALL) E+=d2; else R[n2]+=d2;
        pa1[j]=DbgA1[j]; pa2[j]=DbgA2[j]; }
      for(int i=0;i<NN;i++) pnv[i]=Node[i].newVolume;
      if(first){ double jo=0,ji=0,jsl=0; int no=0; for(int j=0;j<NL;j++){ double d=(Link[j].newVolume-v0[j])*F3; int o=Node[Link[j].node1].type==OUTFALL||Node[Link[j].node2].type==OUTFALL; if(o){jo+=d;no++;} else { ji+=d; if(Link[j].type==CONDUIT && (DbgA1[j]>Link[j].xsect.aFull*1.0001||DbgA2[j]>Link[j].xsect.aFull*1.0001)) jsl+=d; } }
        double nv1=0; for(int i=0;i<NN;i++) nv1+=Node[i].newVolume; printf("step1 split: outfall links (%d) %.1f, other links %.1f (of which slot-surcharged links %.1f), nodes %.1f m3\n",no,jo,ji,jsl,(nv1-nv0)*F3); double S1=stor(), b1=FlowTotals.exInflow-FlowTotals.outflow-FlowTotals.flooding; printf("step1: storage jump %.1f m3, booked %.1f m3\n",(S1-S0)*F3,(b1-b0)*F3); S0=S1; b0=b1; E=0; for(int i=0;i<NN;i++) R[i]=0; }
      first=0;
      if(step<=1 || ((long)t)%300==0){ double b=FlowTotals.exInflow-FlowTotals.outflow-FlowTotals.flooding; fprintf(csv,"%.1f,%.4f,%.2f\n",t,z[m],((stor()-SA)-(b-BA))*F3); }
    }
    if(m%60==59){ double S=stor(), b=FlowTotals.exInflow-FlowTotals.outflow-FlowTotals.flooding; double sR=0; for(int i=0;i<NN;i++) sR+=R[i];
      printf("t %5.2f h tide %6.3f  dS %9.1f booked %9.1f resid %8.1f | edge %8.1f junctions %8.1f  (m3)\n",t/3600,z[m],(S-S0)*F3,(b-b0)*F3,((S-S0)-(b-b0))*F3,E*F3,sR*F3); }
  }
  /* top junctions by |R| */
  int ord[20]; double used[4096]={0};
  printf("top junction residuals (m3, + = water appears):\n");
  for(int r=0;r<15;r++){int best=-1;double bv=0;for(int i=0;i<NN;i++){ if(used[i]) continue; if(fabs(R[i])>bv){bv=fabs(R[i]);best=i;}} if(best<0)break; used[best]=1;
    printf("  %-10s %9.1f  depth %.3f invert %.3f full %.3f deg %d\n",Node[best].ID,R[best]*F3,Node[best].newDepth*0.3048,Node[best].invertElev*0.3048,Node[best].fullDepth*0.3048,Node[best].degree);}
  fclose(csv); swmm_end(); swmm_report(); swmm_close(); return 0;
}
