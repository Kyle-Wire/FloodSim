# Flood cycle 2: fast loop 1 (written 8 Dec 2026 ~18:45 UTC, before any cycle 2 run)

Project rule 10 (two-speed testing): fixes behind off switches, scored in hours on a small fixed DEV set, a one-line pass
rule written before scoring. Spent DEV data only (the 23 RT-3 intermediate sites).

## What the triage found (gridzip-lab Protocol 29, `physics/flood_triage_c2.py`, 8 Dec)
- Across the 23 DEV sites, error (model − measured, high flows) ranks with the **bed deficit**, the model's lowest bed at
  the gauge minus the lowest level USGS ever measured there: Spearman ρ 0.74 (p 5e-5). Where the measured river ran below
  the model's bed, the model reads high. The compressor names `bed_deficit` (null p 0.02, sign in 5 of 5 state folds;
  inclusion 0.57, under the 0.8 lead line, n = 23). The ungauged terms (flight-day depth ρ 0.42, bridge ρ 0.52, bankfull
  depth, slope, overbank) don't beat the null on their own at n = 23.
- Bridge sites have the larger deficits (NH 0.72, VA 1.42, KY 0.77, MN 0.45, NE 0.42 m), so the bridge lead (B1/H5) and
  the hidden-channel lead look like one mechanism: the bed at the gauge is too high.
- BED3-A1's "a correct bed barely moves the level" was a tool fault (the flatWater carve was a thin trench holding 11-14 %
  of the measured channel; riverbed thread, 8 Dec), so it is not evidence against the bed.
- c1's F1b carved the bankfull section (BED-1 W·D) and set two Colorado rivers 0.8-1.0 m low. The lidar hides only the
  water it was flown over, which is a low flow, not bankfull.

## Fixes (each off by default; off = bit-identical; tests in `tests/run-bathymetry-tests.mjs`)
- **G1 flight-day hidden channel** (`steadyTest.bedFlight = r`, with `q2PerKm2` and `bedStem`): BED-3 width and mean depth
  at r × Q2 (r = 0.1 here; the flight's own flow is not known), carved section by section on every mapped line (c1's
  `sectionCarve`: it carves W·D minus what the lidar already shows, so where the lidar sees the channel it carves little).
  The flattened-surface carve (bankfull less bank height) is dropped.
- **G2 bridge scour** (`steadyTest.bridgeScour = k`): extra depth k × BED-3 bankfull depth under each road or rail bridge
  crossing the stem and for half a width either side, decaying as exp(−x / 2W) to 4 W downstream. k = 0.5. Untested
  physics (lead H5); a fast-loop switch, not a design rule.
- **T1 stem-order fix** in `benchmarks/rating/check-sites.mjs` (`benchmarks/rating/stem.mjs`, tests/run-stem-tests.mjs):
  a tool fix, not scored here.
- F3 (bridge form loss), F6 and F7 from cycle 1 stay available and off; not in this loop.

## DEV set (`fast/sites.json`)
10 sites: CO 09143000, SD 06402430, AL 0242354750, MN 05063398*, WV 03202750*, PA 01452000, NY 04276842,
NH 010965852*, TN 03431060*, CA 10265150 (* road bridge just above the gauge). 5 read high, 2 near zero, 3 low. VA and
KY are left out as the longest runs, RI as a likely structure that the riverbed thread is running.

## Runs (THE-COW GPU, after the riverbed A2 queue; `fast/run.sh`, SPARC Live `Flood--c2-fast.log`)
G1 at all 10, `main` at CO (reproduces RT-3 A?), G12 (G1 + G2) at the 4 bridge sites: 15 jobs.

## Pass rule (one line each, fixed now)
- **G1 is kept** if, over the scored DEV sites, median |error| falls by ≥ 0.10 m from RT-3 A and no site's |error| grows by
  more than 0.30 m.
- **G2 is kept** if, over the 4 bridge sites, G12's median |error| is ≥ 0.10 m below G1's and no bridge site grows by more
  than 0.30 m.
