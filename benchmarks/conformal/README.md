# Honest ranges (split conformal), item B of the ML ranking

`conformal.py`: plain and normalized split conformal, written fresh. Built 9 Dec 2026 ahead of the pluvial residuals it is
meant for; first look on the 23 cycle-2 river DEV sites (spent data; errors before G3) to show the method and set a
baseline milestone.

| 90 % range | Coverage (LOO) | Median half-width |
|---|---|---|
| plain | 91 % | ±2.13 m (±7.0 ft) |
| normalized by the "tested here" index | 91 % | ±2.20 m (±7.2 ft) |

Reading: coverage is right; the width is today's honest river-gauge range, set by the worst sites (Rhode Island 3.7 m,
Virginia 2.1 m). Normalizing does not help yet because the index is weak on 23 sites. This width is the scoreboard number
to shrink. Never use river misses for street depth: street ranges come from the pluvial loop's own misses.
