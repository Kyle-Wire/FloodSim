#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include "headers.h"
#include "swmm5.h"
extern double *DbgA1,*DbgA2; double *DbgDV=0;
int main(int argc,char**argv){
  FILE*f=fopen("stages.txt","r"); int n; fscanf(f,"%d",&n); char names[64][64]; double inv[64];
  for(int k=0;k<n;k++) fscanf(f,"%s %lf",names[k],&inv[k]); double z; fscanf(f,"%lf",&z); fclose(f);
  int pre=argc>2&&!strcmp(argv[2],"pre");
  swmm_open(argv[1],"o.rpt","o.out");
  if(pre) for(int k=0;k<n;k++) swmm_setValue(swmm_NODE_HEAD,swmm_getIndex(swmm_NODE,names[k]),fmax(z,inv[k]));
  swmm_start(0);
  int NN=Nobjects[NODE],NL=Nobjects[LINK]; const double F3=0.3048*0.3048*0.3048;
  DbgA1=calloc(NL,8);DbgA2=calloc(NL,8);DbgDV=calloc(NN,8);
  double *v0=calloc(NL,8); double g[4]={0},nv=0; // 0 gated outfall links,1 ungated outfall links,2 links at hot junctions,3 other
  int isG(int nd){ return Node[nd].type==OUTFALL && Outfall[Node[nd].subIndex].hasFlapGate; }
  int cls(int j){int a=Link[j].node1,b=Link[j].node2; if(Node[a].type==OUTFALL||Node[b].type==OUTFALL) return (isG(a)||isG(b))?0:1; return (Node[a].initDepth>0||Node[b].initDepth>0)?2:3;}
  for(int j=0;j<NL;j++){v0[j]=Link[j].newVolume; g[cls(j)]+=v0[j]*F3;} for(int i=0;i<NN;i++) nv+=Node[i].newVolume*F3;
  printf("%s init: gated-outfall links %.1f, ungated-outfall links %.1f, links at hot junctions %.1f, other %.1f, nodes %.1f m3\n",pre?"pre ":"late",g[0],g[1],g[2],g[3],nv);
  for(int k=0;k<n;k++) swmm_setValue(swmm_NODE_HEAD,swmm_getIndex(swmm_NODE,names[k]),fmax(z,inv[k]));
  double el; swmm_step(&el); double d[4]={0},nv1=0; for(int j=0;j<NL;j++) d[cls(j)]+=(Link[j].newVolume-v0[j])*F3; for(int i=0;i<NN;i++) nv1+=Node[i].newVolume*F3;
  printf("%s step1 jump: gated-outfall %.1f, ungated-outfall %.1f, hot %.1f, other %.1f, nodes %.1f m3\n",pre?"pre ":"late",d[0],d[1],d[2],d[3],nv1-nv);
  // per gated outfall link: init vol, step1 vol, and junction-end depth
  if(argc>3) for(int j=0;j<NL;j++) if(cls(j)==0){int a=Link[j].node1,b=Link[j].node2,o=Node[a].type==OUTFALL?a:b,jn=o==a?b:a; printf("  %s %s: init %.1f step1 %.1f m3, junction %s depth %.2f m (init %.2f), L %.0f\n",Link[j].ID,Node[o].ID,v0[j]*F3,Link[j].newVolume*F3,Node[jn].ID,Node[jn].newDepth*0.3048,Node[jn].initDepth*0.3048,link_getLength(j)*0.3048);}
  swmm_end(); swmm_close(); return 0; }
