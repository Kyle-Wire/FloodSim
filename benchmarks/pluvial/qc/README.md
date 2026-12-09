# Bad-sensor finder for FloodNet (item E of the ML ranking)

Built 9 Dec 2026 (Kyle: "go for it in the order you laid out"). Runs before the pluvial fast loop scores anything.

```bash
python3 benchmarks/pluvial/qc/qc.py <folder with events.csv, sensors.csv>   # writes out/flags.csv, out/summary.json
python3 benchmarks/pluvial/qc/plant.py <same folder>                        # planted-fault test, out/planted.json
python3 benchmarks/pluvial/qc/chart.py out.png
```

Clean-room code; ideas from CrowdQC+ (Fenner et al. 2021). Flags label events, never delete them. TEST and SEALED storm
days (±1 day, `sites.json`) are dropped before any depth series is parsed. Thresholds = 99.5th percentile of real
behaviour on the TRAIN half of sensors (sha1 of sensor id, even), checked on the other half.

## Result (fast loop, one line pass rule written in `plant.py` before the first run)

Rule: catch >= 90 % of planted faults AND shape flags on real CHECK-half events <= 5 %.

| Run | Caught | Real events flagged | Verdict |
|---|---|---|---|
| 1 (dropout = up to 5 zero samples) | 96.5 % | 11.1 % | FAIL |
| 2 (dropout = zeros lasting up to 3 minutes; changed after run 1) | 99.0 % | 6.2 % | FAIL (marginal) |

Run 1 counted water that drained to zero and came back as a lost echo, because FloodNet thins its samples in quiet
stretches; run 2 measures the gap in minutes. Stopped there rather than tune to the CHECK half. The "false" rate is not
a clean false-alarm rate: nobody knows which real events are faulty, and the flagged traces (chart) mostly look like
real faults (a 7 in step held for two days, 3 in one-sample spikes).

Use in the fast loop: drop step / stuck / wet_end events; keep dropout events unless the gap touches the peak
(7 of 21 do); no_storm is a label (no other non-tidal sensor wet within 3 h anywhere in the city). The 11 DEV-storm
events at the 10 DEV sensors: **none flagged**.

Disclosure: before the held-out filter was written, printing the file header showed one row from 13 Nov 2026 (one
day after the 12 Nov SEALED storm, Church Rd/E 6th Rd, peak 5.00 in). Nothing was fitted on it.
