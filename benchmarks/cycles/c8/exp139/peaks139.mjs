// FloodSim/EXP-2026-139 stage 1 (T1, CPU, no solver, no model level compared with anything): EXP-2026-118's annual-peak route
// (c5/screen/peakref.mjs, via c8/exp137/peaks137.mjs, copied; only the gauge list, the input screen file and the output names
// changed) on the 5 nearby TEST gauges (vd-river-ne) that failed EXP-137 A2's screen (b) only on "fewer than 3 direct
// measurements at or above Q2/2": Mantua 01475001, Pequannock 01382385, Rockaway 01379845, Red Clay 01480015, Manasquan 01408029.
// Peaks with 0.5 <= Q/Q2 <= 2 since water year 1990 (no qualifier on flow or stage, with a stage) join the direct ones; >= 3 goes on
// to (c) structures and (d) P1 exactly as EXP-117 (screen.mjs structuresAndP1). No A5 option: every qualifier drops a peak.
// Writes peaks-139.json (stages kept only there) and peaks-139.md (no stage values).
//   node benchmarks/cycles/c8/exp139/peaks139.mjs [--log <live log>]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pathToFileURL } from 'node:url';
const SCREEN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'c5', 'screen', 'screen.mjs');
const { get, all, API, FT, tmp, structuresAndP1 } = await import(pathToFileURL(SCREEN).href);
const LIST = JSON.parse(fs.readFileSync(path.resolve(path.dirname(SCREEN), '..', 'inventory', 'gauges.json'), 'utf8')).gauges;

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), li = argv.indexOf('--log'), LIVE = li >= 0 ? argv[li + 1] : null;
const say = (s) => { console.log(s); if (LIVE) fs.appendFileSync(LIVE, `${new Date().toISOString().slice(0, 19)}Z  ${s}\n`); };
const IDS = ['01475001', '01382385', '01379845', '01480015', '01408029'];
// A5 (Kyle's word, written first): --a5 treats a flow qualifier that is ONLY regulation (UNKNOWNREGULATION) as no qualifier; the
// flag is kept in reg_00060. ESTIMATED and every other flag still drop the peak. Writes peaks-a5.json/md (RT_PEAKREF for the build).
const A5 = false, TAG = '139', REG = new Set(['UNKNOWNREGULATION']);
const regOnly = (q) => Array.isArray(q) && q.length > 0 && q.every(x => REG.has(x));
const SINCE = 1990, BAND = [0.5, 2], NOTE = 'scatter rule not applied to peaks (their flows come from the rating); P1 plan sized from direct measurements only (planSite unchanged)';
const prev = JSON.parse(fs.readFileSync(path.join(here, '..', 'exp137', 'screen-a2.json'), 'utf8')).sites;   // EXP-137 A2's screen: Q2 and the direct count

