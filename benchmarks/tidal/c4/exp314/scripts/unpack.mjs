// EXP-521 ghost check, step B: a FloodSim checkpoint (state.ckpt) -> interior h, hu, hv (from the GPU buffer U,
// float32 [h, hu, hv, kahan] on the padded grid, GH = 2) + solver clock and stage. CPU only. Usage: unpack.mjs <ckpt dir> <out.json>
import fs from 'node:fs';
const CK = await import('file:///C:/Users/kylew/sparc-scratch/tidal-c4/FloodSim-314chk/src/checkpoint.js');
const [dir, out] = process.argv.slice(2), G = JSON.parse(fs.readFileSync('C:/Users/kylew/sparc-scratch/tidal-c4/exp314/ghost/grid.json'));
const P = await CK.unpack(new Uint8Array(fs.readFileSync(dir + '/state.ckpt'))), meta = JSON.parse(fs.readFileSync(dir + '/meta.json'));
const sv = CK.partsState('solver', P), tree = sv.tree;
const U = P['gpu:U'], f = new Float32Array(U.buffer, U.byteOffset, U.byteLength / 4), GH = 2, NX = G.nx + 2 * GH;
const n = G.nx * G.ny, h = new Array(n), hu = new Array(n), hv = new Array(n);
for (let j = 0; j < G.ny; j++) for (let i = 0; i < G.nx; i++) { const c = (j + GH) * NX + i + GH, k = j * G.nx + i; h[k] = f[4 * c]; hu[k] = f[4 * c + 1]; hv[k] = f[4 * c + 2]; }
const keys = Object.keys(tree).filter(k => typeof tree[k] !== 'object').slice(0, 60);
fs.writeFileSync(out, JSON.stringify({ t: meta.t, wall: meta.wall, commit: meta.commit, stage: tree.stage, solverT: tree.t, stageEdge: tree.stageEdge, scalarKeys: keys, h, hu, hv }));
console.log(JSON.stringify({ t: meta.t, solverT: tree.t, stage: tree.stage, stageEdge: tree.stageEdge, Ubytes: U.byteLength, expect: (G.nx + 4) * (G.ny + 4) * 16, wet: h.filter(x => x > 1e-3).length }));