- `main` at CO must match RT-3 A within 0.05 m, or the A baselines are rerun before any call.
- A kept fix goes to the intermediate exam (a modest held-out set) only when it clearly wins; otherwise the next fast loop.

## Amendment P1 (8 Dec ~18:50 UTC, before any run): the probe
Kyle asked for quick signal tests, not a 15-job queue. Fast loop 1 starts as a **G1 probe**: G1 only, at 4 short sites
(CO 09143000 and SD 06402430 read low; WV 03202750 has a bridge and reads high; NY 04276842 reads high with a deficit).
That is about 1.5 h of GPU (RT-3 wall times 812 + 609 + 1289 + 1730 s, plus carve overhead). The riverbed thread
cancelled the rest of its A2 queue (a tool fault) so the probe runs now. The G1 rule above applies unchanged over these
4 sites. A signal (median gain ≥ 0.10 m, no site worse by > 0.30 m) widens the test to the other 6 sites and G2. No signal
means rethinking G1 (the flight ratio, or carving only where the lidar is hydro-flattened) before spending more GPU.
`main` is not rerun: the off switches are tested bit-identical.

## Probe result (8 Dec 21:05 UTC): G1 DROP
| Site | RT-3 A | G1 | change | bed deficit |
|---|---|---|---|---|
| CO 09143000 | −0.29 | −0.29 | 0.00 | −1.60 |
| SD 06402430 | −0.37 | −0.36 | +0.01 | −0.85 |
| WV 03202750 (bridge) | +1.22 | +1.10 | −0.12 | +0.14 |
| NY 04276842 | +1.57 | +1.19 | −0.38 | +0.39 |

Median |error| fell from 0.792 to 0.731 m (gain 0.061 m, needed 0.10), and no site got worse: **DROP** by the rule.
- The flight-day carve does no harm where the lidar already shows the channel (CO and SD moved ≤ 1 cm; centre depth
  0.13-0.19 m), so c1 F1b's over-carve did not return.
- At the high readers it lowered the level by about the bed deficit (NY −0.38 vs 0.39; WV −0.12 vs 0.14). The bed was
  too high there, but only by that much, and about 1.1-1.2 m of high reading remains. That part is not the bed.
- The first WV run lost NLCD land cover (mrlc.gov 500) and used urban defaults. It halved WV's error as an artifact and
  was discarded (kept on THE-COW as runs/nlcd-fault.*). The table uses the clean re-run, 2026-12-08_160455.
- NY ran about 3× slower with G1 (the deeper channel means smaller time steps).
- Next: the compressor on the residual after G1 (roughness, downstream control, gauge datum), on CPU, before any GPU.
  G2 is not run.
Chart: `fast/results/20261208_210537/fast-errors.png`.

## Amendment P2 (8 Dec ~21:40 UTC, before any run): G3 channel roughness probe
What is left after G1 (about 1.1-1.2 m high at WV and NY) tracks runoff per km² (ρ +0.44) and inversely the flow share
(ρ −0.41), and the accidental WV run without NLCD (urban n 0.045 everywhere) moved WV by about 0.6 m. Lead: the
channel cells sit under 30 m forest or wetland NLCD pixels and get n 0.10-0.12, about three times a channel's n.
- **G3** (`steadyTest.channelN: 'bankfull'`, off by default): a footprint of the BED-3 bankfull width along the NHD
  stem and side lines (sectionCarve with depth 1e-6 m, nothing carved) gets n 0.035 (`channelNValue`) wherever the
  land cover gave more. No carve: G3 alone is RT-3 configuration A plus the channel n.
- Probe: G3 alone at the same 4 sites (CO, SD, WV, NY), `PROBE=1 VARIANT=G3`. About 1.2 h of GPU.
- **Pass line (one line):** KEEP if median |error| over the 4 sites falls ≥ 0.10 m vs RT-3 A and no site grows > 0.30 m.
- Prediction before the run: WV and NY fall 0.3-0.8 m; CO and SD (already low) fall 0.1-0.3 m, which is the risk.
  A KEEP widens to the other 6 DEV sites; G1+G3 together is the next probe either way only if G3 alone shows a signal.

