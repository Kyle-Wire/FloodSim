#!/usr/bin/env bash
# Storm surge fast-loop probe 2 on THE-COW (FASTLOOP.md amendment P2): 5 A runs at river and far-from-gauge Sandy sites,
# then 4 S2 runs (wlGuard + wlBlend). Queues behind the flood jobs already waiting when it was launched (tidal
# benchmarks/tidal/run.sh and the pluvial run-pluvial.sh wrappers), then CHI tools/gate2/wait_for_gpu.sh, then run.mjs
# (skips projects that already have a scored run, so a relaunch resumes). The queue is tried up to 3 times. Logs to
# SPARC Live as Flood--surge-probe2.log. Detached (Git Bash):
#   cd /c/Users/kylew/FloodSim-surge && nohup bash benchmarks/surge/run-probe2.sh > /dev/null 2>&1 &
set -uo pipefail
FS="$(cd "$(dirname "$0")/../.." && pwd)"; CHI="${CHI:-/c/Users/kylew/Desktop/CHI-runner}"
LOGS="${SPARC_LIVE_LOGS:-/c/Users/kylew/sparc-live/logs}"; LOG="$LOGS/Flood--surge-probe2.log"
export FLOODSIM_OSM_DIR="${FLOODSIM_OSM_DIR:-C:/Users/kylew/sparc-data/osm}"
say() { echo "$(date -u +%FT%TZ)  $*" | tee -a "$LOG"; }
cd "$FS"
say "surge probe 2: FloodSim $(git rev-parse --short HEAD) on $(git rev-parse --abbrev-ref HEAD), pid $$, 9 runs"
Q=("Surge NJ-1348--1857 A" "Surge CT-1371--1835 A" "Surge NY-1358--1851 A" "Surge CT-1375--1821 A" "Surge NY-1363--1839 A"
   "Surge NJ-1348--1856 S2" "Surge NJ-1348--1857 S2" "Surge CT-1372--1828 S2" "Surge CT-1371--1835 S2")
ahead() { powershell.exe -NoProfile -Command "@(Get-CimInstance Win32_Process | Where-Object { \$_.Name -match 'bash' -and \$_.CommandLine -match 'tidal/run\.sh|run-pluvial\.sh' }).Count" 2>/dev/null | tr -d '\r '; }
say "queued behind the tidal and pluvial wrappers until they exit"
while [[ "${SKIP_WAIT:-}" != 1 ]]; do n=$(ahead); [[ "${n:-1}" == "0" ]] && break; sleep 300; done
for attempt in 1 2 3; do
  bash "$CHI/tools/gate2/wait_for_gpu.sh" 48 2>&1 | tee -a "$LOG"
  { g=$?; [[ "$g" == 0 ]] || { echo "$(date -u +%FT%TZ)  GPU gate refused or gave up (rc=$g): not starting (rule 8)" | tee -a "$LOG"; exit "$g"; }; }
  node benchmarks/surge/run.mjs "${Q[@]}" 2>&1 | tee -a "$LOG"; rc=${PIPESTATUS[0]}
  [[ "$rc" == 0 ]] && exit 0
  say "queue FAILED (attempt $attempt of 3, rc=$rc); scored runs are kept, retrying in 10 min"
  sleep 600
done
say "FAILED after 3 attempts"; say "rc=1"; exit 1
