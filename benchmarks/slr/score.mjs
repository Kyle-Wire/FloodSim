// Sea-level rise fast loop 1: fetch (cached) and score checks S1-S3 of FASTLOOP.md on a station set.
// Usage: node benchmarks/slr/score.mjs [dev|test] [--out <dir>]
// The model side is FloodSim's own code (src/compound.js fetchTideInfo, slrAt); the measured side is NOAA CO-OPS.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { execSync } from 'node:child_process';
import * as CPD from '../../src/compound.js';

const HERE = dirname(fileURLToPath(import.meta.url)), CACHE = join(HERE, '.cache');
const set = process.argv[2] === 'test' ? 'test' : 'dev';
const outArg = process.argv.indexOf('--out');
const yrsArg = process.argv.indexOf('--years'), PIN_YEARS = yrsArg > 0 ? Number(process.argv[yrsArg + 1]) : CPD.SLR_ANCHOR_YEARS; // S1c's averaging window (FASTLOOP A3)
const END = 2025, API = `${CPD.COOPS}/api/prod/datagetter`;
mkdirSync(CACHE, { recursive: true });

/** GET with a disk cache keyed by the URL (bodies only; a NOAA "No data" reply is cached too). */
async function getText(url) {
  const f = join(CACHE, createHash('sha1').update(url).digest('hex') + '.json');
  if (existsSync(f)) return readFileSync(f, 'utf8');
  for (let k = 0; ; k++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(90000) });
      if (r.status >= 500 || r.status === 429) throw new Error('HTTP ' + r.status);
      const t = await r.text(); writeFileSync(f, t); return t;
    } catch (e) { if (k >= 4) throw e; await new Promise(s => setTimeout(s, 2000 * 2 ** k)); }
  }
}
const fetcher = async (url) => { const t = await getText(url); return { ok: true, status: 200, json: async () => JSON.parse(t), text: async () => t }; };
const getJSON = async (url) => JSON.parse(await getText(url));
const q = (o) => Object.entries(o).map(([k, v]) => `${k}=${v}`).join('&');
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
async function pool(items, n, fn) { const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } })); return out; }

/** Yearly means of the monthly MSL and MHHW (STND, m) for years with ≥ 10 months of both. → Map(year → { msl, mhhw, n }) */
async function yearly(id) {
  const j = await getJSON(`${API}?${q({ product: 'monthly_mean', application: 'FloodSim', begin_date: '18500101', end_date: `${END}1231`, datum: 'STND', station: id, time_zone: 'GMT', units: 'metric', format: 'json' })}`);
  const by = new Map();
  for (const r of j.data ?? []) { const msl = Number(r.MSL), mhhw = Number(r.MHHW); if (r.MSL === '' || r.MHHW === '' || !Number.isFinite(msl) || !Number.isFinite(mhhw)) continue; const y = Number(r.year), e = by.get(y) ?? { msl: [], mhhw: [] }; e.msl.push(msl); e.mhhw.push(mhhw); by.set(y, e); }
  const sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) ** 2))); };
  // A1 (10 Dec, after the first score): a year whose MHHW - MSL is more than 0.3 m from the station's median is a bad
  // record, not a tide (Atlantic City 1927 reads -1.93 m), and is dropped.
  const rng = median([...by.values()].filter(e => e.msl.length >= 10).map(e => mean(e.mhhw) - mean(e.msl)));
  for (const [y, e] of by) if (Math.abs(mean(e.mhhw) - mean(e.msl) - rng) > 0.3) by.delete(y);
  return new Map([...by].filter(([y, e]) => e.msl.length >= 10 && y <= END).sort((a, b) => a[0] - b[0]).map(([y, e]) => [y, { msl: mean(e.msl), mhhw: mean(e.mhhw), seas: sd(e.msl), n: e.msl.length }]));
}
/** Daily highest hourly height (STND, m, GMT days with ≥ 20 hours) for one year. → [m] */
async function dailyHighs(id, year) {
  const j = await getJSON(`${API}?${q({ product: 'hourly_height', application: 'FloodSim', begin_date: `${year}0101`, end_date: `${year}1231`, datum: 'STND', station: id, time_zone: 'GMT', units: 'metric', format: 'json' })}`);
  const by = new Map();
  for (const r of j.data ?? []) { const v = Number(r.v); if (r.v === '' || !Number.isFinite(v)) continue; const d = r.t.slice(0, 10), e = by.get(d) ?? { n: 0, max: -Infinity }; e.n++; if (v > e.max) e.max = v; by.set(d, e); }
  return [...by.values()].filter(e => e.n >= 20).map(e => e.max);
}
/** Base and late windows from a sorted list of usable years (FASTLOOP "Windows"). */
function windows(years) {
  const n = years.length, W = Math.min(19, Math.floor(n / 2));
  return n < 20 ? null : { W, base: years.slice(0, W), late: years.slice(n - W) };
}

