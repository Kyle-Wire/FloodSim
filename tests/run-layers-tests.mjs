// Map-view result layers (src/layers.js; app/map.js Map view): every peak layer either draws something a person can see
// or says why it has nothing, and the app's own scripts parse (main shipped a duplicate import on 8 Dec 2026 that
// stopped the page loading, and no CPU suite noticed).
// Usage: node tests/run-layers-tests.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { timeRamp, rampColor, GRAIN_RAMP, bankMarkRadius, layerStatus, niceCeil, niceSpan, quantile, fmtMinutes, timeSummary } from '../src/layers.js';
import { BANK_CLASSES } from '../src/banks.js';
import { SCOUR_CLASSES } from '../src/scour.js';

let fails = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); if (!ok) fails++; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lum = (c) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

{ // the app's scripts parse: a module that fails to parse leaves the whole map blank
  const files = ['app', 'src'].flatMap(d => readdirSync(join(root, d)).filter(f => /\.(m?js)$/.test(f)).map(f => join(d, f)));
  const bad = files.filter(f => spawnSync(process.execPath, ['--check', join(root, f)], { encoding: 'utf8' }).status !== 0);
  check(`every app/ and src/ script parses (${files.length})`, !bad.length, bad.join(', '));
  const src = readFileSync(join(root, 'app', 'map.js'), 'utf8'), names = new Map();
  for (const m of src.matchAll(/^import \{([^}]*)\} from '([^']+)';/gm)) for (const n of m[1].split(',').map(x => x.trim().split(/\s+as\s+/).pop()).filter(Boolean)) names.set(n, (names.get(n) ?? 0) + 1);
  const dup = [...names].filter(([, c]) => c > 1).map(([n]) => n);
  check('app/map.js imports each name once', !dup.length, dup.join(', '));
}

