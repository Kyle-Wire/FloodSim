// EXP-2026-210 T0: read-only build hooks, written into this worktree's working copy and NEVER committed
// (instrument.patch keeps the diff; `node instrument.mjs --undo` puts both files back to HEAD).
//  - app/map.js: initGPU stub (no device, so no solver), window.__exp210 exposes makeNetwork, utilityData, toCells, run, model
//  - server/server.mjs: FLOODSIM_CACHE_DIR picks the cache folder; FLOODSIM_CACHE_SRC (';'-list of read-only caches, first hit wins) is copied FROM on a miss,
//    one line per copied entry in FLOODSIM_CACHE_LOG (so only the entries a build asks for are copied, nothing is moved)
import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), W = path.resolve(here, '../../../..'), git = c => execSync('git ' + c, { cwd: W, maxBuffer: 1e8 }).toString();
const files = ['app/map.js', 'server/server.mjs'];
if (process.argv.includes('--undo')) { git('checkout -- ' + files.join(' ')); console.log('restored', files.join(', ')); process.exit(0); }
const edit = (f, pairs) => { let s = git('show HEAD:' + f).replace(/\r\n/g, '\n'); for (const [a, b] of pairs) { if (s.split(a).length !== 2) throw Error(f + ': not exactly once: ' + a); s = s.replace(a, () => b); } fs.writeFileSync(path.join(W, f), s); };
edit('app/map.js', [
  ['async function initGPU() {\n', "async function initGPU() { device = { limits: { maxStorageBuffersPerShaderStage: 10, maxStorageBufferBindingSize: 2 ** 31, maxBufferSize: 2 ** 31 } }; setEngine(false, 'build-only stub: no GPU (EXP-2026-210)'); return;\n"],
  ['window.__floodsim = {', 'window.__exp210 = { makeNetwork, utilityData, toCells, utilOpts: UTIL_OPTS, get run() { return run; }, get model() { return model; } };\nwindow.__floodsim = {']]);
edit('server/server.mjs', [
  ["const cacheDir = join(root, '.cache');", "const cacheDir = process.env.FLOODSIM_CACHE_DIR || join(root, '.cache');"],
  ['  } catch { /* miss */ }\n', `  } catch { /* miss */ }
  for (const src of (process.env.FLOODSIM_CACHE_SRC || '').split(';').filter(Boolean)) { try { const sf = join(src, key), [d, m] = await Promise.all([readFile(sf), readFile(sf + '.json', 'utf8')]);
    await mkdir(cacheDir, { recursive: true }); await Promise.all([writeFile(file, d), writeFile(file + '.json', m)]);
    if (process.env.FLOODSIM_CACHE_LOG) await appendFile(process.env.FLOODSIM_CACHE_LOG, JSON.stringify({ key, bytes: d.length, from: src, url: u.href.slice(0, 300) }) + '\\n');
    res.writeHead(200, { 'content-type': JSON.parse(m).type, 'x-cache': 'copied' }); return res.end(d); } catch { /* not in this source cache */ } }
  console.warn('[exp210] cache miss ' + key + ' ' + method + ' ' + u.href.slice(0, 200));
`]]);
fs.writeFileSync(path.join(here, 'instrument.patch'), git('diff -- ' + files.join(' ')));
console.log(git('diff --stat -- ' + files.join(' ')));
