// The app asks IEM for a site's daily rain from 1995 to two days ago (UTC) when it loads a storm. This makes that one
// request ahead of a run, so a refusal stops the run instead of being retried in a burst or switching the rain source.
//   node benchmarks/surge/daily-list.mjs <lat/lon as in the URL> [--check]   exit 0 cached, 3 refused, 4 not cached (--check)
// Stores the answer exactly as server/server.mjs would (same key, same .json beside it). One request, no retry.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const cache = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '.cache'), [ll] = process.argv.slice(2);
if (!/^\d+\.\d{3}\/-\d+\.\d{3}$/.test(ll ?? '')) { console.error('site as 40.457/-74.250'); process.exit(2); }
const end = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
const url = `https://mesonet.agron.iastate.edu/iemre/multiday/1995-01-01/${end}/${ll}/json`;
const file = path.join(cache, createHash('sha1').update(`GET ${url}\n`).digest('hex'));
if (fs.existsSync(file) && fs.existsSync(file + '.json')) { console.log(`daily rain list to ${end}: cached`); process.exit(0); }
if (process.argv.includes('--check')) { console.log(`daily rain list to ${end}: NOT cached`); process.exit(4); }
const r = await fetch(url, { headers: { 'user-agent': 'FloodSim/0.1 (urban flood research prototype)' }, signal: AbortSignal.timeout(90e3) }).catch(e => ({ ok: false, status: e.message }));
const data = r.ok ? Buffer.from(await r.arrayBuffer()) : null;
let days = 0; try { days = JSON.parse(data).data.length; } catch { /* refused or not the list */ }
if (!(days > 11000)) { console.log(`daily rain list to ${end}: REFUSED or wrong answer (${r.status}, ${days} days); one request made, not retried`); process.exitCode = 3; }
else { fs.writeFileSync(file, data); fs.writeFileSync(file + '.json', JSON.stringify({ url, type: r.headers.get('content-type') || 'application/octet-stream' })); console.log(`daily rain list to ${end}: downloaded with one request (${days} days)`); }
