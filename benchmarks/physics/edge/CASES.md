# Edge sandbox (PV-ED): why a town's flood level follows the box's downstream edge

*Written 1 Dec 2026, before any 2D run of these cases. The hand answers come from `ref.mjs` (1D steady gradually
varied flow by standard step, no import from `src/`). Sandbox results only: nothing here is called validated.*

**Why.** The flood wall check (CHI `FLOOD-WALLS-RESULTS.md`) failed on depth. Each town came out too high or too low as a
whole, and the misses follow the level at the model box's downstream edge (F28). Round 2's gauge check came out low at
every gauge. The edge research (CHI PR 129) and compressor protocol 18 point at three suspects: the edge level itself,
floodplain roughness, and the channel the lidar cannot see. Kyle, 1 Dec 2026: "research -> compressor -> test in
sandbox -> test real world". This is the sandbox step.

**The valley** (`ref.mjs` `V`):
- a straight compound channel falling 1 in 2,000 toward the downstream (west) edge, 5 km long;
- a channel 40 m wide and 3 m deep below its banks;
- a floodplain 310 m each side, rising 1 in 1,000 away from the channel;
- n 0.035 in the channel, floodplain n 0.06 unless stated;
- 600 m³/s, about four times the channel's bankfull flow.

The 2D CPU solver runs it on 10 m cells (`run.mjs`). The inflow is a source on the last 100 m. The sides are walls.
Each run starts at normal depth and runs 4 h, and the water surface at the channel centre is averaged over the last
30 minutes.

## Cases and the answers known before running

Depths are the water surface above the channel's bed line, in m, at distance x upstream of the edge.