async function station({ id, name }) {
  const info = await CPD.fetchTideInfo(id, fetcher), D = info.datums;
  const fl = await getJSON(`${CPD.COOPS}/mdapi/prod/webapi/stations/${id}/floodlevels.json?units=metric`).catch(() => ({}));
  const yr = await yearly(id), years = [...yr.keys()];
  const out = { id, name, epoch: D.epoch, epochMid: D.epochMid, record: years.length ? [years[0], years.at(-1), years.length] : null, notes: info.notes };

  // S1: today's level. MSL datum on STND = D.msl + D.stnd-offset: stationDatums stores levels on NAVD88/MSL, so rebuild STND.
  const mslStnd = D.msl - D.stnd, recent = [2021, 2022, 2023, 2024, 2025].filter(y => yr.has(y));
  if (recent.length >= 4 && info.slr) {
    const measured = mean(recent.map(y => yr.get(y).msl)) - mslStnd, model = CPD.slrAt(info.slr, 'Intermediate', 2023);
    const rate = info.ewl?.trendMmYr ?? info.slr.background * 1000, trend = rate / 1000 * (2023 - D.epochMid);
    const hw = mean(recent.map(y => yr.get(y).mhhw)) - D.mhhwStnd; // post hoc, not a pass rule: the high-water line itself (S1 and S2 together)
    out.s1 = { measured, model, miss: model - measured, measuredMhhw: hw, edgeMiss: model - hw, trend, trendMiss: trend - measured, noRiseMiss: -measured, years: recent.length,
      scenarios: Object.fromEntries(CPD.SLR_SCENARIOS.map(s => [s, CPD.slrAt(info.slr, s, 2023)])), y2050: CPD.slrAt(info.slr, 'Intermediate', 2050), y2100: CPD.slrAt(info.slr, 'Intermediate', 2100), y2100High: CPD.slrAt(info.slr, 'High', 2100) };
    // S1c (candidate, FASTLOOP amendment A2): start from the sea measured 2016-2020 with FloodSim's own measuredRise /
    // slrAnchored, then let the scenario carry it to 2023. A hindcast: the 2021-2025 measurement is not used.
    const rows5 = []; for (const [y, e] of yr) if (y <= 2020) for (let k = 0; k < e.n; k++) rows5.push({ year: y, MSL: e.msl });
    const anchor = CPD.measuredRise({ data: rows5 }, mslStnd, { years: PIN_YEARS, end: 2020 });
    if (anchor) { const m = CPD.slrAnchored(info.slr, 'Intermediate', 2023, anchor); out.s1.anchored = { anchor, model: m, miss: m - measured }; }
    // Rolling hindcast H (FASTLOOP A3): anchors for every window N and origin E, the truth after each origin, and the
    // Intermediate curve at half-year steps, so the tuning (gridzip-lab Protocol 37) can score any N and carry c.
    const all = []; for (const [y, e] of yr) for (let k = 0; k < e.n; k++) all.push({ year: y, MSL: e.msl });
    const hind = { truth: {}, anchor: {}, curve: {}, trend30: {}, trend10: {} };
    const slope = (a, b) => { const ys = []; for (let y = a; y <= b; y++) if (yr.has(y)) ys.push(y); if (ys.length < 0.7 * (b - a + 1)) return null; const mx = mean(ys), my = mean(ys.map(y => yr.get(y).msl)); return ys.reduce((q, y) => q + (y - mx) * (yr.get(y).msl - my), 0) / ys.reduce((q, y) => q + (y - mx) ** 2, 0); };
    for (let E = 2005; E <= 2020; E++) {
      const t = [1, 2, 3, 4, 5].map(k => E + k).filter(y => yr.has(y)); if (t.length >= 4) hind.truth[E] = mean(t.map(y => yr.get(y).msl)) - mslStnd;
      hind.trend30[E] = slope(E - 29, E); hind.trend10[E] = slope(E - 9, E);
      for (let N = 1; N <= 15; N++) { const a = CPD.measuredRise({ data: all }, mslStnd, { years: N, end: E }); if (a) (hind.anchor[N] ??= {})[E] = [a.m, a.year]; }
    }
    for (let y = 1995; y <= 2026; y += 0.5) hind.curve[y] = CPD.slrAt(info.slr, 'Intermediate', y);
    out.hind = hind;
  } else out.s1 = { notScored: !info.slr ? 'no NOAA scenario at this station' : 'fewer than 4 of 2021-2025 with monthly means' };

  // S2: high water rises with the mean.
  const w2 = windows(years);
  if (w2) {
    const m = (ys, k) => mean(ys.map(y => yr.get(y)[k]));
    const dMsl = m(w2.late, 'msl') - m(w2.base, 'msl'), dMhhw = m(w2.late, 'mhhw') - m(w2.base, 'mhhw');
    out.s2 = { W: w2.W, base: [w2.base[0], w2.base.at(-1)], late: [w2.late[0], w2.late.at(-1)], dMsl, dMhhw, dRange: dMhhw - dMsl, ratio: dMsl ? dMhhw / dMsl : null };
  } else out.s2 = { notScored: `only ${years.length} usable years` };

  // S3: flood days respond as shifted water. Years need both ≥ 300 daily highs and a yearly MSL.
  const thr = fl.nos_minor ?? fl.nws_minor;
  if (thr != null && years.length) {
    const all = []; for (let y = years[0]; y <= END; y++) if (yr.has(y)) all.push(y);
    const highs = await pool(all, 4, (y) => dailyHighs(id, y));
    const ok = all.map((y, i) => ({ y, h: highs[i] })).filter(e => e.h.length >= 300), w3 = windows(ok.map(e => e.y));
    if (w3) {
      const pick = (ys) => ok.filter(e => ys.includes(e.y)), B = pick(w3.base), L = pick(w3.late);
      const mslOf = (S) => mean(S.map(e => yr.get(e.y).msl)), shift = mslOf(L) - mslOf(B);
      const perYear = (S, add) => { let c = 0, d = 0; for (const e of S) { d += e.h.length; for (const v of e.h) if (v + add > thr) c++; } return c / d * 365.25; };
      const observed = perYear(L, 0), predicted = perYear(B, shift), noRise = perYear(B, 0);
      const close = (p) => (Math.min(p, observed) < 4 ? Math.abs(p - observed) <= 2 : Math.max(p, observed) / Math.min(p, observed) <= 1.5);
      out.s3 = { W: w3.W, base: [w3.base[0], w3.base.at(-1)], late: [w3.late[0], w3.late.at(-1)], threshold: thr, thresholdSource: fl.nos_minor != null ? 'nos_minor' : 'nws_minor', thresholdAboveMhhw: thr - D.mhhwStnd,
        shift, observed, predicted, noRise, pass: close(predicted), beatsNoRise: Math.abs(predicted - observed) < Math.abs(noRise - observed),
        perYearLate: L.map(e => [e.y, e.h.filter(v => v > thr).length]) };
      // for the compressor (rule 8): each late year against the base highs lifted to that year's own mean sea level
      const mB = mslOf(B); out.s3.years = L.map(e => ({ y: e.y, obs: e.h.filter(v => v > thr).length / e.h.length * 365.25, pred: perYear(B, yr.get(e.y).msl - mB) }));
    } else out.s3 = { notScored: `only ${ok.length} years with ≥ 300 daily highs` };
  } else out.s3 = { notScored: 'no NOAA minor flood level' };
  out.annual = years.map(y => ({ y, msl: +yr.get(y).msl.toFixed(4), mhhw: +yr.get(y).mhhw.toFixed(4), seas: +yr.get(y).seas.toFixed(4) }));
  out.gt = D.gt;
  return out;
}

