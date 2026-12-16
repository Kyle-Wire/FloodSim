#!/usr/bin/env bash
# EXP-2026-417 A1, CPU reference step. Waits for run-exp417.sh to close its log (ALL_DONE rc=0; stops if it failed), then:
#   run -0003 (GPU, one queue claim): exp417-ref.mjs gpu on copies of S7E0 (off) and S7E (on), 3 simulated hours each,
#     cut at 40 min wall each; raw captures to $SPARC_DATA/scratch/<run_id>/
#   run -0004 (CPU, tools/os/launch.sh): CPUSolver on the inputs captured from the off copy (the on copy's are checked equal)
#   powershell Start-Process detached: bash benchmarks/surge/run-exp417-ref.sh
set -uo pipefail
FS="$(cd "$(dirname "$0")/../.." && pwd)"; CHI="${CHI:-/c/Users/kylew/Desktop/CHI-exp417}"
LOGS=/c/Users/kylew/sparc-live/logs; MAIN="$LOGS/Flood--FLOOD-VDSANDYM-20261216-0005.log"
RID=FLOOD-VDSANDYM-20261216-0011; CRID=FLOOD-VDSANDYM-20261216-0012; LOG="$LOGS/Flood--$RID.log"
OUT=C:/Users/kylew/sparc-data/scratch/$RID; mkdir -p "$OUT"
export SPARC_PYTHON=python SPARC_EXP=FloodSim/EXP-2026-417 SPARC_RUN_ID=$RID SPARC_LIVE_LOG="$LOG" FLOODSIM_OSM_DIR="${FLOODSIM_OSM_DIR:-C:/Users/kylew/sparc-data/osm}"
RUNS() { python -X utf8 "$CHI/tools/os/runs.py" "$@" --by "storm surge EXP-417 runner" >/dev/null 2>&1; }
PROFS() { powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { \$_.ProcessId -ne \$PID -and \$_.CommandLine -match 'floodsim-batch-[A-Za-z0-9]+' } | ForEach-Object { if (\$_.CommandLine -match 'floodsim-batch-[A-Za-z0-9]+') { \$Matches[0] } } | Sort-Object -Unique" 2>/dev/null | tr -d '\r'; }
say() { echo "$(date -u +%FT%TZ)  $*" | tee -a "$LOG"; }
rc=9; hb=
finish() { [[ -n "$hb" ]] && kill "$hb" 2>/dev/null; python -X utf8 "$CHI/tools/gate2/gpu_queue.py" release FloodSim/EXP-2026-417 2>&1 | tee -a "$LOG"; [[ "$rc" != 0 ]] && RUNS update "$RID" --status failed --notes "ref launcher rc=$rc"
  if [[ "$rc" == 0 ]]; then say "ALL_DONE"; echo "ALL_DONE rc=0" >> "$LOG"; else say "FAILED rc=$rc"; echo "ALL_DONE rc=$rc FAILED" >> "$LOG"; fi; }
trap finish EXIT
trap 'rc=143; exit 143' TERM INT HUP
cd "$FS"
( while sleep 1200; do echo "$(date -u +%FT%TZ)  heartbeat: EXP-2026-417 ref launcher pid $$ alive" >> "$LOG"; done ) & hb=$!
say "EXP-2026-417 CPU-reference step, FloodSim $(git rev-parse --short HEAD), pid $$: waiting for the two main runs to close"
while :; do
  last=$(grep -E '^ALL_DONE rc=' "$MAIN" | tail -1)
  [[ -n "$last" ]] && break; sleep 60
done
[[ "$last" == "ALL_DONE rc=0" ]] || { say "main runs closed with '$last': reference not started"; rc=8; exit 8; }
say "waiting for compound EXP-2026-523 and Core EXP-2026-712 to leave the GPU queue (coordinator, 16 Dec 13:49Z)"
while python -X utf8 "$CHI/tools/gate2/gpu_queue.py" list 2>/dev/null | grep -qE 'EXP-2026-(523|712)'; do sleep 60; done
say "523 and 712 are out of the queue"
RUNS update "$RID" --status queued
bash "$CHI/tools/gate2/wait_for_gpu.sh" 12 2>&1 | tee -a "$LOG"; g=${PIPESTATUS[0]}
[[ "$g" == 0 ]] || { say "GPU gate rc=$g"; rc=2; exit 2; }
RUNS update "$RID" --status running
for v in "S7E0 off" "S7E on"; do read -r V SE <<< "$v"
  say "[ref] GPU 3 h probe: Surge CT-1371--1835 $V (stageEdge $SE)"
  before=$(PROFS)
  timeout -s KILL 2700 node benchmarks/surge/exp417-ref.mjs gpu "Surge CT-1371--1835 $V" "$OUT/gpu-$SE.json" 2>&1 | tee -a "$LOG"; r=${PIPESTATUS[0]}
  left=$(PROFS | grep -vxF -f <(printf '%s\n' "$before") || true)
  if [[ -n "$left" ]]; then say "[ref] browser profile(s) left after the probe: $(echo $left): killing them"; for pf in $left; do powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { \$_.ProcessId -ne \$PID -and \$_.CommandLine -and \$_.CommandLine.Contains('$pf') } | ForEach-Object { Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" >/dev/null 2>&1; done
    sleep 3; [[ -z "$(PROFS | grep -vxF -f <(printf '%s\n' "$before") || true)" ]] && say "[ref] left-over browser closed" || { say "[ref] browser still open after kill: stopping"; rc=9; exit 9; }; fi
  [[ "$r" == 0 ]] || { say "[ref] GPU probe $SE FAILED rc=$r"; rc=4; exit 4; }
done
RUNS update "$RID" --status completed --artifact "$OUT/gpu-off.json:EXPERIMENTAL" --artifact "$OUT/gpu-on.json:EXPERIMENTAL"
python -X utf8 "$CHI/tools/gate2/gpu_queue.py" release FloodSim/EXP-2026-417 2>&1 | tee -a "$LOG"
say "[ref] GPU probes done; starting the CPU reference as $CRID"
bash "$CHI/tools/os/launch.sh" "$CRID" Flood -- node benchmarks/surge/exp417-ref.mjs cpu "$OUT/gpu-off.json" "$OUT/cpu.json" 2>&1 | tee -a "$LOG"
rc=0; exit 0
