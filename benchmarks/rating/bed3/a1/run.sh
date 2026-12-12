#!/usr/bin/env bash
# BED-3 A1 on THE-COW (../PROTOCOL.md): waits for the c1 rehearsal to end ("queue done" in Flood--c1-rehearsal.log and
# no rehearsal/rt3 node or shell left), then CHI tools/gate2/wait_for_gpu.sh, then the A1 jobs one at a time (A2: 8 jobs, 4 sites)
# (a1/run-queue.mjs). Checkpointed: run-queue skips projects already scored, so a restart resumes; a failed queue is
# retried up to 3 times (each after wait_for_gpu). Logs to SPARC Live as Flood--bed3-dev.log. Detached:
#   cd /c/Users/kylew/FloodSim-bed3 && CHI=/c/Users/kylew/Desktop/CHI-runner nohup bash benchmarks/rating/bed3/a1/run.sh > /dev/null 2>&1 &
set -uo pipefail
FS="$(cd "$(dirname "$0")/../../../.." && pwd)"; CHI="${CHI:-/c/Users/kylew/Desktop/CHI-runner}"
LOGS="${SPARC_LIVE_LOGS:-/c/Users/kylew/sparc-live/logs}"; LOG="$LOGS/Flood--bed3-dev.log"; REH="$LOGS/Flood--c1-rehearsal.log"
say() { echo "$(date -u +%FT%TZ)  $*" | tee -a "$LOG"; }
cd "$FS"
say "BED-3 A1 launcher: FloodSim $(git rev-parse --short HEAD) on $(git rev-parse --abbrev-ref HEAD), pid $$"
others() { powershell.exe -NoProfile -Command "@(Get-CimInstance Win32_Process | Where-Object { \$_.Name -match 'node|bash' -and \$_.CommandLine -match 'rehearse|rt3\.sh|rt3[\\/]run-dry' -and \$_.CommandLine -notmatch 'bed3' }).Count" 2>/dev/null | tr -d '\r '; }
say "waiting for the c1 rehearsal to end (queue done in its log, no rehearsal/rt3 process)"
while :; do
  done_=0; grep -q "queue done" "$REH" 2>/dev/null && done_=1
  n=$(others); [[ "$done_" == 1 && "${n:-1}" == "0" ]] && break
  sleep 300
done
say "c1 rehearsal over; waiting for the GPU"
for attempt in 1 2 3; do
  bash "$CHI/tools/gate2/wait_for_gpu.sh" 48 2>&1 | tee -a "$LOG"
  { g=$?; [[ "$g" == 0 ]] || { echo "$(date -u +%FT%TZ)  GPU gate refused or gave up (rc=$g): not starting (rule 8)" | tee -a "$LOG"; exit "$g"; }; }
  node benchmarks/rating/bed3/a1/run-queue.mjs 2>&1 | tee -a "$LOG"; rc=${PIPESTATUS[0]}
  if [[ "$rc" == 0 ]]; then say "ALL_DONE"; say "rc=0"; exit 0; fi
  say "queue FAILED (attempt $attempt of 3, rc=$rc); scored jobs are kept, retrying in 10 min"
  powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { \$_.Name -match 'chrome|msedge' -and \$_.CommandLine -match 'floodsim-batch' } | ForEach-Object { Stop-Process -Id \$_.ProcessId -Force }" 2>/dev/null
  sleep 600
done
say "FAILED after 3 attempts"; say "rc=1"; exit 1
