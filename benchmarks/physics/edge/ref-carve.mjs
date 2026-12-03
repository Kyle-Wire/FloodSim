// Edge sandbox B18: hand answers for FloodSim's estimated bathymetry (configuration B) on the B5 valley. No import
// from src/: the carve's rule is restated here from src/bathymetry.js's header (Bieger 2015 nationwide curve;
// centre depth 1.5 × mean depth less the bank height above the flat water; a parabola across the flat water band).
//   node benchmarks/physics/edge/ref-carve.mjs
import { V, section, normalDepth } from './ref.mjs';

export const AREA_KM2 = 344;                       // the drainage area at which BED-1's scaled width is the valley's 40 m
export const BED1 = { rW: 1.896, rD: 2.033 };      // bed/results.json, median over 91 gauges
export const bieger = (A, s = { rW: 1, rD: 1 }) => ({ W: s.rW * 2.70 * A ** 0.352, D: s.rD * 0.30 * A ** 0.213 });

/** The B5 section (flat water 1 m below the banks, 2 m of channel hidden) with a parabolic carve of centre depth dc. */
export function carvedSection(dc, nFp = 0.06) {
  return section({ nFp, fill: 2 }).map((s, k, all) => {
    const y = -(V.b / 2 + V.fp) + 0.5 + k;
    if (Math.abs(y) > V.b / 2) return s;
    const d = dc * (1 - (2 * Math.abs(y) / V.b) ** 2);
    return { ...s, z: Math.max(0, s.z - d) };     // never below the true bed (the carve can over-dig; it does not here)
  });
}

export function answers(bank = 1.0) {
  const out = {};
  for (const [id, s] of [['B18a_bieger', { rW: 1, rD: 1 }], ['B18b_bed1_scaled', BED1]]) {
    const { W, D } = bieger(AREA_KM2, s), dc = Math.min(1.5 * D, Math.max(0.3, 1.5 * D - bank));
    out[id] = { W: +W.toFixed(2), D: +D.toFixed(3), dc: +dc.toFixed(3), normal_depth: +normalDepth(carvedSection(dc)).toFixed(3) };
  }
  out.B1_true_channel = +normalDepth(section({ nFp: 0.06 })).toFixed(3);
  out.B5_no_carve = +normalDepth(section({ nFp: 0.06, fill: 2 })).toFixed(3);
  for (const k of ['B18a_bieger', 'B18b_bed1_scaled']) out[k].share_of_B5_bias_closed = +((out.B5_no_carve - out[k].normal_depth) / (out.B5_no_carve - out.B1_true_channel)).toFixed(2);
  return out;
}
if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) console.log(JSON.stringify({ bank_1_0: answers(1.0), bank_1_15: answers(1.15) }, null, 1));
