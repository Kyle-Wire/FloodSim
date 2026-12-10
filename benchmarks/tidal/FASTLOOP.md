# Sunny-day tidal flooding fast loop (coastal P3)

*Written 9 Dec 2026, before any model run at these sites and before any FloodNet depth was compared with a model.*

Why: FloodSim carries a tide edge, NOAA extreme water levels and sea-level rise (`src/compound.js`), and reports will
show sea-level and 100-year high-water scenarios (CHI D96). None of it has been compared with a measured street depth.
High-tide flooding with no rain is the cleanest test of the tide edge: one forcing, known to the centimeter.

## Data
FloodNet NYC street sensors through NYC Open Data (`kb2e-tjy3`, `aq7i-eu5q`, read 9 Dec 2026): 67 sensors marked
tidally influenced, 2,480 flood events at them. Licence note as in `benchmarks/pluvial/FASTLOOP.md`. Water levels:
NOAA CO-OPS predictions and verified observations at the gauge FloodSim picks for each site (public domain).

## Episodes and split (by rule, `select.py`)
A tidal day is a local day with at least 10 tidal sensors recording a flood and at most 2 non-tidal sensors doing so
(the no-rain proxy). Consecutive days form one episode. Fourteen episodes qualify; in date order they alternate
DEV, TEST, SEALED:

| Episode | Days | Role | Tidal sensors wet / active | Median peak |
|---|---|---|---|---|
| 9 Jan 2024 | 1 | DEV | 10 / 28 | 2.3 in |
| 13 Jan 2024 | 1 | TEST | 11 / 28 | 20.1 in |
| 9 Mar 2024 | 1 | SEALED | 11 / 27 | 9.4 in |
| 19 Aug 2024 | 1 | DEV | 10 / 36 | 7.0 in |
| 19 Sep 2024 | 4 | TEST | 12 / 36 | 9.1 in |
| 18 Oct 2024 | 1 | SEALED | 13 / 39 | 7.5 in |
| 14 Nov 2024 | 3 | DEV | 13 / 39 | 9.2 in |
| 25 Jun 2025 | 1 | TEST | 10 / 40 | 4.3 in |
| 21 Aug 2025 | 2 | SEALED | 13 / 40 | 7.4 in |
| 18 Apr 2026 | 1 | DEV | 14 / 47 | 10.4 in |
| 15 Jun 2026 | 1 | TEST | 12 / 56 | 8.5 in |
| 10 Aug 2026 | 4 | SEALED | 14 / 58 | 5.8 in |
| 25 Sep 2026 | 1 | DEV | 14 / 58 | 7.2 in |
| 28 Sep 2026 | 1 | TEST | 13 / 57 | 7.1 in |

Disclosure: the per-episode counts, medians and maxima above (all roles) and the DEV sites' peaks on the first two DEV
episodes (`sites.json`) were seen when this was written. No TEST or SEALED depth has been read per sensor.
A day is dropped before its run if the nearest NOAA rain gauge shows more than 0.1 in that day (the proxy can miss
light rain). 9 Jan 2024 is suspect on that count (a coastal storm that week) and is checked first.

## DEV set
Eight tidal sensors active on both of the first two DEV episodes, seed 31: six wet on at least one, two dry on both.
The fast loop uses the first two DEV episodes (9 Jan and 19 Aug 2024): 16 site-episodes, 9 of them dry. The three
later DEV episodes are kept for widening. Each site is a box of about 600 m around the sensor at 1 m (2 m solver),
widened toward the shore where the box does not touch tidal water.

## What is scored
As the pluvial loop: the model's peak depth against the sensor's peak at the lowest cell within 5 m; wet means 2 in.

## Pass rule (one line)
A variant is KEPT if the median |miss| over the 16 site-episodes falls by at least 1 in against the current model and
wet/dry agreement does not fall; ready for its TEST exam at median |miss| of 6 in or less and wet/dry right at 75 %.

## Variants to try first (existing switches; no rain in any)
| Key | Switch | Why |
|---|---|---|
| T0 | `dtMode predicted`, `dtDate` the day, `dtSurge none` | what the app does today for a dated tide |
| T1 | T0 + `dtSurge custom` = observed minus predicted at that day's highest water | high-tide floods ride on a non-tidal residual of 0.5 to 1.5 ft |
| TS | T1 with drainage none | tide water comes up through outfalls and inlets; shows whether the pipe path matters |
| TG | T1 with `gwShare` on | shallow groundwater under barrier-island streets |

Order: a 3-site probe of T0 and T1 on 19 Aug 2024 first (6 short runs), widen only on a signal.
