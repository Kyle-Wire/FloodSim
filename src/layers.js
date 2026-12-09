// Map-view result layers (app/map.js, Map view): the colour scales that follow the run, and the plain-words reason a
// layer has nothing to draw. Pure functions, no DOM, so tests/run-layers-tests.mjs can check every layer offline.
//
// Why this exists (9 Dec 2026, Kyle: "I can't really ever tell if duration is working, arrival is working ... banks and
// grain do not"): the Arrival scale stopped at 2 h and the Duration scale at 3 h, so a 24 h storm painted every cell
// one near-white colour; Bed and Grain draw only with sediment transport on (off by default) and said nothing when it
// was off; Banks drew single pale-yellow cells at a third opacity; and Grain's ±10 % band was near white.

/** Colour at value v on a ramp { stops: [[value, [r, g, b]], ...] } (linear between stops, clamped at the ends). */
export function rampColor(r, v) {
  const st = r.stops; if (v >= st[st.length - 1][0]) return st[st.length - 1][1];
  for (let i = 1; i < st.length; i++) if (v < st[i][0]) { const [a, ca] = st[i - 1], [b, cb] = st[i], t = (v - a) / (b - a); return [0, 1, 2].map(c => ca[c] + t * (cb[c] - ca[c])); }
  return st[0][1];
}
/** A number rounded up to 1, 2, 2.5 or 5 × a power of ten (a scale's end). */
export function niceCeil(x) {
  if (!(x > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(x)), m = x / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
}
/** The q-quantile (0–1) of the finite values in `a` that pass `keep(v)`, or NaN if there are none. Sampled above 200k. */
export function quantile(a, q, keep = (v) => v > 0) {
  const n = a.length, step = Math.max(1, Math.floor(n / 200000)), v = [];
  for (let k = 0; k < n; k += step) { const x = a[k]; if (Number.isFinite(x) && keep(x)) v.push(x); }
  if (!v.length) return NaN;
  v.sort((x, y) => x - y);
  return v[Math.min(v.length - 1, Math.max(0, Math.round(q * (v.length - 1))))];
}

// Arrival: early is the urgent end (dark red), late runs through amber and green to blue; no end is near white, so the
// latest water still shows on a light basemap. Duration: short is gold, long is deep purple, also never near white.
const ARRIVAL_COLORS = [[120, 20, 60], [215, 60, 45], [245, 160, 60], [130, 190, 110], [40, 110, 170]];
const DURATION_COLORS = [[250, 215, 110], [130, 200, 170], [60, 130, 195], [65, 55, 155], [40, 10, 75]];

/** A scale end in minutes whose quarters are round: 20, 40, 60, 80, 100, 120 min, then 4, 6, 8, 12, 16, 20, 24 ... 96 h. */
const SPANS = [20, 40, 60, 80, 100, 120, ...[4, 6, 8, 12, 16, 20, 24, 28, 32, 36, 40, 48, 60, 72, 96].map(h => h * 60)];
export const niceSpan = (min) => SPANS.find(s => s >= min) ?? niceCeil(min);
/** Minutes as a tick label: "45 min", "2 h", "1.5 h", "24 h". */
export function fmtMinutes(m) {
  if (m < 120) return `${Math.round(m)} min`;
  const h = m / 60; return `${Number.isInteger(h) ? h : h.toFixed(1)} h`;
}

/**
 * A colour scale for Arrival or Duration that spans this run: 0 to the 98th percentile of the cells that reached 15 cm
 * (rounded up to a round number), so a 24 h storm spreads over the colours as a 1 h storm does.
 * kind 'arrival' | 'duration'; seconds = per-cell values in seconds (arrival NaN = never; duration 0 = never).
 * → { stops [[min, rgb]...], max (min), unit 'min', ticks [labels], span (min) } in the RAMPS form app/map.js draws.
 */
export function timeRamp(kind, seconds) {
  const p98 = quantile(seconds, 0.98, kind === 'arrival' ? (v) => v >= 0 : (v) => v > 0) / 60;
  const span = niceSpan(Number.isFinite(p98) ? p98 : 60);
  const cols = kind === 'arrival' ? ARRIVAL_COLORS : DURATION_COLORS;
  const stops = cols.map((c, i) => [span * i / (cols.length - 1), c]);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => f === 0 ? '0' : fmtMinutes(span * f));
  return { stops, max: span, unit: '', ticks, span, lastPlus: true };
}