## Probe P2 result (8 Dec 23:16 UTC): G3 KEEP
| Site | RT-3 A | G1 | G3 | channel cells | land-cover n there |
|---|---|---|---|---|---|
| CO 09143000 | −0.29 | −0.29 | −0.29 | 27,992 | 0.117 |
| SD 06402430 | −0.37 | −0.36 | −0.34 | 14,445 | 0.070 |
| WV 03202750 (bridge) | +1.22 | +1.10 | +0.60 | 97,799 | 0.107 |
| NY 04276842 | +1.57 | +1.19 | +1.12 | 57,513 | 0.100 |

report.mjs: "G3: KEEP — median |error| 0.792 → 0.471 m over 4 sites (gain 0.322, needs ≥ 0.10), worst site growth 0 m".
Median signed error +0.46 (A) → +0.41 (G1) → +0.16 (G3). All 4 runs loaded NLCD (no "unavailable" line).
- The channel cells really were under forest/brush n (mean 0.10-0.12 at 3 of 4 sites). Smoothing them lowered WV 0.6 m,
  close to the 0.6 m the NLCD-outage accident showed. CO and SD (low readers) did not move down: no harm.
- NY moved only 0.45 m vs A (0.07 m beyond G1): about 1.1 m high remains there, cause still unknown.
- Caveat: 4 sites, the gain leans on WV. A signal, not proof. G3 runs are slower (NY 3805 s vs 2201 s with G1).
- Next (pre-registered in P2): G3 at the other 6 DEV sites, same pass line over all 10; then G1+G3 together.
Run folder on THE-COW: fast/results/20261208_231628 (README.md, fast.json); chart `fast-errors-A-G1-G3.png` here.

## G3 widened to all 10 DEV sites (9 Dec 03:52 UTC, Kyle's go 00:14Z): KEEP, marginally
| Site | RT-3 A | G3 | land-cover n on channel |
|---|---|---|---|
| CO 09143000 | −0.29 | −0.29 | 0.117 |
| SD 06402430 | −0.37 | −0.34 | 0.070 |
| AL 0242354750 | +0.51 | −0.12 | 0.076 |
| MN 05063398 * | +0.64 | +0.48 | 0.055 |
| WV 03202750 * | +1.22 | +0.60 | 0.107 |
| PA 01452000 | +0.18 | −0.04 | 0.054 |
| NY 04276842 | +1.57 | +1.12 | 0.100 |
| NH 010965852 * | +1.23 | +0.74 | 0.097 |
| TN 03431060 * | +0.82 | +0.54 | 0.068 |
| CA 10265150 | −0.36 | −0.46 | — |

report.mjs: "G3: KEEP — median |error| 0.576 → 0.471 m over 10 sites (gain 0.105, needs ≥ 0.10), worst site growth 0.105 m".
Median signed error +0.58 → +0.22 m. 8 better, CO same, CA worse 0.10. Within ±0.30: 2 → 3.
- Cleared the line by 0.005 m: keep, but weakly. The rough-land-cover sites gain 0.5-0.6 m, smooth ones 0.1-0.2 m.
- A single n 0.035 pushes low readers lower (CA, AL overshoot): channel n is not one number.
- All 4 bridge sites (*) and NY stay 0.5-1.1 m high: G3 fixes the general high bias, not those. G2 (scour) untested.
- TN: a measurement exactly at the lowest step flow was dropped ("outside stepped range"), 2 of 3 points; median is
  0.471 either way. Scorer edge case to fix (inclusive bound).
- Not an intermediate-exam candidate yet: the gain is marginal. Next probes: G3+G2 at the 4 bridge sites; NY on its own.

