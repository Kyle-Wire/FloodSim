#!/usr/bin/env bash
# Storm surge probe 2, S2 stage (Kyle, 10 Dec 08:22-08:23 ET: blend runs first, then the street ponding probe goes in
# between): the 4 S2 runs (wlGuard + wlBlend) only, then this launcher exits with "S2 stage done". The two big A boxes
# (CT-1375--1821, NY-1363--1839) are started later by a separate hold loop once pluvial probe 2 is done. Scored runs are
# skipped. CHI tools/gate2/wait_for_gpu.sh first; the queue is tried up to 3 times. Logs to Flood--surge-probe2.log.
#   cd /c/Users/kylew/FloodSim-surge && SKIP_WAIT=1 nohup bash benchmarks/surge/run-probe2-s2first.sh > /dev/null 2>&1 &
set -uo pipefail
FS="$(cd "$(dirname "$0")/../.." && pwd)"; CHI="${CHI:-/c/Users/kylew/Desktop/CHI-runner}"
LOGS="${SPARC_LIVE_LOGS:-/c/Users/kylew/sparc-live/logs}"; LOG="$LOGS/Flood--surge-probe2.log"
export FLOODSIM_OSM_DIR="${FLOODSIM_OSM_DIR:-C:/Users/kylew/sparc-data/osm}"
say() { echo "$(date -u +%FT%TZ)  $*" | tee -a "$LOG"; }
cd "$FS"
say "surge probe 2, S2 stage: FloodSim $(git rev-parse --short HEAD), pid $$, 4 runs (the 2 big A boxes wait for pluvial probe 2)"
Q=("Surge NJ-1348--1856 S2" "Surge NJ-1348--1857 S2" "Surge CT-1372--1828 S2" "Surge CT-1371--1835 S2")
for attempt in 1 2 3; do
  bash "$CHI/tools/gate2/wait_for_gpu.sh" 48 2>&1 | tee -a "$LOG"
  { g=$?; [[ "$g" == 0 ]] || { echo "$(date -u +%FT%TZ)  GPU gate refused or gave up (rc=$g): not starting (rule 8)" | tee -a "$LOG"; exit "$g"; }; }
  # run.mjs ends with ALL_DONE / rc=; this stage is not the end of the probe, so those lines are renamed
  node benchmarks/surge/run.mjs "${Q[@]}" 2>&1 | sed -u 's/ALL_DONE/S2 stage done/; s/^rc=/S2 stage rc=/' | tee -a "$LOG"; rc=${PIPESTATUS[0]}
  if [[ "$rc" == 0 ]]; then echo "surge's 4 gauge-blend runs finished $(date -u +%FT%TZ)" > "$LOGS/pluvial-probe2.go"; echo "blend runs done, holding for pluvial ALL_DONE" >> "$LOG"; exit 0; fi
  say "S2 stage FAILED (attempt $attempt of 3, rc=$rc); scored runs are kept, retrying in 10 min"
  sleep 600
done
say "S2 stage FAILED after 3 attempts"; exit 1
