#!/usr/bin/env bash
# Storm surge fast-loop probe 4 on THE-COW (FASTLOOP.md amendment P4, Kyle's OK 10 Dec 20:42 ET): variant S5
# (S4 without sensors flagged peak suspect, data/sensor-lift-v2.json) at the two Keyport sites:
# NJ-1348--1857 (+0.670 m) and NJ-1348--1856 (+0.695 m).
# Started by a hold script (back of the flood GPU queue); CHI wait_for_gpu first, then one
# run at a time, the queue tried up to 3 times (scored runs are skipped). Logs to Flood--surge-probe4.log, which always
# ends with "ALL_DONE rc=0" or "ALL_DONE rc=<n> FAILED"; run.mjs's own
# ALL_DONE / rc= lines are renamed so only the last line carries it.
#   cd /c/Users/kylew/FloodSim-surge && nohup bash benchmarks/surge/run-probe4.sh > /dev/null 2>&1 &
set -uo pipefail
FS="$(cd "$(dirname "$0")/../.." && pwd)"; CHI="${CHI:-/c/Users/kylew/Desktop/CHI-runner}"
LOGS="${SPARC_LIVE_LOGS:-/c/Users/kylew/sparc-live/logs}"; LOG="$LOGS/Flood--surge-probe4.log"
export FLOODSIM_OSM_DIR="${FLOODSIM_OSM_DIR:-C:/Users/kylew/sparc-data/osm}"
say() { echo "$(date -u +%FT%TZ)  $*" | tee -a "$LOG"; }
rc=9
finish() { if [[ "$rc" == 0 ]]; then echo "ALL_DONE rc=0" >> "$LOG"; else echo "ALL_DONE rc=$rc FAILED" >> "$LOG"; fi; }
trap finish EXIT
cd "$FS"
say "surge probe 4 (S5 sensor lift v2): FloodSim $(git rev-parse --short HEAD), pid $$, 2 runs"
Q=("Surge NJ-1348--1857 S5" "Surge NJ-1348--1856 S5")
for attempt in 1 2 3; do
  if ! bash "$CHI/tools/gate2/wait_for_gpu.sh" 48 2>&1 | tee -a "$LOG"; then rc=2; say "GPU gate gave up"; break; fi
  node benchmarks/surge/run.mjs "${Q[@]}" 2>&1 | sed -u 's/ALL_DONE/queue done/; s/^rc=/queue rc=/' | tee -a "$LOG"; rc=${PIPESTATUS[0]}
  [[ "$rc" == 0 ]] && break
  say "probe 4 attempt $attempt of 3 failed (rc=$rc); scored runs are kept"
  [[ "$attempt" -lt 3 ]] && sleep 600
done
exit "$rc"