## Amendment P3 (9 Dec 04:45 UTC, Kyle chose it on a card; before any run): G2 scour on top of G3 at the bridge sites
- **G32** = G3 + `bridgeScour: 0.5` with no G1: the stem gets a near-zero section (BED-3 bankfull footprint, depth 1e-6 m)
  plus the scour depth k·Dbf under road/rail decks, decaying to 4W downstream. Only the scour hole is carved. The
  flattened-surface carve is dropped as in G3.
- Sites: MN 05063398, WV 03202750, NH 010965852, TN 03431060 (all still +0.48 to +0.74 m after G3). About 2.5 h of GPU.
- **Pass line:** KEEP if median |error| over the 4 bridge sites falls ≥ 0.10 m vs G3 and no site grows > 0.30 m.
- Prediction: if the scour hole is the cause, 0.2-0.5 m off each; if the reading cells sit upstream of the deck (backwater),
  little change and the lead moves to deck contraction or the gauge's position.

## Probe P3 result (9 Dec 15:35 UTC): G32 (bridge scour on G3) DROP, stopped after 3 of 4
| Site | G3 biasM | G32 biasM | bridges scoured | scour volume |
|---|---|---|---|---|
| MN 05063398 | +0.452 | +0.452 (identical) | 0 (OSM deck does not reach the NHD stem) | 0 |
| WV 03202750 | +0.425 (n 3) | +0.505 (n 4; shared 3 points each +2 cm) | 1 | 2,551 m³ |
| NH 010965852 | +0.663 | +0.681 (each point +1-3 cm) | 2 | 729 m³ |
| TN 03431060 | +0.54 | not run | | |

- The pass line cannot be met whatever TN does (TN at 0.00 m would give a ~0.02 m median gain, needs 0.10), so the
  probe was stopped to free the GPU. THE-COW rebooted at 05:32Z mid-probe; MN had finished, WV/NH/TN were resumed.
- A scour hole below the deck raises the gauge 1-3 cm instead of lowering it: the extra area slows the water there.
  The bed at the bridge is not what holds the bridge sites 0.5-0.7 m high. G2 is dropped.
- Leads left for the bridge sites: where the reading cells sit relative to the deck (gauges on bridges read the
  upstream face), deck/pier contraction, or a downstream control. A CPU look at gauge-vs-deck geometry comes first.
- MN found no crossing: steadyTest.bridgeTol (db4f8e4) extends deck ends for later use.

## Amendment P4 (9 Dec 16:15 UTC, Kyle chose it on a card; before any run): open the NY deck
bridge-geom/FINDINGS.md: NY's gauge reads 83 m upstream of the Fish Hatchery Road deck, which holds ~0.38 m more head
than the slope. FloodSim leaves the ground under mapped bridges as the lidar has it (breachChannels skips them).
- **G4** (`steadyTest.openDecks: R` m, off by default): within the G3 bankfull footprint, cells under a mapped deck are
  lowered to the 20th-percentile footprint ground within R m around the deck (not under it). **G34** = G3 + openDecks 30.
- Probe: NY 04276842 only (~1 h GPU). **Pass line:** keep for a wider look if NY's error falls ≥ 0.10 m vs G3 (+1.12)
  and the log shows a deck opened. Prediction: 0.2-0.4 m off NY if the deck fill is the backwater; ~0 if the backwater
  comes from the bridge's form loss or the abutments outside the bankfull footprint.

## Probe P4 result (9 Dec 16:33 UTC): G34 open NY decks: no change, G4 not kept
NY error +1.12 → +1.12 m; gauge levels identical to 0.1 mm. 3 decks opened (511 cells, 434 m³). The extra head at
Fish Hatchery Rd fell 0.38 → 0.14 m and the water above Middle Road dropped up to 1.9 m, but the creek is steep (1.35 %)
and the gauge sits ~1.2 m above that backwater. Bridges are ruled out at all five high sites (bridge-geom/FINDINGS.md P4).
Next: the channel shape and bed in the reach at each gauge (CPU look first).