| Case | Setup | Hand answer | Pass |
|---|---|---|---|
| B1 | edge held at normal depth, n_fp 0.06 | 4.335 everywhere (normal depth) | within 0.05 at x = 500 to 3,000 |
| B2 | edge held 1.0 m above normal | backwater: 5.147 (500), 4.976 (1,000), 4.697 (2,000), 4.514 (3,000) | within 0.05 at each |
| B3 | edge free (FloodSim's outflow edge) | drawdown from critical depth (3.40) at the edge: 4.034 (500), 4.174 (1,000), 4.279 (2,000), 4.314 (3,000) | reported. FloodSim's free edge is not a critical-depth control, so this measures how far it draws the river down |
| B4 | as B1 with floodplain n 0.12 | 4.763 everywhere (+0.428 over B1) | within 0.05 |
| B5 | as B1 with the channel filled 2 m (lidar sees flat water 1 m above the true bed) | 4.680 everywhere (+0.345 over B1) | within 0.05 |

**What the hand answers already say** (1D, before any run):
- **Edge error reach (C).** A 1.0 m error at the edge leaves 0.81 m at 500 m, 0.64 m at 1 km, 0.36 m at 2 km, 0.18 m at
  3 km and 0.03 m at 5 km. Samuels' L = 0.7·D/S = 4.2 km is where under 10 % is left. Town boxes are 1 to 3 km long, so
  most of any edge error reaches every house.
- **Floodplain roughness.** n 0.06 → 0.12 raises the river 0.43 m at this flow.
- **Missing channel.** 2 m of channel hidden under lidar water raises it 0.35 m.
- **Free edge.** It draws the river down 0.30 m at 500 m and 0.16 m at 1 km.
All four are the size of the wall check's misses (0.4 to 1.3 m).

**What a failure would mean.** If B1, B2, B4 or B5 miss by more than 0.05 m, the 2D solver does not carry a held edge
up a river the way 1D hydraulics says. That would be a solver finding, and it comes before anything else.

## B6, added 1 Dec 2026 before it ran: something downstream holding the river up

B6 is B1 with a road embankment across the floodplain 1 km above the edge. It is 20 m thick and 10 m high, and leaves
only the channel and 40 m of floodplain each side open (|y| ≤ 60 m, 120 m of the valley's 660). The edge is held at
normal depth.
- **Expected (sign only; no closed form is claimed):** the town reach above the embankment (1.5 to 4 km) stands above
  normal depth, with the rise falling off upstream like B2's backwater. Below the embankment (500 m), the water is at
  about normal depth.
- **Why it matters:** round 2's rule E started from normal depth below each box and came out low at every gauge. If
  B6's rise is tenths of a metre, an unmodelled control below a town is enough to explain that sign.
- Reported, not pass/fail.

## B9 and B10, added 1 Dec 2026 before they ran: the river's own shape

*Why.* CHI's E4 failed (rule M median miss 1.43 m on 39 gauge pairs; `FLOOD-WALLS-4-RESULTS.md`), and Rock River came
out 0.3 to 0.9 m low through its rapids. Two leads to isolate. First, in 26 of 28 pairs the 1D tool widened its
sections to 9.6 km. FloodSim's `sectionHydraulics` (`src/outlet.js`) counts every panel below the water surface as
flowing, including low ground beyond a ridge. HEC-RAS practice marks such water as ineffective: it is stored but not
conveyed. Second, steep steps (rapids) put a critical control between a gauge and a town.

**B9: a neighbouring valley beyond a ridge.** The B1 valley (edge held at normal depth), widened to 920 m each side:
- the floodplain to 330 m, as before;
- a ridge 8 m above the bed line from 330 to 400 m;
- a second valley floor 2 m above the bed line from 400 to 900 m, which gets no water;
- a 10 m wall at the sides.

The held edge and the inflow cover only |y| ≤ 330 m.

- **2D (expected):** the ridge stands 3.7 m above the water, so the second valley stays dry and the river sits at B1's
  normal depth, 4.335 m, within 0.05 m.
- **1D, as E4 built it** (every panel below the water counted): normal depth over the whole 1,840 m section is
  **3.092 m**, which is 1.24 m low. That is the size of E4's misses.
- **1D with only the wet area connected to the channel counted:** 4.335 m.
- **Pass:** the 2D answer matches the connected 1D answer within 0.05 m. The fix then goes into the 1D tool, never
  into the 2D solver.

**B10: rapids between the edge and the town.** The B1 valley with a 100 m ramp at x = 1,000 to 1,100 m that raises the
bed 3 m (1 in 33). Upstream of it the valley is as before, 3 m higher. Two runs:
- B10a: edge held 1 m above normal;
- B10b: edge held at normal.

- **Expected:** at the crest the flow passes critical depth (3.40 m above the raised bed). Upstream, the water follows
  the M2 drawdown from critical depth, which is B3's hand answer measured from the crest: 4.034 m at 500 m, 4.174 m at
  1 km and 4.279 m at 2 km above the crest (bed line raised 3 m).
- **Downstream level:** the edge cannot reach past the crest. B10a and B10b should agree upstream of the crest within
  0.02 m.
- **Pass:**
  - B10a matches B10b within 0.05 m at x = 1,600, 2,100 and 3,100 m;
  - both lie within 0.10 m of the M2 hand answer. FloodSim's free edge sat 0.06 m above a critical control in B3, so
    a similar small offset is allowed and reported.
- **If B10a stands above B10b upstream:** the 2D solver lets a downstream level leak past a critical control. That is
  a solver finding, and it could explain part of Rock River.

## B11, added 2 Dec 2026 before it ran: a disconnected pit lower than the river bed

*Why.* CHI's E5 tested rule M′ (connected water only) on 40 fresh gauge pairs. 31 of the 34 scored pairs came out
**995 to 1,937 m too high**. Those figures are not physical. In wide sections, the lowest ground is often not the
river: it can be another valley, a quarry, a pit or a lidar hole. FloodSim's `stepUp` searched for critical depth
starting from that lowest point. With connected water only, every level between that point and the river bed has no
area and no top width. The test `A³ ≥ Q²T/g` then reads as true (0 ≥ 0), so critical depth was found in dry ground.
The standard step then bisects from there and can settle on a level a hair above the river bed. The next section's
velocity head becomes astronomically large, and the search runs to its 1,000 m cap. A quick check before any fix
showed exactly this: a pit at 90 m beside a river bed at 98 m gave 1,267 m.

*The case.* 16 sections 200 m apart, slope 1 in 2,000, Q = 200 m³/s. Each section has:
- a 40 m channel (n 0.035);
- banks rising 1 in 50 to a ridge 6 m up at 300 m (n 0.06);
- beyond the ridge on one side, ground at a fixed level (the pit).

The edge is held at 100.5 m. Three pit levels: 110 m (above everything), 99 m (above the first bed) and 90 m (below
every bed).

- **Expected (fixed now):** the connected-water profile does not depend on the pit. In all three cases the level at the
  last section equals the level with the pit filled to 110 m, within 0.001 m.
- **Pass:** all three agree with the filled run within 0.001 m. The default mode (every panel counts) is unchanged for
  every existing section.

## B12, added 2 Dec 2026 before it ran: water spilling over a ridge (several critical depths)

*Why (research).* The HEC-RAS Hydraulic Reference Manual (6.6, "Critical Depth Determination") says levees, ineffective
flow areas and wide flat overbanks put breaks in the specific-energy curve, so a section can have several critical
depths. A search that finds only one minimum "can lead to incorrect estimates". HEC-RAS therefore searches up to three
minima and prefers one that does not sit at a levee or ineffective-flow break. FloodSim's `stepUp` finds critical depth
by bisecting on `A³ ≥ Q²T/g`, which assumes a single crossing. Connected water makes exactly this kind of break: when
the river overtops the ridge, the side valley joins at once.

*The case.*
- The B9 section, 1 in 2,000: a 40 m channel, banks to a ridge 8 m up at 330 to 400 m, then a side valley floor 2 m up,
  out to 900 m.
- 16 sections, 200 m apart, with connected water.
- The edge is held at normal depth for each flow.
- Flows from 100 to 6,000 m³/s, each 5 % above the last, carrying the level through the ridge top.

- **Expected (fixed now):**
  - the level at the last section rises with every step in flow;
  - no step between flows 5 % apart moves it more than 0.5 m;
  - no level is above the ridge plus 5 m before the valley is full.
- **Pass:** all three hold. A failure means the critical-depth search needs HEC-RAS's several-minima treatment before
  connected water goes back to real rivers.

## B13, added 2 Dec 2026 before it ran: a low-roughness patch far from the river

*Why.* CHI's E6 ran rule M′ with the B11 fix on 40 new gauge pairs. With NLCD banks the median miss was 20.6 m, against
1.04 m with plain 0.06 banks on the same sections.
- Per-section dumps of 5 pairs (CHI `walls-4/e6-dump/`) show the cause: `channelIndex` took the lowest point among the
  lowest-n points as the channel.
- NLCD gives barren land 0.030 (below the channel's 0.035), and open water 0.035 (equal to it).
- So one such pixel anywhere across a 9.6 km section became "the channel", sometimes 70 m up the valley side. The
  connected step then put the river there.
- Research: automated section tools locate the invert geometrically, as the lowest point of the section near the stream
  line, and search outward from it for the banks (Petikas et al., Water 2020, 12, 3553). They do not locate it by
  roughness.

*The case.* The B9 valley, cut by `cutSections` (half 919 m, step 4 m). On the far side of the ridge, a 40 m patch of
the dry valley floor gets n = 0.030 (a barren pixel run), as `nlcdBanks` would give it. This uses connected water at
the B9 flow and edge.

- **Expected (fixed now):** the level 3 km up is the same with and without the patch, within 0.001 m. Both equal the
  B9 connected answer (4.356 m above the bed line).
- **Pass:** both hold. Every-panel mode is unchanged.

## B14 and B15, added 3 Dec 2026 before they ran: the reach's ends and the carve's width

*Why.* CHI's E7 (40 fresh gauge pairs, no tool faults) failed with a median miss of 0.76 m, scattered both ways.
Per-section dumps of its 6 worst pairs (CHI `walls-4/e7-dump/`) show two tool effects.

- **The top sections.** The reach line starts at the gauge's own point and joins the flowline at its nearest vertex.
  Where a gauge sits off the NHDPlus line, that first leg runs across the valley. The last sections are then cut
  along the river, not across it:
  - NC 0214645075, last section: channel 304 m off, bed 192.1 m against 182.5 m one section down, miss +7.6 m;
  - KS 06889000: channel points 0.7 to 1.2 km off over the top 1.6 km, miss +4.3 m.

  CHI's `pathDown` already projects the lower gauge onto the line (`nearestAlong`); the upper gauge is not.
- **The carve.** `bankfullCarve` digs `dc = 1.5·(A_bf − A_visible) / W` across the lidar water band W. A band only a
  few points wide gives a slot 5 to 22 m deep (MS 02487500: 5 to 12 m along the whole reach, miss −1.6 m; KS: 22 m).
  Research: hydraulic geometry gives bankfull depth as about A_bf / W_bf, and hydro-flattened lidar marks the water,
  not the bank-to-bank channel. So the carved width should be at least the bankfull width.

*B14, the case.* A straight channel, 40 m wide and 3 m deep, on a 1/2000 slope, with 0.06 banks. It is cut by
`cutSections` (half 300 m, step 4 m) along a line that ends at a gauge point 300 m to one side of the channel. The line
joins the channel at its nearest vertex, as `pathDown` builds it.
- **Expected (fixed now):** with the gauge projected onto the channel line first, the last section's channel point is
  within 8 m of the channel's centre. The level there is within 0.05 m of the same reach with the gauge on the line.
- **Before the fix,** expected to fail: the last section is cut along the channel.

*B15, the case.* The B8 section (40 m of flat lidar water hiding 2 m of a 3 m channel), but with the water band only
8 m wide. A_bf = 120 m², W_bf = 40 m.
- **Expected (fixed now):** with the carve spread over max(W, W_bf), dc ≤ 1.5·A_bf / W_bf = 4.5 m. The B8 check is
  unchanged (its band is already 40 m).
- **Before the fix,** dc = 1.5·(120 − A_visible) / 8, expected well over 4.5 m.
- **Pass (both):** the stated bounds hold, and CHI's selftest checks 1 to 8 still pass.

## B16 and B17, added 3 Dec 2026 before they ran: where the last section sits, and narrow channels in wide sections

*Why.* CHI's E8 (40 fresh pairs on surveyed gauges) failed at a median of 0.50 m. Its tails and E7's are steep western
reaches running low and wide-section reaches running either way.

- **Where the last section sits.** CHI cuts sections every 200 m from the downstream gauge, and reads the level at
  the last one. So that level sits up to 200 m below the upper gauge. Slope × that gap:
  - E7 CO 09073005: 41 m/km × 140 m = 5.8 m. Its miss was −5.3 m.
  - E8 ID 12413131: 0.6 m of −6.0 m.
  - E8 CA 10256500: 0.35 m of −3.0 m.
- **The sampling step.** At the 4.8 km half-width, CHI samples every 32 m (half/150). The channel search looks ±40
  samples, so ±1.3 km. A 15 m mountain channel can fall between samples, and the search can reach a neighbouring
  low.
- **Research:**
  - HEC-RAS practice calls for closer spacing on steep reaches: "Steeper channels require more cross sections", and
    fast streams may need one every 30 m or less (CivilGEO, "HEC-RAS Modeling Best Practices"). *Citation corrected
    before any run: an earlier line cited the HEC-RAS User's Manual for sections at gauges, which was not opened.*
  - Automated section tools sample the channel finely and the overbank coarsely, with the invert found near the stream
    line (Petikas et al., Water 2020, 12, 3553).

*B16, the case.* A straight 40 m channel on a 2 % slope, reach length 3,130 m, 0.06 banks. Q = 600 m³/s, starting at
normal depth.
- **Expected (fixed now):** the reach's level at its top is within 0.05 m of the normal-depth surface at x = 3,130 m.
  Sections are spaced evenly at no more than 200 m, so the last one falls on the gauge.
- **Before:** expected about 0.02 × 130 = 2.6 m low.

*B17, the case.* A 15 m wide, 2 m deep channel in a 9.6 km valley floor rising 1 m per km either side, on a 1/1000
slope. Q = 60 m³/s.
- **Expected (fixed now):** the level cut at half 4,800 m equals the level cut at half 300 m (4 m step) within 0.10 m.
  For that, sections are sampled at 4 m within ±300 m of the line and at the wide step beyond.
- **Before:** expected off by more than 0.10 m, sign not stated. If it passes before the fix, this lead is closed and
  reported so.
- **Pass (both):** the bounds hold, and CHI's selftest checks 1 to 10 still pass.

### B16 addendum, 3 Dec 2026, after B16 ran (seen: B16 fails as written)

B16's reference was wrong. On a 2 % slope the 40 m channel's normal flow is supercritical, and the subcritical step
takes critical depth where no subcritical surface balances (HEC-RAS does the same). So its level should sit above
normal depth.
- **Before the fix:** the top section sat at 3,000 m, 2.00 m low of normal depth at the gauge.
- **After the fix:** it sits at 3,130 m, +0.60 m above normal depth. That is the critical-depth surface, not a
  placement fault.
- B16 is reported as FAIL, as written. Two cases are added now, before they run:
  - **B16b:** the same reach at 0.2 % (subcritical). The top level is within 0.05 m of normal depth at x = 3,130 m.
    Before the fix, expected about 0.002 × 130 = 0.26 m low.
  - **B16c:** the 2 % reach. The top level is within 0.05 m of the critical-depth surface of a section cut at
    x = 3,130 m.

## B18, added 3 Dec 2026 before it ran: FloodSim's riverbed carve, as is and scaled by BED-1

*Why.* RT-2 runs configuration A (hydro-flattened lidar, no bed). If it fails on the bed, configuration B turns on
FloodSim's own carve (`src/bathymetry.js` `carveChannels`). BED-1 (`benchmarks/rating/bed/`, 91 gauges RT-2 does not
use) found measured channels near Q2 about 1.9 times wider and 2.0 times deeper than the Bieger nationwide curve the
carve uses. B5 showed a 2 m hidden channel raises this valley's river 0.345 m. B18 asks how much of that the carve gets
back, as written and scaled. Nothing here reads RT-2.

*The case.* The B5 valley: the true channel is 40 m wide and 3 m deep, the lidar water is flat 1 m below the banks,
and 2 m are hidden. The edge is held at normal depth, n_fp 0.06, Q 600 m3/s. The flattened water mask is the 40 m
channel band. It is given directly, not grown by `flatWater`. The river's drainage area is 344 km2, given at every
water cell through `areaAt`. That is the area at which BED-1's scaled width equals the valley's 40 m. The carve runs
on the 2D grid before the solver.
- **B18a:** the Bieger nationwide curve as the carve uses it: W 21.1 m, D 1.04 m, centre depth dc = 1.5 D − bank.
- **B18b:** the same curve scaled by BED-1 (W × 1.896, D × 2.033): W 40.0 m, D 2.12 m.

*Hand answers* (`ref-carve.mjs`, 1D normal depth of the carved section, a parabola across the 40 m band, bank 1.0 m):

| | dc (m) | Water surface above bed line (m) | Share of B5's 0.345 m bias closed |
|---|---|---|---|
| B1, the true channel | | 4.335 | 1 |
| B5, no carve | 0 | 4.680 | 0 |
| B18a, Bieger | 0.56 | 4.625 | 0.16 |
| B18b, BED-1 scaled | 2.17 | 4.444 | 0.68 |

*Pass (machinery, both):*
- the carve's dc is within 0.05 m of the hand dc, given the bank height the carve measures;
- the 2D level at x = 500 to 3,000 m is within 0.05 m of the 1D normal depth of the section as carved on the grid.

*Reported, not pass/fail:* the share of B5's bias each carve closes, and the cell-size effect of the parabola on the
grid.

*What it would mean:*
- If B18a closes under a quarter of the bias, the carve as written barely matters, and configuration B needs BED-1's
  scale.
- Even scaled, a parabola holds 2/3 of the rectangle's area, so a gap to B1 is expected. That gap is a shape limit,
  not a scale one.
