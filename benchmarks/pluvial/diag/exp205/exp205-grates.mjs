// EXP-2026-205 (T0 static, CPU, no solver, no downloads): where do the model's grates sit? For each saved run folder given,
// rebuild the 1 m ground exactly as the EXP-204 replay does (buildFine from the server's disk cache, curb 0) and, for every
// inlet in the run's own inlets.json, flag its grate cell (fineCell) when it sits
//   W1  on a water land-cover pixel (NLCD 11 open water, 90/95 wetlands),
//   W2  within 2 m of an OSM river / stream / canal / tidal / drain / ditch line,
//   D   more than 0.3 m below the ground under its street node (network.json node p),
// and add up the water each flagged inlet took in the run (inlets.json volume) as a share of all inlet capture.
// This is FLD-E4: src/drainage.js `lowest(n.p, 3)` puts a synthetic grate on the lowest non-building cell within 3 cells of
// its node, with no water or height guard. Read-only: no source edit, nothing written outside <out>.
//   node benchmarks/pluvial/diag/exp205/exp205-grates.mjs <out.json> <run dir> [<run dir> ...]      (run from the FloodSim root)
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { spawnSync } from 'node:child_process';
import { gridFromLonLatBox } from '../../../../src/geo.js'; import { toCells } from '../../../../src/ingest.js';
import { fetchDEM, fetchOSM, fetchNLCD, fetchSoils } from '../../../../src/ingest.js'; import { buildFine } from '../../../../src/terrain.js';
const [out, ...RUNS] = process.argv.slice(2); if (!out || !RUNS.length) { console.error('usage: exp205-grates.mjs <out.json> <run dir>...'); process.exit(2); }
// fix 16 Dec: the saved runs were built in several worktrees, each with its own server disk cache; CACHES (path-separated list, default .cache) is searched read-only in order.
const CACHES = (process.env.CACHES || '.cache').split(path.delimiter).filter(Boolean);
const PY = process.env.PYTHON || 'C:/Python314/python', DROP = 0.3, NEAR_M = 2, rows = [];
const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
for (const R of RUNS) {
  const J = f => JSON.parse(fs.readFileSync(path.join(R, f))), miss = [];
  const cached = async (url, o = {}) => { const u = new URL(url), h = createHash('sha1').update((o.method || 'GET') + ' ' + u.href + '\n' + (o.body || '')).digest('hex'), f = CACHES.map(d => path.join(d, h)).find(p => fs.existsSync(p)); if (!f) { miss.push(u.host); return new Response('', { status: 404 }); } return new Response(fs.readFileSync(f), { headers: { 'content-type': /wms/i.test(url) ? 'image/png' : 'application/json' } }); };
  const decode = async (buf) => { const t = out + '.nlcd.png'; fs.writeFileSync(t, Buffer.from(buf)); const r = spawnSync(PY, ['-c', 'import sys,matplotlib.image as m,numpy as np;a=m.imread(sys.argv[1]);a=(a*255).round().astype("u1") if a.dtype!=np.uint8 else a;a=a if a.shape[2]==4 else np.dstack([a,np.full(a.shape[:2],255,"u1")]);sys.stdout.buffer.write(a.tobytes())', t], { maxBuffer: 1e9 }); if (r.status) throw new Error(String(r.stderr)); return { data: r.stdout }; };
  let S, NET, INL; try { S = J('summary.json'); NET = J('network.json'); INL = J('inlets.json'); } catch (e) { rows.push({ run: R, skipped: 'missing summary/network/inlets: ' + e.message }); continue; }
  if (!S.settings?.area || !Array.isArray(INL) || !INL.length) { rows.push({ run: R, skipped: 'no settings.area or no inlets' }); continue; }
  const fine = gridFromLonLatBox(...S.settings.area, 1), dem = await fetchDEM(fine, cached, () => {}, { waits: [] }), osm = await fetchOSM(fine.lonlatBounds(0.0004), cached);
  const nlcdRaw = await fetchNLCD(fine, cached, decode).catch(e => { console.log('NLCD', e.message); return null; }), soils = await fetchSoils(fine.lonlatBounds(0.0004), cached).catch(() => []);
  if (miss.length) { rows.push({ run: R, skipped: 'cache misses: ' + [...new Set(miss)].join(' ') }); continue; }
  const f = buildFine(fine, dem, osm, nlcdRaw, soils, { curb: 0 }), W = fine.nx, H = fine.ny, nl = f.cls;
  const lines = (osm.waterways || []).filter(w => /river|stream|canal|tidal|drain|ditch|brook/.test(w.kind)).map(w => toCells(fine, w.line));
  const nearLine = (p) => lines.some(L => { for (let s = 0; s + 1 < L.length; s++) if (segDist(p, L[s], L[s + 1]) * fine.dx <= NEAR_M) return true; return false; });
  const zAt = (p) => { const i = Math.min(W - 1, Math.max(0, Math.floor(p[0]))), j = Math.min(H - 1, Math.max(0, Math.floor(p[1]))); return f.z[j * W + i]; };
  // fix 16 Dec: inlets.json `grates` is a count, not a list, so it cannot tell real from synthetic; PLUVCB projects are the real-basin (DEP) runs.
  const REAL = /^PLUVCB/.test(path.basename(path.resolve(R, '..', '..'))); let total = 0; const flagged = [];
  INL.forEach((g, m) => {
    const k = g.fineCell, col = k % W, row = (k / W) | 0, p = [col + 0.5, row + 0.5], n = NET.nodes[g.node] ?? {}, vol = +(g.volume ?? 0);
    total += vol; const cls = nl?.[k] ?? null, w1 = cls === 11 || cls === 90 || cls === 95, w2 = nearLine(p), zg = f.z[k], zn = n.p ? zAt(n.p) : null, d = zn != null && zg < zn - DROP;
    if (w1 || w2 || d) flagged.push({ inlet: m, node: n.name ?? g.node, kind: REAL ? 'real' : 'synthetic', W1_nlcd: w1 ? cls : null, W2_line: w2, D_drop_m: zn == null ? null : +(zn - zg).toFixed(3), grate_z_m: +zg.toFixed(3), node_ground_m: n.ground ?? null, volume_m3: +vol.toFixed(1), ll: g.ll ?? null });
  });
  const share = (pred) => { const v = flagged.filter(pred).reduce((a, q) => a + q.volume_m3, 0); return total ? +(v / total).toFixed(4) : null; };
  const syn = REAL ? 0 : INL.length;
  rows.push({ run: R, project: path.basename(path.resolve(R, '..', '..')), scenario: S.scenario, commit: S.commit ?? null, inlets: INL.length, synthetic: syn, real: INL.length - syn, capture_m3: +total.toFixed(1),
    n_W: flagged.filter(q => q.W1_nlcd != null || q.W2_line).length, n_D: flagged.filter(q => q.D_drop_m > DROP).length, n_any: flagged.length,
    share_W: share(q => q.W1_nlcd != null || q.W2_line), share_D: share(q => q.D_drop_m > DROP), share_any: share(() => true), flagged });
  const r = rows.at(-1); console.log(`${r.project}: ${r.inlets} inlets (${r.synthetic} synthetic), water ${r.n_W} (${(100 * (r.share_W ?? 0)).toFixed(1)} % of capture), drop>0.3 m ${r.n_D} (${(100 * (r.share_D ?? 0)).toFixed(1)} %)`);
}
fs.writeFileSync(out, JSON.stringify({ experiment: 'FloodSim/EXP-2026-205', rule: { W1: 'NLCD 11/90/95 at the grate cell', W2: `grate cell within ${NEAR_M} m of an OSM water line`, D: `grate cell more than ${DROP} m below the ground under its node` }, rows }, null, 1));