// Arrival and duration in seconds, shaped like the saved South Street runs (FloodSim Projects/POC South Street open,
// 30 Nov 2026): 100-yr 1 h arrivals 5–80 min (median 34), 100-yr 24 h arrivals 41–1450 min (5–95 % 446–908).
const spread = (n, lo, hi) => Float32Array.from({ length: n }, (_, k) => 60 * (lo + (hi - lo) * k / (n - 1)));
const OLD_ARRIVAL = { stops: [[0, [120, 20, 60]], [15, [215, 60, 45]], [30, [245, 160, 60]], [60, [250, 225, 130]], [120, [240, 245, 225]]], max: 120 };
const OLD_DURATION = { stops: [[0, [225, 240, 250]], [15, [150, 200, 235]], [45, [70, 130, 200]], [90, [40, 60, 150]], [180, [30, 15, 80]]], max: 180 };
{
  const a24 = spread(500, 41, 1450), r = timeRamp('arrival', a24);
  const early = rampColor(r, 446), late = rampColor(r, 908);
  check('24 h storm: arrival scale spans the run', r.span >= 1000 && r.span <= 2500, `0–${r.span} min, ticks ${r.ticks.join(' · ')}`);
  check('24 h storm: early and late arrivals get different colours', dist(early, late) > 80, `Δ ${dist(early, late).toFixed(0)} (the fixed 2 h scale gave Δ ${dist(rampColor(OLD_ARRIVAL, 446), rampColor(OLD_ARRIVAL, 908)).toFixed(0)})`);
  const r1 = timeRamp('arrival', spread(500, 5, 80));
  check('1 h storm: arrival scale stays short', r1.span <= 100 && dist(rampColor(r1, 20), rampColor(r1, 50)) > 60, `0–${r1.span} min`);
  check('never-flooded cells (NaN) are left out of the scale', timeRamp('arrival', Float32Array.from([NaN, NaN, 600, 1200])).span <= 1500);
  const ends = [...timeRamp('arrival', a24).stops, ...timeRamp('duration', a24).stops].map(s => s[1]);
  check('no arrival or duration colour is near white (shows on a light basemap)', ends.every(c => lum(c) < 0.85), ends.map(c => lum(c).toFixed(2)).join(' '));
  check('old scales had near-white ends (the bug)', lum(OLD_ARRIVAL.stops.at(-1)[1]) > 0.9 && lum(OLD_DURATION.stops[0][1]) > 0.9);
}
{
  const d24 = Float32Array.from([...Array(400).fill(0), ...spread(100, 5, 1425)]), r = timeRamp('duration', d24);
  check('24 h storm: duration scale reaches the long-flooded cells', r.span >= 1000, `0–${r.span} min`);
  check('24 h storm: 5 h and 20 h of flooding look different', dist(rampColor(r, 300), rampColor(r, 1200)) > 80, `Δ ${dist(rampColor(r, 300), rampColor(r, 1200)).toFixed(0)} (fixed 3 h scale: Δ ${dist(rampColor(OLD_DURATION, 300), rampColor(OLD_DURATION, 1200)).toFixed(0)})`);
  const r1 = timeRamp('duration', spread(200, 1, 40));
  check('1 h storm: 5 and 30 min of flooding look different', dist(rampColor(r1, 5), rampColor(r1, 30)) > 60, `0–${r1.span} min, Δ ${dist(rampColor(r1, 5), rampColor(r1, 30)).toFixed(0)}`);
  check('nothing flooded: a default scale, no NaN', Number.isFinite(timeRamp('duration', new Float32Array(10)).span));
}
{
  check('round scale ends', niceSpan(13) === 20 && niceSpan(79.8) === 80 && niceSpan(1440) === 1440 && niceSpan(1449) === 1680 && niceSpan(150) === 240);
  check('niceCeil', niceCeil(0.7) === 1 && niceCeil(13) === 20 && niceCeil(1449) === 2000 && niceCeil(240) === 250 && niceCeil(1) === 1);
  check('quantile skips non-finite and filtered values', quantile(Float32Array.from([NaN, 0, 1, 2, 3]), 1) === 3 && Number.isNaN(quantile(new Float32Array(3), 0.5)));
  check('tick labels in minutes then hours', fmtMinutes(45) === '45 min' && fmtMinutes(120) === '2 h' && fmtMinutes(90 * 60) === '90 h' && fmtMinutes(150) === '2.5 h');
}
{
  const a = timeSummary('arrival', Float32Array.from([NaN, 300, 600, 1200, NaN]), 16), d = timeSummary('duration', Float32Array.from([0, 300, 600, 3600]), 16);
  check('arrival summary line', a === '48 m² got 15 cm deep: the first by 5 min, half by 10 min, 98 % by 20 min after the rain began.', a);
  check('duration summary line', d === '48 m² stayed over 15 cm deep: half of it for 10 min or more, the longest 60 min.', d);
  check('no summary when nothing flooded', timeSummary('arrival', Float32Array.from([NaN, NaN])) === null);
}
{ // grain: a bed a few per cent coarser or finer than the soil must not read as neutral
  const n = rampColor(GRAIN_RAMP, 0), c5 = rampColor(GRAIN_RAMP, 5), f5 = rampColor(GRAIN_RAMP, -5);
  check('grain: 5 % coarser or finer is visibly coloured', dist(n, c5) > 40 && dist(n, f5) > 40 && dist(c5, f5) > 80, `Δ coarse ${dist(n, c5).toFixed(0)}, fine ${dist(n, f5).toFixed(0)}`);
}
{ // banks: drawn as squares, no class colour washes out
  check('bank tops are drawn at least 2 m around their cell', bankMarkRadius(1) === 2 && bankMarkRadius(2) === 1 && bankMarkRadius(4) === 1);
  check('every bank class colour shows on a light basemap', BANK_CLASSES.every(c => lum(c.color) < 0.85), BANK_CLASSES.map(c => lum(c.color).toFixed(2)).join(' '));
  check('scour classes distinct', SCOUR_CLASSES.every((c, i) => i === 0 || dist(c.color, SCOUR_CLASSES[i - 1].color) > 40));
}
{ // a layer with nothing to draw says why, and how to get it
  const base = { run: true, sedOn: false, sed: false, sub: false, texture: true, bankOn: true, banks: 10, collapseMapped: true, scour: true, shown: 50 };
  const S = (o) => layerStatus({ ...base, ...o });
  check('bed with sediment off: says to tick it', /Tick “Sediment transport/.test(S({ view: 'bed' })));
  check('grain with sediment off: says to tick it', /Tick “Sediment transport/.test(S({ view: 'grain' })));
  check('bed with sediment on but subgrid: says to pick the standard solver', /standard solver/.test(S({ view: 'bed', sedOn: true, sub: true })));
  check('bed with sediment run and moved: no note', S({ view: 'bed', sedOn: true, sed: true }) === null);
  check('bed ran but nothing moved: says so', /no cell’s bed moved/.test(S({ view: 'bed', sedOn: true, sed: true, shown: 0 })));
  check('banks off: says to tick it', /Tick “Bank collapse/.test(S({ view: 'banks', bankOn: false })));
  check('banks with subgrid: standard solver', /standard solver/.test(S({ view: 'banks', sub: true })));
  check('no banks in the area: says there is no river bank', /nothing to rate/.test(S({ view: 'banks', banks: 0 })));
  check('banks found: no note', S({ view: 'banks' }) === null);
  check('collapse: none mapped / none wetted', /maps no collapsible/.test(S({ view: 'collapse', collapseMapped: false })) && /did not pond/.test(S({ view: 'collapse', shown: 0 })));
  check('arrival with nothing 15 cm deep: says so', /15 cm/.test(S({ view: 'arrival', shown: 0 })) && S({ view: 'arrival' }) === null);
  check('no run yet: says to run', /Run a storm/.test(S({ view: 'scour', run: false })));
  check('depth view never shows a note', S({ view: 'depth', shown: 0 }) === null);
}

console.log(fails ? `\n${fails} FAILED` : '\nall passed');
process.exit(fails ? 1 : 0);