const stations = JSON.parse(readFileSync(join(HERE, 'stations.json'), 'utf8'))[set];
const rows = [];
for (const s of stations) { const r = await station(s).catch(e => ({ ...s, error: e.message })); rows.push(r); console.log(`[${rows.length}/${stations.length}] ${s.id} ${s.name}${r.error ? ' ERROR ' + r.error : ''}`); }

const sc = (k) => rows.filter(r => r[k] && !r[k].notScored);
const s1 = sc('s1'), s2 = sc('s2'), s3 = sc('s3');
const need = (n) => Math.ceil(0.8 * n);
const verdict = {
  s1: s1.length < 7 ? null : { n: s1.length, medianAbsMiss: median(s1.map(r => Math.abs(r.s1.miss))), maxAbsMiss: Math.max(...s1.map(r => Math.abs(r.s1.miss))), medianAbsTrend: median(s1.map(r => Math.abs(r.s1.trendMiss))), medianAbsNoRise: median(s1.map(r => Math.abs(r.s1.noRiseMiss))) },
  s2: s2.length < 7 ? null : { n: s2.length, within: s2.filter(r => Math.abs(r.s2.dRange) <= 0.03).length, need: need(s2.length) },
  s3: s3.length < 7 ? null : { n: s3.length, close: s3.filter(r => r.s3.pass).length, beatNoRise: s3.filter(r => r.s3.beatsNoRise).length, need: need(s3.length) },
};
if (verdict.s1) { const a = s1.filter(r => r.s1.anchored).map(r => Math.abs(r.s1.anchored.miss)); if (a.length >= 7) verdict.s1c = { years: PIN_YEARS, n: a.length, medianAbsMiss: median(a), maxAbsMiss: Math.max(...a), pass: median(a) <= 0.03 && Math.max(...a) <= 0.08 }; }
if (verdict.s1) verdict.s1.pass = verdict.s1.medianAbsMiss <= 0.03 && verdict.s1.maxAbsMiss <= 0.08;
if (verdict.s2) verdict.s2.pass = verdict.s2.within >= verdict.s2.need;
if (verdict.s3) verdict.s3.pass = verdict.s3.close >= verdict.s3.need && verdict.s3.beatNoRise >= verdict.s3.need;
let commit = null; try { commit = execSync('git rev-parse --short HEAD', { cwd: HERE }).toString().trim(); } catch {}
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19) + 'Z';
const dir = outArg > 0 ? process.argv[outArg + 1] : join(HERE, 'results', `${stamp}_${set}_${commit}`);
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'score.json'), JSON.stringify({ set, scoredAt: new Date().toISOString(), floodsim: commit, end: END, verdict, stations: rows }, null, 1));
console.log(JSON.stringify(verdict, null, 1)); console.log('wrote ' + join(dir, 'score.json'));
