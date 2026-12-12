#!/usr/bin/env bash
# Storm surge fast-loop probe on THE-COW (FASTLOOP.md): 4 runs (NY, CT, NJ at A; NJ at S1). Queues behind the coastal
# probe 2 (run-coastal2.sh) so it never jumps it, then CHI tools/gate2/wait_for_gpu.sh, then run.mjs (skips scored
# projects, so a relaunch resumes). A failed queue is retried up to 2 more times. Logs to SPARC Live as
# Flood--surge-probe.log. Detached (Git Bash):
#   cd /c/Users/kylew/FloodSim-surge && nohup bash benchmarks/surge/run-probe.sh > /dev/null 2>&1 &
set -uo pipefail
FS="$(cd "$(dirname "$0")/../.." && pwd)"; CHI="${CHI:-/c/Users/kylew/Desktop/CHI-runner}"
LOGS="${SPARC_LIVE_LOGS:-/c/Users/kylew/sparc-live/logs}"; LOG="$LOGS/Flood--surge-probe.log"
say() { echo "$(date -u +%FT%TZ)  $*" | tee -a "$LOG"; }
cd "$FS"
say "surge probe: FloodSim $(git rev-parse --short HEAD) on $(git rev-parse --abbrev-ref HEAD), pid $$"
Q=("Surge NY-1356--1850 A" "Surge CT-1372--1828 A" "Surge NJ-1348--1856 A" "Surge NJ-1348--1856 S1")
ahead() { powershell.exe -NoProfile -Command "@(Get-CimInstance Win32_Process | Where-Object { \$_.Name -match 'bash' -and \$_.CommandLine -match 'run-coastal2' }).Count" 2>/dev/null | tr -d '\r '; }
say "queued behind coastal probe 2 (run-coastal2.sh) until it exits"
while [[ "${SKIP_WAIT:-}" != 1 ]]; do n=$(ahead); [[ "${n:-1}" == "0" ]] && break; sleep 300; done
for attempt in 1 2 3; do
  bash "$CHI/tools/gate2/wait_for_gpu.sh" 48 2>&1 | tee -a "$LOG"
  { g=$?; [[ "$g" == 0 ]] || { echo "$(date -u +%FT%TZ)  GPU gate refused or gave up (rc=$g): not starting (rule 8)" | tee -a "$LOG"; exit "$g"; }; }
  node benchmarks/surge/run.mjs "${Q[@]}" 2>&1 | tee -a "$LOG"; rc=${PIPESTATUS[0]}
  [[ "$rc" == 0 ]] && exit 0
  say "queue FAILED (attempt $attempt of 3, rc=$rc); scored jobs are kept, retrying in 10 min"
  sleep 600
done
say "FAILED after 3 attempts"; say "rc=1"; exit 1