const out = { experiment: 'FloodSim/EXP-2026-139 stage 1 (EXP-2026-118 route)', made: new Date().toISOString(), ids: IDS, since: SINCE, band: BAND, note: NOTE, sites: [] };
const save = () => fs.writeFileSync(path.join(here, 'peaks-' + TAG + '.json'), JSON.stringify(out, null, 1));
say(`EXP-2026-139 stage 1 (EXP-118 peaks route): ${IDS.length} gauges: ${IDS.join(' ')}`);
for (const [i, id] of IDS.entries()) {
  const tag = `[${i + 1}/${IDS.length}] ${id}`, uid = 'USGS-' + id, r = LIST.find(x => x.usgsId === id), p117 = prev.find(x => x.id === id);
  const e = { id, name: r.name, state: r.state, region: r.region, kmToRegion: r.km_to_region, stage: null, reached: null, reason: null, note: NOTE };
  out.sites.push(e);
  const stop = (stage, reason, deferred = false) => { e.stage = stage; e.reason = reason; e.deferred = deferred; say(`${tag} ${deferred ? 'deferred' : 'failed'} (${stage}): ${reason}`); save(); };
  try {
    const loc = await get(`${API}/monitoring-locations/items/${uid}?f=json`);
    const s = { ...loc.properties, lon: loc.geometry?.coordinates?.[0], lat: loc.geometry?.coordinates?.[1] }, datum = s.altitude * FT;   // true drainage area (A3's waiver applied to screen (a) only)
    const q2Cfs = p117.screen.q2Cfs, direct = p117.screen.aboveHalfQ2;
    // the peaks, as peaks.py: both parameters, joined on the peak time (water year when there is none)
    const rows = new Map();
    for (const pc of ['00060', '00065']) for (const f of await all(`${API}/peaks/items?monitoring_location_id=${uid}&parameter_code=${pc}&limit=1000&f=json`)) {
      const p = f.properties, wy = +(p.water_year ?? 0); if (wy < SINCE) continue;
      const k = p.time ?? String(wy), v = rows.get(k) ?? { water_year: wy, time: p.time }; rows.set(k, v);
      v[pc === '00060' ? 'q' : 'gh'] = p.value; v['qual_' + pc] = p.peak_discharge_code ?? p.peak_gage_height_code ?? p.qualifier ?? null;
    }
    const peaks = [...rows.values()].sort((a, b) => String(a.time).localeCompare(String(b.time))).map(v => {
      const qCfs = v.q == null || v.q === '' ? null : +v.q, gh = v.gh == null || v.gh === '' ? null : +v.gh * FT;
      return { time: v.time, water_year: v.water_year, q_cfs: qCfs, q_over_q2: qCfs == null ? null : +(qCfs / q2Cfs).toFixed(3), gh_m: gh, stage_navd88: gh == null ? null : +(gh + datum).toFixed(3), qual_00060: v.qual_00060 ?? null, qual_00065: v.qual_00065 ?? null };
    });
    if (A5) for (const p of peaks) if (regOnly(p.qual_00060)) { p.reg_00060 = p.qual_00060; p.qual_00060 = null; }
    const clean = peaks.filter(p => p.qual_00060 == null && p.qual_00065 == null && p.q_cfs > 0 && p.gh_m != null);
    const inBand = clean.filter(p => p.q_over_q2 >= BAND[0] && p.q_over_q2 <= BAND[1]);
    e.peaks = { q2Cfs, datumM: +datum.toFixed(3), all: peaks.length, qualified: peaks.filter(p => p.qual_00060 != null || p.qual_00065 != null).length, noStageOrFlow: peaks.filter(p => p.qual_00060 == null && p.qual_00065 == null && !(p.q_cfs > 0 && p.gh_m != null)).length,
      clean: clean.length, inBand: inBand.length, above2: clean.filter(p => p.q_over_q2 > BAND[1]).length, rows: peaks };
    e.directAtOrAboveHalfQ2 = direct; e.highFlowPoints = inBand.length + direct;
    if (!(e.highFlowPoints >= 3)) { stop('peaks', `${e.highFlowPoints} high-flow points (${inBand.length} peaks + ${direct} direct; 3 needed)`); continue; }
    e.reached = 'peaks'; say(`${tag} passed (peaks): ${inBand.length} peaks at 0.5-2 x Q2 + ${direct} direct = ${e.highFlowPoints} high-flow points`);
    if (await structuresAndP1(e, r, s, q2Cfs, tag, stop, say, 'EXP-2026-139 (in memory, TEST)')) save();
  } catch (err) { stop(e.reached === 'peaks' ? 'c' : e.reached === 'c' ? 'd' : 'peaks', 'error: ' + String(err.message ?? err).slice(0, 300)); }
}
const ORDER = ['peaks', 'c', 'd'], n = (k) => out.sites.filter(s => ORDER.indexOf(s.reached) >= ORDER.indexOf(k)).length;
out.counts = { ids: IDS.length, highFlow3: n('peaks'), c: n('c'), d: n('d'), deferred: out.sites.filter(s => s.deferred).map(s => s.id) };
save();
fs.writeFileSync(path.join(here, 'peaks-' + TAG + '.md'), `# EXP-2026-139 stage 1: EXP-2026-118's annual-peak route on 5 nearby TEST gauges (plan only, not scored; no model level compared with anything)

Made ${out.made} by \`peaks139.mjs\` (peakref.mjs copied; only the gauges, inputs and outputs changed). USGS annual peaks since water year ${SINCE}, no qualifier on flow or stage, with a stage; counted at ${BAND[0]}-${BAND[1]} x Q2 (Q2 as EXP-117).
High-flow points = those peaks + the EXP-117 direct measurements at or above Q2/2. Then (c) structures and (d) RT-3 P1 exactly as EXP-117.
**The reference-scatter rule is not applied to peaks** (their flows come from the rating). The P1 plan is planSite unchanged, so it is sized and stepped from the direct measurements only.

Counts: >= 3 high-flow points ${out.counts.highFlow3}, (c) ${out.counts.c}, (d) ${out.counts.d}. Deferred: ${out.counts.deferred.length ? out.counts.deferred.join(', ') : 'none'}.

| id | name | peaks counted | high-flow points | last stage passed | reason | P1 cells | GPU estimate (h) |
|---|---|---|---|---|---|---|---|
${out.sites.map(s => `| ${s.id} | ${s.name} | ${s.peaks?.inBand ?? '–'} of ${s.peaks?.clean ?? '–'} | ${s.highFlowPoints ?? '–'} | ${s.reached ?? '–'} | ${s.stage === 'passed' ? 'passed P1' : (s.deferred ? '' : `fails (${s.stage}): `) + s.reason} | ${s.p1 ? (s.p1.boxCells / 1e6).toFixed(1) + ' M' : '–'} | ${s.p1?.pass ? `${s.p1.gpuH.est} (${s.p1.gpuH.lo}-${s.p1.gpuH.hi})` : '–'} |`).join('\n')}
`);
say(`counts: >=3 high-flow points ${out.counts.highFlow3}, (c) ${out.counts.c}, (d) ${out.counts.d}; deferred ${out.counts.deferred.join(' ') || 'none'}`);
fs.rmSync(tmp, { recursive: true, force: true });
