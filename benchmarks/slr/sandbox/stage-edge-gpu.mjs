// EXP-2026-614 driver: serves the repo, opens gpu/page.html in Playwright Chromium with WebGPU on SwiftShader (cloud) or
// the real GPU (--real), waits for the result and writes results/exp614-<stamp>.json.
//   node benchmarks/slr/sandbox/stage-edge-gpu.mjs [--T 3600] [--heads 0.02,0.05,0.1,0.2] [--real]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../../..');
const args = process.argv.slice(2), opt = (k, d) => (args.includes('--' + k) ? args[args.indexOf('--' + k) + 1] : d);
const { chromium } = createRequire(import.meta.url)('playwright');
const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.wasm': 'application/wasm' };
const server = http.createServer((q, s) => {
  const p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!p.startsWith(root) || !fs.existsSync(p)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': types[path.extname(p)] ?? 'application/octet-stream' }); fs.createReadStream(p).pipe(s);
}).listen(0, '127.0.0.1');
await new Promise((r) => server.on('listening', r));
const flags = args.includes('--real') ? ['--enable-unsafe-webgpu', '--ignore-gpu-blocklist']
  : ['--enable-unsafe-webgpu', '--enable-unsafe-swiftshader', '--use-webgpu-adapter=swiftshader', '--use-angle=swiftshader', '--no-sandbox'];
const browser = await chromium.launch({ args: flags });
const page = await browser.newPage(); page.on('console', (m) => console.log(m.text()));
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
const url = `http://127.0.0.1:${server.address().port}/benchmarks/slr/sandbox/gpu/page.html?T=${opt('T', 3600)}&heads=${opt('heads', '0.02,0.05,0.1,0.2')}`;
await page.goto(url);
await page.waitForFunction(() => window.__out?.done, null, { timeout: 0, polling: 2000 });
const out = await page.evaluate(() => window.__out);
await browser.close(); server.close();
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const res = { exp: 'FloodSim/EXP-2026-614', written: stamp, T: +opt('T', 3600), real: args.includes('--real'), ...out };
fs.mkdirSync(path.join(here, 'results'), { recursive: true });
const f = path.join(here, 'results', `exp614-${stamp}.json`); fs.writeFileSync(f, JSON.stringify(res, null, 1)); console.log('wrote', path.relative(process.cwd(), f));
