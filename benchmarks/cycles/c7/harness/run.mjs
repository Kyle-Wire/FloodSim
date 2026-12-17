// Drive harness.html in Chromium (cloud: SwiftShader WebGPU). node benchmarks/cycles/c7/harness/run.mjs <script.js> [out.json]
// The script is evaluated in the page with H (fill.js) loaded; it returns a JSON-able result.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright');
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../../..', import.meta.url)), port = 8790 + Math.floor(Math.random() * 100);
const srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 1000));
const browser = await chromium.launch({ args: ['--enable-unsafe-webgpu', '--enable-unsafe-swiftshader', '--use-webgpu-adapter=swiftshader', '--enable-features=Vulkan'] });
const page = await browser.newPage(); page.on('console', m => console.log('[page]', m.text())); page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${port}/benchmarks/cycles/c7/harness/harness.html`); await page.waitForFunction('window.ready', null, { timeout: 30e3 });
const code = fs.readFileSync(process.argv[2], 'utf8'), t0 = Date.now();
const res = await page.evaluate(`(async () => { ${code} })()`);
res.wallS = (Date.now() - t0) / 1000; console.log(JSON.stringify(res, null, 1));
if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify(res, null, 1));
await browser.close(); srv.kill(); process.exit(0);