## Amendment P5 (9 Dec ~17:30 UTC, Kyle: "you can use the GPU"; written before scoring): G13
gauge-reach/FINDINGS.md: after G3 the error tracks the bed deficit at the gauge (ρ 0.84, n 10; P29 had 0.74 before G3).
NY's +1.12 is likely the gauge's mapped position on a 1.35 % creek (the model matches the top stage 60 m downstream).
WV holds water up to a 1.5 m drop 200 m below the gauge (cause unknown); CO/SD/CA read low with model channels far
bigger than measured (weir/flume control missing; CA is a flume).
- **G13** = G3 + G1 (bedFlight 0.1). G1 was only tested without G3. Order NY, NH, MN, WV, TN, then AL, PA, CA (~5 h).
- **Pass line:** median |error| falls ≥ 0.10 m vs G3 over the sites run and no site grows > 0.30 m.

## Probe P5 result (9 Dec 23:09 UTC): G13 DROP
| Site | G3 | G13 |
|---|---|---|
| NY | +1.12 | +0.72 |
| NH | +0.74 | +0.56 |
| MN | +0.48 | +0.42 |
| WV | +0.60 | +0.58 |
| TN | +0.54 | +0.52 |
| AL | −0.12 | −0.26 |
| PA | −0.04 | −0.49 |
| CA | −0.46 | −0.60 |
Median |error| 0.51 → 0.54; PA grows 0.45 (> 0.30). DROP. Flight-day deepening helps where the lidar bed sits above
measured water (NY, NH) and over-digs where lidar already reaches low water (AL, PA, CA). Next candidate (not built):
deepen only where the lidar shows no channel below the flattened water surface, by a rule needing no gauge data.
Cycle 2 keeps G3 only. Results fast/results/20261209_230946.

## Amendment P6 (9 Dec ~23:30 UTC, before any run): G135, deepen only where the lidar hides the bed
G13 helped where the lidar bed sits above measured water (NY, NH) and over-dug where the lidar already reaches low
water (AL, PA, CA). A gauge-free stand-in for "lidar hides the bed": the station is hydro-flattened.
- **G5** (`steadyTest.flatOnly: tol` m, off by default): sectionCarve carves a station only if ≥ 60 % of the central half
  of its bankfull span lies within tol of the lowest lidar (a flat water surface). Elsewhere the flight-day carve is 0.
  **G135** = G3 + G1 (bedFlight 0.1) + flatOnly 0.05.
- Step 0 (CPU, before GPU): per site, the share of stem stations within 300 m of the gauge that G5 calls flattened.
  Expect high at NY/NH, low at AL/PA/CA. If the split goes the wrong way, stop: the gate does not see what we need.
- Probe: the same 8 sites as G13 (NY, NH, MN, WV, TN, AL, PA, CA), overnight.
- **Pass line:** median |error| over the 8 falls ≥ 0.10 m vs G3 and no site grows > 0.30 m.

## P6 step 0 result (9 Dec ~23:50 UTC): STOP, G135 not run
Share of stem stations within 300 m of the gauge that G5 calls hydro-flattened (tol 0.05): NY 0.42, NH 0.76, MN 0.34,
WV 0.61, TN 0.84 vs AL 0.36, PA 0.61, CA 0.94. The controls are as flat or flatter (CA flattest at every tolerance), so
the gate cannot target the high readers; GPU not used. Flatness is not the signal: lidar bed height vs measured water is,
and that needs a gauge-free stand-in (idea: lowest lidar per station vs a regional low-flow depth, CPU check first).
gauge-reach/flatgate.mjs, flatgate-*.json, FINDINGS.md item 9. G5 code stays, off by default.

## Lead from the compound thread (10 Dec 00:57 UTC; not yet tested here)
FloodSim PR 57, FINDINGS F32: a vertical-faced sill (1.18 m, 12 m channel, 30 m³/s, 2 m cells, CPU) holds 1.94 m
upstream vs 1.54 m from critical flow over the crest; 1:5 faces give 1.69 m. So ~0.25 m of excess head comes from an abrupt
bed step. That fits WV (model water held up to a 1.5 m drop ~200 m below the gauge, gauge-reach/FINDINGS.md). Next cheap
step: sandbox a vertical sill vs the broad-crested weir formula at 1, 2 and 4 m cells, then check WV's drop for a step.

