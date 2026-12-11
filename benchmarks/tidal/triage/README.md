# Tidal triage T-0 (data only, no model)
Run from a scratch folder holding `floodnet/sensors.csv` and `floodnet/events.csv` (NYC Open Data kb2e-tjy3, aq7i-eu5q):
`python fetch_coops.py` (NOAA CO-OPS 6-minute observed and predicted levels, three gauges, 2021-2026, m NAVD88),
`python join.py`-equivalent is the first block of `events_join.py`, then `python events_join.py`, `python onset.py`, `python charts.py`.
Days inside TEST and SEALED episodes (and one day either side) are dropped before anything is read per sensor.
`onset.csv`: per sensor, the gauge level that best separates dry-weather high tides with a flood from those without
(z0, m NAVD88 at the named gauge), the critical success index of that one threshold, floods per year.