/** One line that proves Arrival or Duration has data: how many cells, and when / how long. seconds as timeRamp takes. */
export function timeSummary(kind, seconds, cellArea = 1) {
  const keep = kind === 'arrival' ? (v) => v >= 0 : (v) => v > 0;
  let n = 0; for (let k = 0; k < seconds.length; k++) if (Number.isFinite(seconds[k]) && keep(seconds[k])) n++;
  if (!n) return null;
  const q = (p) => fmtMinutes(quantile(seconds, p, keep) / 60), area = n * cellArea;
  const where = area >= 1e4 ? `${(area / 1e4).toFixed(area >= 1e5 ? 0 : 1)} ha` : `${Math.round(area).toLocaleString('en-US')} m²`;
  return kind === 'arrival' ? `${where} got 15 cm deep: the first by ${q(0)}, half by ${q(0.5)}, 98 % by ${q(0.98)} after the rain began.`
    : `${where} stayed over 15 cm deep: half of it for ${q(0.5)} or more, the longest ${q(1)}.`;
}
/** Grain: bed surface grain size against the soil's own, in %. The band within ±2 % is neutral; ±2–50 % is coloured. */
export const GRAIN_RAMP = {
  stops: [[-50, [30, 70, 160]], [-15, [90, 150, 215]], [-2, [175, 205, 235]], [0, [225, 225, 220]], [2, [230, 195, 140]], [15, [190, 120, 50]], [50, [110, 55, 20]]],
  min: -50, max: 50, unit: '%', ticks: [-50, -25, 0, 25, 50],
};

/** Bank tops are one solver cell wide: drawn as a square this many fine (1 m) pixels around the cell so they show. */
export const bankMarkRadius = (dx) => Math.max(1, Math.round(2 / dx));

/**
 * Why a result layer has nothing to draw, in plain words, or null if it has data.
 * f = { view, sedOn, sed, sub (subgrid solver), texture (soil texture mapped), bankOn, banks (bank cells found), bankNote,
 *       collapseMapped (collapsible soil classes exist), collapseShown (cells drawn), scour (scour data), shown (cells
 *       this view drew), run (a run exists) }
 */
export function layerStatus(f) {
  const v = f.view;
  if (!f.run) return 'Run a storm to see this layer.';
  if (v === 'bed' || v === 'grain') {
    if (!f.sed) {
      if (f.sedOn && f.sub) return 'Sediment transport needs the standard solver: pick a 1–4 m cell size (not the subgrid speed or screening modes) and run again.';
      if (f.sedOn) return 'Sediment transport could not run here (this GPU lacks the storage buffers, or the soil survey has no texture for this area).';
      return `${v === 'bed' ? 'Bed change' : 'Grain size'} comes from sediment transport, which is off. Tick “Sediment transport and bed change” under Storm → Sediment, debris flows and banks, then run again.`;
    }
    if (!f.shown) return v === 'bed' ? 'Sediment transport ran, but no cell’s bed moved 1 mm or more: the flow stayed below what the ground resists.' : 'Sediment transport ran, but no bed moved 1 mm or more, so no grain size changed.';
    return null;
  }
  if (v === 'banks') {
    if (!f.bankOn) return 'Bank collapse is off. Tick “Bank collapse probability” under Storm → Sediment, debris flows and banks, then run again.';
    if (f.sub) return 'Bank stability needs the standard solver: pick a 1–4 m cell size (not the subgrid modes) and run again.';
    if (!f.texture) return 'Bank stability needs the soil survey’s texture, which this area does not have.';
    if (!f.banks) return f.bankNote || 'No river, stream or lake banks of 0.5 m or more within 20 m of open water in this area, so there is nothing to rate.';
    return null;
  }
  if (v === 'collapse') {
    if (!f.collapseMapped) return 'The soil survey maps no collapsible soils (loess, fan or eolian deposits) in this area.';
    if (!f.shown) return 'Collapsible soils are mapped here, but the flood did not pond or soak 5 cm into any of them.';
    return null;
  }
  if (v === 'scour') {
    if (!f.scour) return 'Scour needs the soil survey’s critical shear, which this area does not have.';
    if (!f.shown) return 'No wet ground was scoured: the flow stayed below what the ground resists everywhere.';
    return null;
  }
  if (v === 'duration' || v === 'arrival') return f.shown ? null : 'No cell got 15 cm deep yet, so there is no flood duration or arrival to show.';
  return null;
}
