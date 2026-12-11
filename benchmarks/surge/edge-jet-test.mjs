// synthetic (not the Westport box): a tidal pool with part of its south edge held at a level and, optionally, a low free-outfall gap beside it
import { CPUSolver } from '../../src/solver-cpu.js';
const dx=8,nx=90,ny=70;
function run(L,gap,hours=1.5){const z=new Float64Array(nx*ny).fill(6),stage=[];
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*nx+i;if(i>=10&&i<80&&j>=4&&j<ny-5)z[k]=2.2;if(i>=33&&i<53&&j<ny-5)z[k]=-1.3;if(gap&&i>=17&&i<24&&j<5)z[k]=2.0}
 for(let i=33;i<53;i++)stage.push(i); // j=0 is the south edge
 const s=new CPUSolver({nx,ny,dx,z,manning:0.03,bc:{west:'outflow',east:'outflow',south:'outflow',north:'outflow'},stageCells:stage,hdry:1e-5,hfront:1e-3});
 const at=(i,j)=>s.idx(i,j);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=at(i,j);s.h[c]=Math.max(0,2.0-z[j*nx+i])}
 const T=hours*3600;let next=0;const out=[];while(s.t<T){s.setStage(Math.min(L,2+(L-2)*s.t/2400));s.step();if(s.t>=next){next+=900;let vmax=0,vin=0,q=0;for(let i=33;i<53;i++){const c=at(i,0),v=s.hv[c]/s.h[c];vmax=Math.max(vmax,v);q+=s.hv[c]*dx}const c=at(43,55),b=at(70,40);out.push(`${(s.t/60).toFixed(0)}min level ${(s.h[c]+s.z[c]).toFixed(3)}/${(s.h[b]+s.z[b]).toFixed(3)} edge ${s.stage.toFixed(3)} vin ${vmax.toFixed(2)} Q ${q.toFixed(0)}`)}}
 console.log(`\nheld ${L} gap ${gap}`);console.log(out.join('\n'))}
// seeded: pool already level with the edge, a fast strip along the west wall of the channel; does it die out or sustain itself?
function seed(v0,L=3.12){const z=new Float64Array(nx*ny).fill(6),stage=[];for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*nx+i;if(i>=10&&i<80&&j>=4&&j<ny-5)z[k]=2.2;if(i>=33&&i<53&&j<ny-5)z[k]=-1.3}for(let i=33;i<53;i++)stage.push(i);
 const s=new CPUSolver({nx,ny,dx,z,manning:0.03,bc:{west:'outflow',east:'outflow',south:'outflow',north:'outflow'},stageCells:stage,hdry:1e-5,hfront:1e-3});for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=s.idx(i,j);s.h[c]=Math.max(0,L-z[j*nx+i]);if(i>=33&&i<36&&j<20)s.hv[c]=v0*s.h[c]}
 s.setStage(L);let next=0,mx=0;const out=[];while(s.t<1800){s.step();const b=s.idx(70,40),e=s.h[b]+s.z[b];mx=Math.max(mx,e);if(s.t>=next){next+=300;let v=-9;for(let i=33;i<53;i++){const c=s.idx(i,0);v=Math.max(v,s.hv[c]/s.h[c])}out.push(`${s.t.toFixed(0)}s v ${v.toFixed(2)} level ${e.toFixed(3)}`)}}console.log(`seed ${v0}: max level at far corner ${mx.toFixed(3)} (edge ${L})`,out.join(' | '))}
seed(1);seed(3);
