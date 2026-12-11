#!/usr/bin/env bash
# Storm surge fast-loop probe 3 on THE-COW (FASTLOOP.md amendment P3, Kyle's OK 10 Dec 10:55 ET): variant S4
# (wlGuard + wlLiftM from the nearest USGS Sandy storm-tide sensors, data/sensor-lift.json) at the three sites with
# edge-limited or dry marks: CT-1371--1835 (+0.282 m), NJ-1348--1857 (+0.491 m), NJ-1348--1856 (+0.413 m).
# Started by a hold loop once tidal TSH3 and street ponding probe 3 have finished; CHI wait_for_gpu first, then one
# run at a time, the queue tried up to 3 times (scored runs are skipped). Logs to Flood--surge-probe3.log, which always
# ends with "ALL_DONE rc=0" or "ALL_DONE rc=<n> FAILED" (the river G36 chain waits for that line); run.mjs's own
# ALL_DONE / rc= lines are renamed so only the last line carries it.
#   cd /c/Users/kylew/FloodSim-surge && nohup bash benchmarks/surge/run-probe3.sh > /dev/null 2>&1 &
set -uo pipefail
FS="$(cd "$(dirname "$0")/../.." && pwd)"; CHI="${CHI:-/c/Users/kylew/Desktop/CHI-runner}"
LOGS="${SPARC_LIVE_LOGS:-/c/Users/kylew/sparc-live/logs}"; LOG="$LOGS/Flood--surge-probe3.log"
export FLOODSIM_OSM_DIR="${FLOODSIM_OSM_DIR:-C:/Users/kylew/sparc-data/osm}"
say() { echo "$(date -u +%FT%TZ)  $*" | tee -a "$LOG"; }
rc=9
finish() { if [[ "$rc" == 0 ]]; then echo "ALL_DONE rc=0" >> "$LOG"; else echo "ALL_DONE rc=$rc FAILED" >> "$LOG"; fi; }
trap finish EXIT
cd "$FS"
say "surge probe 3 (S4 sensor lift): FloodSim $(git rev-parse --short HEAD), pid $$, 3 runs"
Q=("Surge CT-1371--1835 S4" "Surge NJ-1348--1857 S4" "Surge NJ-1348--1856 S4")
for attempt in 1 2 3; do
  if ! bash "$CHI/tools/gate2/wait_for_gpu.sh" 48 2>&1 | tee -a "$LOG"; then rc=2; say "GPU gate gave up"; break; fi
  node benchmarks/surge/run.mjs "${Q[@]}" 2>&1 | sed -u 's/ALL_DONE/queue done/; s/^rc=/queue rc=/' | tee -a "$LOG"; rc=${PIPESTATUS[0]}
  [[ "$rc" == 0 ]] && break
  say "probe 3 attempt $attempt of 3 failed (rc=$rc); scored runs are kept"
  [[ "$attempt" -lt 3 ]] && sleep 600
done
exit "$rc"
