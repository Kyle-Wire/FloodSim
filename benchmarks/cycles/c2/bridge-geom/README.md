# Cycle 2: gauges and bridge decks on the DEV stems (G3 runs)

Made 2026-12-09T15:55Z by `geom.mjs` (CPU, no network). Chainage in m along the NHD stem from its upstream end, downstream positive.
Crossings are cached OSM road/rail bridge decks crossing the stem with a 20 m deck-end tolerance. Gauge − deck > 0 means the gauge is downstream of the deck.
Head drop = modelled top-step water surface one bankfull width W above the deck minus one W below it; compare with the bed-slope drop over 2W.
WSE at the gauge: 1 W up / on the stem at the gauge / 1 W down (m), the median wet cell within max(5 m, W/2) of the stem point. Reading cells split up / under / down by the nearest deck (half its OSM width, 8 m if untagged, counts as under). A deck more than max(5W, 100 m) from the gauge is marked far. Error = G3 high-flow site error (fast/results/20261209_035239).

| Site | bridge site | deck crossings (m) | gauge (off stem) | reading cells mean [min…max] | gauge − deck (m) | reading cells | head drop across deck (m) | slope drop over 2W (m) | WSE up / at / down gauge | WSE reading cells / scored level | G3 error (m) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| MN 05063398 | yes | 833 | 848 (28 m off) | 865 [794…988] | 15 | downstream (24 up / 4 under / 35 down) | 0.75 | 0.1 | — / — / 294.26 | 294.56 / 294.318 | +0.48 |
| WV 03202750 | yes | 629 | 707 (46 m off) | 704 [656…752] | 78 | downstream (0 up / 0 under / 56 down) | 0.08 | 0.13 | 349.42 / 349.41 / 349.42 | 349.42 / 349.417 | +0.60 |
| NH 010965852 | yes | 940, 2151, 2622 | 964 (44 m off) | 996 [923…1078] | 24 | downstream (8 up / 5 under / 44 down) | 0.47 | 0.08 | 49.57 / 49.61 / 49.65 | 49.66 / 49.6205 | +0.74 |
| TN 03431060 | yes | 92, 108, 1246, 3624, 3637 | 1250 (8 m off) | 1276 [1256…1298] | 4 | downstream (0 up / 0 under / 200 down) | 0.02 | 0.05 | 136.89 / 136.89 / 136.87 | 136.85 / 136.845 | +0.54 |
| NY 04276842 |  | 316, 1127, 2149 | 1044 (1 m off) | 1048 [993…1101] | -83 | upstream face (58 up / 0 under / 0 down) | 0.79 | 0.41 | 68.21 / 67.7 / 67.74 | 67.91 / 67.8815 | +1.12 |
| CO 09143000 |  | — | 285 (60 m off) | 283 [241…323] | — | no deck on the stem | — | 1.59 | — / — / — | 2513.19 / 2512.843 | -0.29 |
| SD 06402430 |  | — | 155 (19 m off) | 155 [99…209] | — | no deck on the stem | — | 0.51 | — / — / — | 1254.84 / 1254.871 | -0.34 |
| AL 0242354750 |  | 503, 1057 | 1048 (5 m off) | 1046 [988…1106] | -9 | upstream face (40 up / 5 under / 26 down) | -0.01 | 0.04 | 133.68 / 133.65 / 133.67 | 133.7 / 133.677 | -0.12 |
| PA 01452000 |  | 528, 540, 1626, 2532, 2985 | 483 (42 m off) | 479 [423…534] | -45 | upstream face (52 up / 4 under / 2 down) | 0.02 | 0.06 | — / 80.23 / 80.05 | 80.23 / 80.248 | -0.04 |
| CA 10265150 |  | 2276 | 1022 (35 m off) | 1014 [926…1082] | -1254 | no deck within 5W (75 up / 0 under / 0 down) | (0.64, far) | 0.21 | 2120 / 2119.87 / 2119.74 | 2119.58 / 2119.612 | -0.46 |
