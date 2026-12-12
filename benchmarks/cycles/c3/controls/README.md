# EXP-2026-105 data: mapped controls and crossings along the stem at the 23 DEV gauges

Data only. The river thread scores it in `experiments/proposed/EXP-2026-105-controls.md`. T1, CPU on THE-COW, 11 Dec 2026,
the 23 DEV gauges of `../../c2/bedproxy/rows.csv`. The gauge's stage, measurements and errors are not inputs. From each
`rt2/results/<id>.rt1.json`, only the gauge point, UTM zone and COMID are used.

Run: `py -3 -W ignore controls.py [site ...]` -> `controls.json`, `controls.csv`. SPARC Live log `Flood--river-exp105.log`.

## Window
The stem is the c2 `geo.py` snapped stem, the same as EXP-103 (`../dempos/dempos.py` imports the same functions). Stem metres
are counted from the stem point nearest the gauge, with + downstream. The window runs from -50 m to +200 m.

## Sources (each one's status is recorded per gauge in `sources`)
| source | what | match rule |
|---|---|---|
| `osm` controls | nodes and ways with waterway=weir, dam, lock_gate or waterfall, or man_made=weir | within 15 m of the stem window |
| `osm` crossings | highway and railway ways that cross the stem window: `bridge` if bridge=* (not no) or layer>0; `culvert` if tunnel=culvert; otherwise `road crossing, no bridge tag`. Also waterway ways with tunnel=culvert, and ford=yes, within 15 m | geometric crossing of the stem |
| `usgs` | Water Data API `monitoring-locations` record: every text field (station name, etc.), whole words flume, weir, control, dam, sill, riffle, bedrock (plural allowed) | station-level, `stem_m` 0 |
| `nid` | USACE National Inventory of Dams, public feature service `services2.arcgis.com/.../NID_v1/FeatureServer/0` | within 200 m of the stem window |
| `nbi` | FHWA National Bridge Inventory (`geo.dot.gov`, the c2 crossing screen's source). Waterway structures (item 42B service under 5-9), kind from item 43B (19 = culvert, else bridge) | within 30 m of the stem window |

**How OSM was read.** The brief named the Geofabrik extracts in `FLOODSIM_OSM_DIR` (C:/Users/kylew/sparc-data/osm). Only
New York, New Jersey and Connecticut are there, and New York is the only one of the 23 gauges' states among them. I did not
download the other 19 state extracts (several GB in total). For those gauges, OSM was read with one OSM API `map` call per
gauge for the small box around the stem window (api.openstreetmap.org/api/0.6/map, 22 calls, live OSM data; Overpass was not
used). New York was read from its extract. The `sources.osm` string names which one was used and how many nodes and ways
were in the box. OSM data © OpenStreetMap contributors, ODbL.

**USGS Stream Crossings DB (doi:10.5066/P9YX6KTB)** was not used. The brief allowed the c2 NBI/OSM crossing screens instead,
and those are what ran (NBI + OSM crossings above).

**Not covered.** The Water Data API record has no station-description narrative (the "control" paragraph is in the annual
water-data reports, not the API), so `usgs` sees the station name and the record's other text fields only.

## controls.csv columns
| column | meaning |
|---|---|
| `any_control_200m_down` | 1 if any control item is present: an `osm` control or `nid` dam at stem 0 to +200 m, or a `usgs` word (station-level) |
| `usgs_words` | matched words from the USGS record |
| `nearest_control_kind`, `nearest_control_stem_m`, `control_items` | nearest control item and its stem metres, and how many there are |
| `nearest_crossing_kind`, `nearest_crossing_stem_m`, `crossing_items` | the same for bridges, culverts, fords and untagged road crossings (-50 to +200 m) |
| `sources_ok`, `sources_failed`, `osm_how` | which sources answered, and how OSM was read |

`controls.json` lists every item per gauge: `{source, kind, tag_or_word, stem_m, off_stem_m, id/name}`.

## Run notes
All four sources answered at every gauge. No OSM weir, dam, lock_gate, waterfall or man_made=weir, and no NID dam, lies within
the window at any of the 23 gauges. The only control-word hit is the California station name (HOT C A FLUME).
