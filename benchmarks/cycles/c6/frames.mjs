// FloodSim/EXP-2026-123: the missing-frames rule tied to the read windows (registered in
// experiments/proposed/EXP-2026-123-read-window-frames-rule.md, commit 68f535e, before any run it judges).
// Replaces the whole-run "largest gap <= 3 x median" frames trigger (c3/exp107/p3tools.mjs, c5/exp12x/check.mjs) for river
// steady-step runs from EXP-2026-124 on. Written fresh for this repo; no level is read here.
//   R1 read windows: per step, the last 20 min (two STEADY_MIN windows of rt2/score.mjs): >= 5 readings in the last 10 min and
//      no interval overlapping the 20 min window longer than 3 x the median spacing.
//   R2 recorder health: >= 10 readings; no interval anywhere over 1800 s of model time; missing time (sum of interval - 3 x median
//      where positive) at most 5 % of the simulated time.
// The first interval (t = 0 to the first reading) is the start-up: recorded, not judged (as since EXP-120).

export const RULE = { windowMin: 20, readMin: 10, readMinSamples: 5, gapFactor: 3, holeMaxS: 1800, missingMaxShare: 0.05, minReadings: 10 };

const median = (a) => { const v = [...a].sort((x, y) => x - y); return v.length ? (v.length % 2 ? v[v.length >> 1] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2) : NaN; };

/**
 * @param {number[]} ts  reading times in seconds of model time from the start of the steps (ascending)
 * @param {{t1:number}[]} windows  each step's end time (s), as src/steady.js stepWindows
 * @param {number} [simS]  simulated time (s); defaults to the last window's end
 */
export function framesRule(ts, windows, simS, rule = RULE) {
  const iv = ts.slice(1).map((t, i) => ({ fromS: ts[i], toS: t, gapS: t - ts[i] }));
  const judged = iv.slice(1), m = median(judged.map(d => d.gapS)), lim = rule.gapFactor * m;
  const sim = Number.isFinite(simS) ? simS : (windows.at(-1)?.t1 ?? ts.at(-1));
  const steps = windows.map((w, i) => {
    const a = w.t1 - rule.windowMin * 60, r0 = w.t1 - rule.readMin * 60;
    const read = ts.filter(t => t > r0 - 1 && t <= w.t1 + 1).length;
    const bad = judged.filter(d => d.toS > a && d.fromS < w.t1 && d.gapS > lim);
    return { step: i + 1, fromS: a, toS: w.t1, readingsLast10: read, gapsOver: bad.length, ok: read >= rule.readMinSamples && bad.length === 0 };
  });
  const maxGap = judged.length ? Math.max(...judged.map(d => d.gapS)) : NaN;
  const missingS = judged.reduce((s, d) => s + Math.max(0, d.gapS - lim), 0);
  const r2 = { readings: ts.length, maxGapS: maxGap, missingS, missingShare: missingS / sim,
    ok: ts.length >= rule.minReadings && Number.isFinite(m) && maxGap <= rule.holeMaxS && missingS / sim <= rule.missingMaxShare };
  const gaps = judged.filter(d => d.gapS > lim).map(d => ({ ...d, inReadWindow: steps.some(s => d.toS > s.fromS && d.fromS < s.toS) }));
  const why = [];
  for (const s of steps) if (!s.ok) why.push(`R1 step ${s.step}: ${s.readingsLast10} readings in the last 10 min, ${s.gapsOver} interval(s) over ${lim} s in the last 20 min`);
  if (!r2.ok) why.push(`R2: ${ts.length} readings, largest interval ${maxGap} s (cap ${rule.holeMaxS}), missing ${(100 * r2.missingShare).toFixed(2)} % (cap ${100 * rule.missingMaxShare} %)`);
  return { rule: 'EXP-2026-123', medianSpacingS: m, firstIntervalS: iv[0]?.gapS ?? null, r1: steps, r2, gaps, ok: why.length === 0, why };
}

/** The old whole-run rule, for the equivalence check only. */
export function oldFramesRule(ts) {
  const d = ts.slice(1).map((t, i) => t - ts[i]).slice(1), m = median(d), mx = d.length ? Math.max(...d) : NaN;
  return { ok: ts.length > 10 && mx <= 3 * m, medianSpacingS: m, maxGapS: mx };
}
