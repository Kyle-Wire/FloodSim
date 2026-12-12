#!/usr/bin/env bash
# Cycle 2 fast loop on THE-COW (../FASTLOOP.md). Builds the projects first (CPU, network), then waits for the riverbed
# thread's BED-3 A2 queue to end (ALL_DONE or FAILED in Flood--bed3-dev.log, no bed3 process), then CHI
# tools/gate2/wait_for_gpu.sh, then runs the queue: G1 on every DEV site, main at CO (a reproduction check of RT-3 A),
# G12 at the four bridge sites. Checkpointed (run-queue skips scored projects); a failed queue is retried up to 3 times.
# Logs to SPARC Live as Flood--c2-fast.log. Detached (Git Bash):
#   cd /c/Users/kylew/FloodSim-c2 && CHI=/c/Users/kylew/Desktop/CHI-runner nohup bash benchmarks/cycles/c2/fast/run.sh > /dev/null 2>&1 &
set -uo pipefail
FS="$(cd "$(dirname "$0")/../../../.." && pwd)"; CHI="${CHI:-/c/Users/kylew/Desktop/CHI-runner}"
LOGS="${SPARC_LIVE_LOGS:-/c/Users/kylew/sparc-live/logs}"; LOG="$LOGS/Flood--c2-fast.log"; BED="$LOGS/Flood--bed3-dev.log"
say() { echo "$(date -u +%FT%TZ)  $*" | tee -a "$LOG"; }
cd "$FS"
say "c2 fast loop: FloodSim $(git rev-parse --short HEAD) on $(git rev-parse --abbrev-ref HEAD), pid $$"
SITES=(09143000 06402430 0242354750 05063398 03202750 01452000 04276842 010965852 03431060 10265150)
BRIDGE=(05063398 03202750 010965852 03431060)
# PROBE=1 (Kyle, 8 Dec 18:42Z: quick signal tests): G1 only at 4 short sites, 2 low readers, 1 bridge site, 1 high reader
PROBE_SITES=(${C2_PROBE:-09143000 06402430 03202750 04276842}); PV="${VARIANT:-G1}"  # amendment P2: VARIANT=G3
if [[ "${PROBE:-}" == 1 && "${SKIP_BUILD:-}" != 1 ]]; then
  for s in "${PROBE_SITES[@]}"; do node benchmarks/cycles/c2/fast/build.mjs --site "$s" --variant "$PV" 2>&1 | tee -a "$LOG"; done
elif [[ "${SKIP_BUILD:-}" != 1 ]]; then
  for s in "${SITES[@]}"; do node benchmarks/cycles/c2/fast/build.mjs --site "$s" --variant G1 2>&1 | tee -a "$LOG"; done
  node benchmarks/cycles/c2/fast/build.mjs --site 09143000 --variant main 2>&1 | tee -a "$LOG"
  for s in "${BRIDGE[@]}"; do node benchmarks/cycles/c2/fast/build.mjs --site "$s" --variant G12 2>&1 | tee -a "$LOG"; done
fi
[[ "${1:-}" == "--build-only" ]] && { say "build only: done"; exit 0; }
others() { powershell.exe -NoProfile -Command "@(Get-CimInstance Win32_Process | Where-Object { \$_.Name -match 'node|bash' -and \$_.CommandLine -match 'bed3' }).Count" 2>/dev/null | tr -d '\r '; }
say "waiting for the riverbed A2 queue to end (ALL_DONE/FAILED in its log, no bed3 process)"
while [[ "${SKIP_WAIT:-}" != 1 ]]; do
  grep -q "PAUSED for c2" "$BED" 2>/dev/null && { say "riverbed queue paused for c2"; break; }
  done_=0; grep -qE "ALL_DONE|FAILED after" "$BED" 2>/dev/null && done_=1
  n=$(others); [[ "$done_" == 1 && "${n:-1}" == "0" ]] && break
  sleep 300
done
Q=(); if [[ "${PROBE:-}" == 1 ]]; then for s in "${PROBE_SITES[@]}"; do Q+=("C2 $s $PV"); done; export C2_SITES="${PROBE_SITES[*]}"
else for s in "${SITES[@]}"; do Q+=("C2 $s G1"); done; Q+=("C2 09143000 main"); for s in "${BRIDGE[@]}"; do Q+=("C2 $s G12"); done; fi
for attempt in 1 2 3; do
  bash "$CHI/tools/gate2/wait_for_gpu.sh" 48 2>&1 | tee -a "$LOG"
  { g=$?; [[ "$g" == 0 ]] || { echo "$(date -u +%FT%TZ)  GPU gate refused or gave up (rc=$g): not starting (rule 8)" | tee -a "$LOG"; exit "$g"; }; }
  node benchmarks/cycles/c2/fast/run-queue.mjs "${Q[@]}" 2>&1 | tee -a "$LOG"; rc=${PIPESTATUS[0]}
  if [[ "$rc" == 0 ]]; then node benchmarks/cycles/c2/fast/report.mjs 2>&1 | tee -a "$LOG"; say "ALL_DONE"; say "rc=0"; exit 0; fi
  say "queue FAILED (attempt $attempt of 3, rc=$rc); scored jobs are kept, retrying in 10 min"
  powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { \$_.Name -match 'chrome|msedge' -and \$_.CommandLine -match 'floodsim-batch' } | ForEach-Object { Stop-Process -Id \$_.ProcessId -Force }" 2>/dev/null
  sleep 600
done
say "FAILED after 3 attempts"; say "rc=1"; exit 1
