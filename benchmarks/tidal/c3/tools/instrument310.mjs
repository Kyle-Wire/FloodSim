// EXP-2026-310: read-only hooks in the scratch build worktree only (never committed), plus ponding's gutterDrop guard
// (d262de1, src/drainage.js hunk, off unless asked) so build (iii) can be made. Head's own drain code is kept as drainage-head.js.
import fs from 'node:fs'; import { execSync } from 'node:child_process';
const W='C:/Users/kylew/sparc-scratch/tidal-c3/FloodSim-b310/', git=c=>execSync('git '+c,{cwd:W,maxBuffer:1e8});
const edit=(f,pairs)=>{let s=git('show HEAD:'+f).toString().replace(/\r\n/g,'\n'); for(const [a,b] of pairs){ if(s.split(a).length!==2) throw Error(f+': not exactly once: '+a); s=s.replace(a,()=>b);} fs.writeFileSync(W+f,s);};
fs.writeFileSync(W+'src/drainage-head.js',git('show HEAD:src/drainage.js'));
edit('app/map.js',[
 ["async function initGPU() {\n","async function initGPU() { device = { limits: { maxStorageBuffersPerShaderStage: 10, maxStorageBufferBindingSize: 2 ** 31, maxBufferSize: 2 ** 31 } }; setEngine(false, 'build-only stub: no GPU'); return;\n"],
 ["import { synthNetwork, toINP,","import * as head310 from '../src/drainage-head.js';\nimport { synthNetwork, toINP,"],
 ["return withQ(synthNetwork(model.fine,","return withQ((globalThis.__synFn ?? synthNetwork)(model.fine,"],
 ["...(outReach > 50 ? { outfallReach: outReach } : {}) }));\n}","...(outReach > 50 ? { outfallReach: outReach } : {}), ...(globalThis.__extraOpts ?? {}) }));\n}"],
 ["window.__floodsim = {","window.__t310 = { makeNetwork, toINP, head: head310, toCells, shoreMask, utilityData, get run() { return run; }, get model() { return model; } };\nwindow.__floodsim = {"]]);
// ponding d262de1 gutterDrop hunk, verbatim
edit('src/drainage.js',[
 ["  splitLong: false,     // true: straight runs longer than `spacing` get manholes along them (off: only at street vertices)\n",
  "  splitLong: false,     // true: straight runs longer than `spacing` get manholes along them (off: only at street vertices)\n  gutterDrop: null,     // m: a synthetic grate may sit at most this far below the ground under its street node (null: no guard). FLD-E4,\n                        // EXP-2026-205/207: without it `lowest()` can put a grate on a canal or basin bed next to the street\n"],
 ["  const lowest = (p, r) => {","  const lowest = (p, r, floor = -Infinity) => { // floor: skip cells lower than this (the gutterDrop guard)"],
 ["      if (!f.bld[k] && f.z[k] < best) { best = f.z[k]; bk = k; }","      if (!f.bld[k] && f.z[k] >= floor && f.z[k] < best) { best = f.z[k]; bk = k; }"],
 ["    const gutter = lowest(n.p, 3);\n","    const zNode = f.z[Math.min(H - 1, Math.max(0, Math.floor(n.p[1]))) * W + Math.min(W - 1, Math.max(0, Math.floor(n.p[0])))];\n    const gutter = o.gutterDrop == null ? lowest(n.p, 3) : lowest(n.p, 3, zNode - o.gutterDrop);\n"]]);
fs.writeFileSync('C:/Users/kylew/sparc-scratch/tidal-c3/exp310/instrument.patch',git('diff'));
console.log(git('diff --stat').toString());
