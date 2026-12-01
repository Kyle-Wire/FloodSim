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
