# EXP-2026-500: Does the tide sheet stall on a flat street because of the solver, or because the drains swallow it?  (short proposal, T2)

Model / component: FloodSim, 2D surface + SWMM coupling   Owner (thread): "Improve compound flooding under the new standard"   Date: 11 Dec 2026   Status: Proposed
Champion commit: main c605000 (all switches default)   Candidate branch/commit: none (diagnosis only; claude/project-thread-eyuo30)   Flood type: Compound

1. **Question.** At Hamilton Beach (29 Sep 2023, run CI) the tide stood at 1.41 m in the canal 130 m from 102nd St, but the
   street sheet's peak level fell to 1.23 m before reaching the sensor (ground 1.26-1.30 m), so the model read 1.3 in
   against 3.1 in measured. Competing causes: **H2 numerical** (thin-sheet front advance over flat ground too slow or
   lossy), **H1 sink** (street inlets on the synthetic network take the sheet and send it out free off-site outlets,
   FLD-E1), **H3 missing path** (the real sensor floods up its storm drain: NYC DEP MS4 outfall JAM-656, 18 in, into
   Hawtree Basin 84 m away, 4 real catch basins within 50 m; the synthetic network has no outlet that feels the tide).
   This test kills H2 if S1 passes, and kills H1 as the explanation of the drop if S2 does not reproduce it.
2. **Prediction (written before running).** One 1 m strip, canal + 150 m street rising 1.15 to 1.30 m (sensor cell
   1.27 m at 130 m), tide to 1.40 m on a 12.42 h sine, Manning 0.016 (the app's road value), no rain, no infiltration.
   - S1 no drains: the sensor's peak level within 0.02 m of the tide peak (hand reference: friction slope ~3e-5 for the
     fill flow, under 1 cm over 150 m), arriving within 30 min of high water. Mass books under 0.3 %.
   - S2 five street inlets (every 30 m) to a pipe ending at a free off-site outlet (invert -2 m, as the box's
     synthetic network): sensor peak level at least 0.05 m below S1, and the outlet's volume at least the street's
     stored volume in S1. Must not change: canal level within 0.01 m of S1.
   - S3 same inlets, the pipe ending in the canal at a tide-feeling outfall (toStream, tailwater 'local'): the sensor
     wets before the land path reaches it, and its peak level within 0.03 m of S1's.
   Secondary effects to watch: start-up surge in empty pipes under S3 (K12 behaviour); SWMM continuity over 1 %.
3. **Test.** T2, CPU reference solver with the production Coupler and SWMM, `node benchmarks/compound/sheet.mjs`
   (new; references use the terrain and hand formulas only). Bucket: SANDBOX (made-up scene). Repeated at
   n 0.035 (the coarse-cover value) to see if S1's verdict depends on roughness.
4. **Pass line.** H2 is dropped if S1's sensor peak level is within 0.02 m of the tide peak at both n values; H2 stands
   (solver fault, goes to Core with a planted case) if S1 falls more than 0.05 m. H1 stands if S2 drops at least
   0.05 m below S1; dropped if under 0.02 m. Between the bands = inconclusive, say so.
5. **Cost.** CPU only, minutes in the cloud. Cheaper check considered: reading CI's saved inlet volumes near 102nd St
   (needs THE-COW, device offline; asked for next). No GPU. If H1 or H3 stands, the next step is a T0 count of the
   synthetic vs real inlets and outfalls on the 102nd St path (NYC open data, cloud), then a proposal for C at Hamilton
   with real basins and mapped outfalls on water (PR 67 + `shoreOutfalls`), shared with the tidal and ponding owners.

## Result (append only, never edit the lines above)
**11 Dec 2026, branch claude/project-thread-eyuo30 (commit with this text), CPU, 4 runs × ~6.5 min in the cloud.**
`node benchmarks/compound/sheet.mjs --cases <S> --n <n>`; results `benchmarks/compound/results/sheet-run-*.json`;
chart project files `flood-compound/07-exp500-sheet.png`.

| Case | Sensor peak level, m | First wet at sensor, h (HW 4.00) | Level at high water, x = 20 / 80 / 130 m | Out of the outlet, m³ | Books |
|---|---|---|---|---|---|
| S1, n 0.016 | 1.400 | 3.18 | 1.400 / 1.400 / 1.400 | 0 | surface 3e-14 |
| S1, n 0.035 | 1.400 | 3.27 | 1.400 / 1.400 / 1.400 | 0 | surface 6e-14 |
| S2, n 0.016 | 1.338 | 3.30 | 1.360 / 1.236 (inlet cell) / 1.338 | 2,107 (street held 181 in S1) | SWMM −0.38 % |
| S3, n 0.016 | 1.400 | 3.13 | 1.400 / 1.400 / 1.400 | 191 (both ways) | SWMM **−3.44 %** |

- **H2 (solver) dropped:** S1 within 0.0001 m of the tide peak at both roughness values (line: 0.02). A thin sheet
  over a flat 1 m street reaches the far end level with the tide; arrival 10-16 min after the street first wets.
- **H1 (drain sink) stands:** S2 is 0.062 m below S1 (line: 0.05), canal unchanged (1.4000), and the outlet took 11.6×
  the water the street held. The profile shows the shape seen at Hamilton (level falling toward the sensor, dips at
  inlets). Five grates gave 6 cm here; the Hamilton box's synthetic network gave 17 cm over 130 m.
- **S3 passes its level line** (1.400) and wets 3 min earlier than S1; this scene's land path is open, so it cannot
  show a drain-only arrival. Its SWMM book (−3.44 % on ~190 m³) fails the 1 % rule: same family as K7/K14 and the
  sea-level thread's gated sandbox (−15.8 %, EXP-2026-600). Small volumes through a submerged end; cause open.
- **Learned:** the 102nd St shortfall is most likely the synthetic drains taking the tide sheet off the map (FLD-E1
  at street scale), not the solver. The real street has an 18 in city outfall (JAM-656) 84 m away and 4 catch basins
  within 50 m (NYC open data 8rjn-kpsh, 2w2g-fk3i), so with real drains the same pipes would bring the tide in.
- **Next most informative step:** T0 in the cloud: build the real NYC network for the Hamilton box (PR 67 basins +
  mapped outfalls on water, `shoreOutfalls`) and count inlets and outlets on the 102nd St path against the synthetic
  one; then one proposal for C at Hamilton with real drains (shared with the tidal and ponding owners), no GPU before it.
