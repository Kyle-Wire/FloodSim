const root='C:/Users/kylew/sparc-scratch/compound-probe/exp520/FloodSim-chk521';
const { openBrowser, freePort, waitForOutput, killTree } = await import('file:///'+root+'/tools/headless.mjs');
import { spawn } from 'node:child_process';
const port=await freePort(); const srv=spawn(process.execPath,[root+'/server/server.mjs'],{cwd:root,env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});
await waitForOutput(srv,b=>b.includes('FloodSim at'),15e3,'server');
const page=await openBrowser({flags:['--enable-unsafe-webgpu','--use-webgpu-adapter=swiftshader','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-gpu']});
await page.navigate(`http://localhost:${port}/package.json`);
console.log(await page.evaluate(`(async()=>{const a=await navigator.gpu?.requestAdapter();if(!a)return 'no adapter';const i=a.info||{};return JSON.stringify({vendor:i.vendor,arch:i.architecture,desc:i.description,fallback:a.isFallbackAdapter})})()`));
await page.close(); killTree(srv);
