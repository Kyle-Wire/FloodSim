#!/usr/bin/env bash
# EXP-2026-202 (CPU only, never the GPU): 6 dip-catchment replays, real basins, intake x0.5 and x0.25, October 2025 storm, open rim, 17 h (61200 s), all at once.
# Re-running this script resumes: finished jobs are skipped, unfinished ones restart from their 30-min checkpoint.
export PATH="/usr/bin:/mingw64/bin:/c/Program Files/nodejs:/c/Python314:$PATH"; export FLOODSIM_OFFLINE=all
cd /c/Users/kylew/FloodSim-pluvial || exit 1
D=benchmarks/pluvial/diag/exp202; L=/c/Users/kylew/sparc-live/logs/Flood--pluvial-exp202.log; P="C:/Users/kylew/Documents/FloodSim Projects"
declare -A R=([linden]="$P/PLUV-Q-whitestone-expressway-lind-2025-10-30/runs/2026-12-10_172544_2025-10-30-Existing-conditions"
  [wallabout]="$P/PLUV-BK-wallabout-st-throop-ave-1-2025-10-30/runs/2026-12-10_111430_2025-10-30-Existing-conditions"
  [bell]="$P/PLUV-Q-bell-blvd-northern-blvd-2k-2025-10-30/runs/2026-12-10_180829_2025-10-30-Existing-conditions")
J=(bell-x0.5 bell-x0.25 linden-x0.5 linden-x0.25 wallabout-x0.5 wallabout-x0.25); N=${#J[@]}
u() { date -u +%Y-%m-%dT%H:%M:%SZ; }
[ -f "$L" ] || echo "Flood EXP-2026-202 real-basin intake x0.5 / x0.25, CPU dip replay, October 2025 storm (thread: Improve street ponding under the new standard): $N jobs" > "$L"
echo "$(u)  start/resume, pid $$" >> "$L"
fin() { grep -q '"closing_error_pct"' "$D/$1.json" 2>/dev/null && grep -q 'grates_within_60m' "$D/$1.json"; }
declare -A PID T0; n=0
for j in "${J[@]}"; do n=$((n+1)); if fin $j; then echo "$(u)  job $n of $N already done: $j" >> "$L"; continue; fi
  s=${j%-*}; a=${j#*-}; OPEN=1 INLETS=real INTAKE=${a#x} node benchmarks/pluvial/diag/exp201/exp201-replay.mjs "${R[$s]}" $D/$j.json 61200 >> $D/$j.log 2>&1 & PID[$j]=$!; T0[$j]=$(date +%s)
  echo "$(u)  job $n of $N started: $j (pid ${PID[$j]})" >> "$L"; done
fail=0; last=0
while :; do left=0
  for j in "${!PID[@]}"; do p=${PID[$j]}; [ -z "$p" ] && continue
    if kill -0 $p 2>/dev/null; then left=$((left+1)); else wait $p; rc=$?; PID[$j]=; k=0; for x in "${!J[@]}"; do [ "${J[$x]}" = $j ] && k=$((x+1)); done
      if [ $rc -eq 0 ] && fin $j; then echo "$(u)  job $k of $N done in $(( $(date +%s) - ${T0[$j]} )) s: $j" >> "$L"; else fail=$rc; [ $fail -eq 0 ] && fail=9; echo "$(u)  job $k of $N FAILED rc=$rc: $j (see $D/$j.log)" >> "$L"; fi; fi; done
  [ $left -eq 0 ] && break
  now=$(date +%s); if [ $((now-last)) -ge 600 ]; then last=$now; s=""; for j in "${J[@]}"; do h=$(grep -oE '^t [0-9.]+' $D/$j.log 2>/dev/null | tail -1 | cut -c3-); s="$s $j ${h:-0}h"; done; echo "$(u)  sim hours of 17:$s" >> "$L"; fi
  sleep 30; done
if [ $fail -eq 0 ]; then echo "$(u)  ALL_DONE rc=0" >> "$L"; else echo "$(u)  FAILED rc=$fail" >> "$L"; fi
