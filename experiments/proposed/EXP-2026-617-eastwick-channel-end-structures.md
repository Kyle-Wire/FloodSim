# EXP-2026-617: What open data says about the culvert or tide gate at the Eastwick channel end  (short proposal, T0)

Model / component: FloodSim tide edge on land (sea-level rise), terrain input   Owner (thread): "Improve sea-level rise flooding, cycle 6"   Date: 16 Dec 2026   Status: Proposed (standing approval, rule 9)
Region: northeast-1, `philadelphia-pa`.   Champion: none   Flood type: sea-level rise

Background. EXP-615: the Eastwick / Tinicum hollow (3.5 km², 1 m spill S 2.33 m) is not reached at 2100 Intermediate
(W 2.28 m); its spill cell is the end of a low channel against an embankment (~39.8945 N, 75.2239 W), where an unseen
culvert, tide gate or pump decides. The report rule carries a channel-end flag for such places.

1. **Question.** Do open, commercial-use data map a water path through that embankment (USGS NHD High Resolution HU8
   02040202 flowlines of type Connector 334 / Underground Conduit 420 / Pipeline 428, NHD Gate / Dam lines and points;
   prd-tnm.s3.amazonaws.com, public domain), and how far does it lower the hollow's effective spill if the path is open
   (no gate)? The bound: burn each mapped conduit within 300 m of the hollow to the lower of its two end grounds and rerun
   the connected fill on the 1 m mosaic. Kills H-617 "Eastwick stays dry at 2100 Int on the land surface" if an open
   mapped conduit lowers S below 2.28 m.
2. **Prediction.** NHD maps at least one connector through the embankment (Darby / Cobbs Creek system). Burning it lowers
   S below 2.28 m (the hollow then fills from the channel), so Eastwick's 2100 Int class depends on a gate the data
   do not show: the flag stays, worded as "reached at 2100 Intermediate if the culvert has no tide gate".
   NHD has no Gate feature there (gates are rarely mapped).
3. **Test.** T0, cloud CPU. NHD HU8 shapefile + the phl-camden 1 m mosaic (EXP-615 tiles). Bucket: DEV (terrain only).
4. **Pass line.** Reported as a finding either way: PASS (informative) if NHD shows a mapped path within 300 m of the
   spill cell and the burned S is computed; FAIL if NHD shows none there (the flag then rests on the terrain only).
5. **Cost.** < 30 min cloud CPU after the tiles are down (10 GB). Standing approval (rule 9).

## Result (append only, never edit the lines above)
16 Dec 2026 ~19:20Z, cloud CPU. USGS NHD HU8 02040202 and 02040201 shapefiles (NHDFlowline, NHDLine, NHDPoint) within
~2.5 km of the spill cell (39.8945 N, 75.2239 W). **FAIL by the line: NHD maps no water path within 300 m.** The nearest
flowline is the Schuylkill River's artificial path about 1.0 km away; the nearest Connector (334) about 2.1 km; no
Gate, Dam or Pipeline feature nearby (distances from degree offsets, approximate). So there is nothing to burn there and
the burned spill was not computed (EXP-618's region-wide burn leaves Eastwick's spill at 2.33 m with every mapped
conduit open). The channel-end flag rests on the terrain alone. Whether a culvert, tide gate or pump sits at that
channel end needs a source NHD does not have (a Kyle-approved open dataset or a site look); City of Philadelphia data
stays off limits.