## Amendment P7 (10 Dec ~02:40 UTC; Kyle: work the compressor-sweep leads overnight; before any run): carve at the lidar-day flow
Protocol 37 (gridzip PR 53): after G3 the bed deficit still leads (ρ +0.76) and the bed effect is curved or gated, not
linear. G1/G13 carved the same flight-day channel (0.1 × Q2) everywhere, which over-dug where the lidar was flown at low
water. Gauge-free physics: hydro-flattened lidar hides exactly the channel that was under water *on its collection day*, so
the depth to restore is BED-3's depth at that day's flow, Q_L. That flow is gauge-free in the product (NWM retrospective
or the regional flow duration on the 3DEP collection date); on DEV, USGS daily flow at the gauge stands in for it.
- **G13F** = G3 + bedFlight = FLIGHT_K × Q_L / Q2 per site (benchmarks/cycles/c2/fast/flight.json), capped at 1.
  FLIGHT_K is the Bayesian-optimization knob (physlib.bo_loop), first try 1.
- **Step 0 (CPU):** per DEV site the 3DEP collection date, Q_L, Q_L/Q2, and Spearman of Q_L/Q2 with the bed deficit. Go to the
  GPU only if the high readers (NY, NH, MN, TN) have clearly higher Q_L/Q2 than AL, PA, CA, and ρ ≥ 0.5.
- Probe: the 8 G13 sites overnight. **Pass line:** median |error| falls ≥ 0.10 m vs G3, no site grows > 0.30 m.
- Then the BO loop: `bo_loop suggest` on FLIGHT_K with the scored runs, and compress_at_best on the best residual.

### P7 step 0 result (10 Dec 2026, ~02:30Z): NO-GO, GPU not used
Lidar flight-day flow over Q2 (fast/flight.py, FLIGHT-P7.md) does not track the bed deficit: Spearman −0.38 over 9 sites (wrong sign). CA, a control that overshoots low, has the highest ratio (0.318); NH 0.145; WV, TN, MN, AL ~0.02; PA 0.003; NY has no daily flow record. All flights were at low flow (≤ 15 % of Q2 except CA 32 %), so flight-day water depth cannot be what separates the high sites. Under the P7 rule G13F was not run and no BO step was taken.
Next lead: real bed geometry at the gauge (USGS channel measurements / HYDRoSWOT cross-sections near each site) as a CPU check against the lidar lowest point, before any new carve rule. Side leads: abrupt-step excess head at WV (F32 sandbox), BO on G3 channelNValue (CA/AL overshoot), weir/flume controls at CO/SD/CA.

## Amendment P8 (10 Dec 2026, ~14:40Z): G36, the surveyed bed at the gauge (diagnosis probe)
Step 0 (CPU, bedsurvey/FINDINGS.md, 9b6fa8f): GO. Surveyed bed (HYDRoSWOT max depth or 1.45 × mean depth) below the lidar's low point tracks the G3 error, ρ 0.84 (n 10; 0.83 on the 6 max-depth sites); 0.58 m median still missing after G13's carve at NY, NH, WV, MN.
G36 = G3 + `steadyTest.bedSurvey { X, reach }`: the NHD stem lowered X = max(0, true deficit) × SURVEY_K (1) within ±200 m of the gauge, tapering to 0 at 400 m, bankfull footprint, parabolic across. Off = G3 bit-identical (sites with X 0 get G3 exactly). X: NY 2.66, MN 1.18, NH 1.09, PA 0.20.
Sites: MN 05063398, NH 010965852, NY 04276842 + PA 01452000 control (WV skipped: G13 already carved deeper than its survey and it stays high; that is the downstream hold-up).
**Pass rule (one line, before scoring): KEEP as a diagnosis if median |error| vs G3 over the 4 sites falls ≥ 0.10 m and no site grows > 0.30 m.** A KEEP says the bed is the missing piece at the high rivers; it is not a product switch (surveys exist only at gauges) until a no-gauge proxy reproduces X.
BO: if KEEP, SURVEY_K is the knob (bo_loop suggest from k 1), then the compressor on the residual at the best k.
Caveats: NY's 2.66 m includes the gauge-position offset (gauge-reach finding 4); PA rests on one survey.

