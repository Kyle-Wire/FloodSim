#!/bin/bash
# River P9 hold (11 Dec 2026). Back of the flood GPU queue, behind: LaPlace tide, compound probe, tidal TI, ponding
# probes 4 and 5, surge probe 4 (which itself waits for all the others). Starts when surge probe 4 logs its closing line.
# To start it at once (only when told to move it up): touch /c/Users/kylew/sparc-live/hold-p9.GO (still goes through wait_for_gpu).
# To stop it: touch /c/Users/kylew/sparc-live/hold-p9.STOP. Start it with only this path on the command line.
S=/c/Users/kylew/sparc-live; L=$S/logs/Flood--c2-fast.log
say() { echo "$(date -u +%FT%TZ)  P9 hold: $*" >> "$L"; }
say "armed, pid $$: 3 runs (MN, NH, PA; G36S, reach 600 m), waiting at the back of the flood GPU queue"
until grep -q '^ALL_DONE' "$S/logs/Flood--surge-probe4.log" 2>/dev/null; do
  [ -e "$S/hold-p9.STOP" ] && { say "stopped by its STOP file; nothing started"; exit 0; }
  [ -e "$S/hold-p9.GO" ] && { say "moved up by its GO file"; break; }
  sleep 60
done
say "starting, through wait_for_gpu"
cd /c/Users/kylew/FloodSim-c2 || exit 1
export CHI=/c/Users/kylew/Desktop/CHI-runner PROBE=1 VARIANT=G36S SKIP_WAIT=1 SKIP_BUILD=1 SURVEY_REACH=600 FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm
C2_PROBE="05063398 010965852 01452000" bash benchmarks/cycles/c2/fast/run.sh > /dev/null 2>&1; say "run ended rc=$?"
