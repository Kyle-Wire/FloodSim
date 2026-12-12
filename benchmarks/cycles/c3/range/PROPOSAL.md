# Stated river-level range for unsurveyed rivers (short proposal for Kyle, 12 Dec 2026)

**What.** Wherever a report shows river flooding and the riverbed has no survey (almost everywhere), print the model's river
level with a stated range taken from how the model has done at real gauges. No bed fix, no tuning: the range is the honest
measure of today's error.

**Numbers (23 practice gauges, RT-3 intermediate look, today's model, high-flow step).** The model reads high at 20 of 23.
Median +0.54 m. Half the rivers: +0.24 to +1.22 m. Eight in ten: −0.36 to +2.13 m (order statistics, split-conformal
style, n 23). The one beyond is a man-made structure (RI +3.72 m). Chart: `range.png`.

**How it would read.** "River level: model X ft. At real gauges our river model has read high more often than low: the
actual level is usually 1 to 4 ft lower, and in 8 of 10 rivers between 7 ft lower and 1 ft higher." Depths at the house
follow from that level. Our river flooding leans conservative (overstates) until the bed is surveyed.

**Limits to state.** 23 gauges, small rivers (13-59 m wide), steady flows; DEV data (already read by us), so a TEST look is
owed before this goes on the site as a claim. Rivers with a weir, flume or dam at the gauge can sit outside the range.
Reports today run rain only (no river inflow, flood-coverage audit 9 Dec), so this applies when river inflow is turned on.

**Decision for Kyle.** Adopt this 8-in-10 range as the stated river range (A), or wait for a TEST look at unscored RT-2
gauges first (B, one CPU scoring pass of existing runs if they exist, else GPU). Recommend B before any buyer sees it, A for
internal use now.

## Decision (Kyle, 12 Dec 2026 13:43Z, card "Use it now, build new set")
ADOPTED for reports: the 8-in-10 range (−0.36 to +2.13 m, model reads high) is the stated river-level range for unsurveyed
rivers, labelled as checked on 23 test rivers. The held-out check (EXP-2026-107) gave no verdict (3 of 8 passed the dry-run
screen); a new held-out pool is built on CPU (EXP-2026-108) and GPU is asked for separately.