### P8 G36 K 1 result (11 Dec 2026, 01:36Z): KEEP as a diagnosis (results fast/results/20261211_013615 on THE-COW)
Median |error| vs G3 over MN, NH, NY, PA: 0.607 → 0.413 m (gain 0.194, needs ≥ 0.10); worst growth PA +0.122 m (limit 0.30).
Signed G3 → G36 K1: MN +0.48 → +0.32, NH +0.74 → +0.56 (= G13), NY +1.12 → −0.51 (overshoot), PA −0.04 → −0.16. Level drop per m of carve: MN 0.13, NH 0.16, NY 0.61, PA 0.61.
Reading: the surveyed bed is part of the high bias but not all of it. With the surveyed bed in place MN and NH still read 0.3-0.6 m high (control further downstream than ±200 m, untested). NY passes on an overshoot; its 2.66 m includes the gauge-position offset. Not a product switch (surveys only at gauges).
delta_screen (n 4): nothing significant (family p 0.36). K 0.4 forecast on record before running (RC linear scaling): MN +0.41, NH +0.67, NY +0.47, PA −0.09, median ≈ 0.44; compressor thread forecast best near K 0.4 at ~0.52.

## Amendment P9 (11 Dec 2026, ~02:30Z): G36M, the surveyed-bed carve without breaks, held to 600 m
CPU control look (control/FINDINGS.md, 3445fa1): no single downstream control explains ≥ 0.25 m at both MN and NH (rule not met). Model water stands above the measured gauge level to +330 m (MN) and +420 m (NH) below the gauge, where the lidar bed stays high past the carve's end. MN's G36 K1 was not a fair test: the NHD stem loops into a side pocket at 0-70 m and leaves an uncarved 0.8 m sill at +40 m (any stem carve can have this). The NY gauge-position reading holds. 1-D expectations (written before any rerun; checked against G13 at NH −0.16/−0.16, MN gauge −0.13/−0.11): break closed + surveyed depth to 600 m → MN −0.2 to −0.5 (upper end), NH ≈ −0.3; outlet moved or hump shaved ≈ 0.
G36M = G36 + `bedSurvey.mono` (src/bathymetry.js monoStem): within ±2 × reach of the gauge the stem bed may not rise downstream; at each cell step along the stem, the lowest ground on the cross-section within max(3 m, W/4) is the bed, and where it rises above the running minimum that point is cut to it (3 cells wide). Run with SURVEY_REACH 600 (taper to 1200 m). Off = G36 bit-identical.
Sites: MN 05063398, NH 010965852, PA 01452000 (control). NY left out (its offset is gauge position, not the reach).
**Pass rule (one line, before scoring): KEEP if median |error| vs G36 K1 over MN, NH, PA falls ≥ 0.10 m and no site grows > 0.30 m (PA vs G3 also ≤ 0.30).**

### P9 revised (11 Dec 2026, ~02:45Z): G36M withdrawn before running; P9 runs as G36S
CPU check of monoStem on the real G36 K1 beds (stemsnap/README.md, 7c4609b): it searches ~6 m either side of the raw NHD line, which at MN is up to 79 m off the channel, so it left the +40 m sill at 292.83 m and cut banks and the side pocket instead (MN 3,938 cells to 6.5 m deep; NH 4,041 cells to 2.9 m). Withdrawn and removed from the code.
G36S = G36 with `bedStem` replaced by the stem snapped to the lidar channel (least-cost path over 1 m lidar within 80 m of the NHD line; stemsnap/stems.json, no gauge data used). MN sill 292.83 → 292.21 m, no break; snapped line median 3 m (max 12) off the water's path vs NHD 16 m (max 79). NH and PA sills within 0.02 m of the NHD carve. Note: the snapped stem also moves G3's bankfull roughness footprint, so G36S changes two things at once at MN.
Sites MN, NH, PA; SURVEY_REACH 600; **pass rule unchanged: KEEP if median |error| vs G36 K1 over MN, NH, PA falls ≥ 0.10 m and no site grows > 0.30 m (PA vs G3 also ≤ 0.30).** 1-D expectations stand: MN −0.2 to −0.5, NH ≈ −0.3, PA ≤ −0.1 more.

### P8 BO point 2, G36 K 0.4 (11 Dec 2026, ~04:05Z): DROP on 3 sites (details g36-k/RESULT-K04.md, c6f401d on the RC branch)
Signed G3 → K0.4 → K1: MN +0.48 → +0.38 → +0.32; NH +0.74 → +0.64 → +0.56; PA −0.04 → −0.09 → −0.16; NY no valid score (1 of 3 steps not steady: the median over wet cells within 50 m jumps as cells dry on the 1.8 % slope). 3-site median 0.477 → 0.381, gain 0.096 < 0.10 → DROP; no 4-site verdict.
NY K1 rescored on cells wet in every run ≈ −0.66 (not −0.505), so the K1 4-site median is ≈ 0.44 m: KEEP holds. Scorer lead: on steep creeks score on cells wet in every compared run.
bo_loop (MN, NH, PA only) suggests K 0.9, not run. The depth response is near-linear and leaves MN and NH high, so P9 (G36S, snapped stem, 600 m) goes first.

### P9 result (11 Dec 2026, ~19:00Z): G36S KEEP as a diagnosis (g36s-result/RESULT.md, db7860e)
Signed G3 → G36 K1 → G36S: MN +0.48 → +0.32 → −0.21; NH +0.74 → +0.56 → +0.08; PA −0.04 → −0.16 → −0.20. Median |error| vs G36 K1 0.32 → 0.20 (gain 0.12 ≥ 0.10); worst growth PA +0.03 (vs G3 +0.16). All steady, no dried gauge cells, MN sill 292.83 → 292.22.
Reading: the high bias at MN and NH is mostly a bed too high along hundreds of metres, not only at the gauge. Margin 0.02 m on 3 tuned rivers; MN now overshoots; carve length, stem line and footprint changed together. Not a product switch: needs a no-survey bed depth estimate (the open problem).

## Amendment P10 (11 Dec 2026, CPU only): a bed depth without a survey

- Step 0 (bedproxy/, THE-COW 2e35173; compressor gridzip-lab PR 61): no gauge-free term predicts the surveyed bed deficit (hydraulic-geometry depth LOO 1.05 vs 1.00 for the mean). Compressor forecast for a constant 0.9 m carve (on file, NOT run): median |err| 0.51 -> 0.37, but AL, PA, CA (and CO, SD) each worse by ~0.56 m, so it fails any worst-site clause.
- Step 0b (bedproxy/FLAGCHECK.md): steep lidar water surface (> ~0.56 %) as a "do not carve" flag: 21/23, LOO 20/23, null p 0.059. Weak; does not fix PA and AL (flat, already low under G3).
- Step 1 (bedproxy/estcheck.*, THE-COW a5e2b22): the estimated bed (stage - 1.45 x mean depth, low-flow rows) reads +0.38 m high against measured max depth at 15 gauges (IQR +0.13..+0.50). Cause = row choice (low-flow wading riffles), not the ratio. Corrected deficits in estcheck.json `deficitCorrected`. With them the G3-error vs deficit Spearman over the 10 DEV rivers falls 0.84 -> 0.72; AL and CA sit against the trend.
- Decision: no GPU run. The bed is a measured-only input (G36/G36S stay diagnoses); for unsurveyed report sites, carry a stated bed range instead of a carve.
