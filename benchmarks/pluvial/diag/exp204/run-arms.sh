#!/usr/bin/env bash
# EXP-2026-204 arms P and O (CPU only, never the GPU): pipe-coupled replay, real basins (S1 rule), October 2025 storm, 0-61200 s, 6 at once.
# P: every circular pipe diameter x0.5. O: every outfall held at a fixed head 0.5 m below its street. Linden keeps the tide (STIDE); in arm O
# the fixed head replaces the tide at its outfall and the 96 surface edge cells keep the tide.
# No mid-run checkpoint (SWMM state is not saved): re-running this script skips finished runs and restarts unfinished ones from 0.
# bash run-arms.sh            the 6 runs       bash run-arms.sh probe   the 10-min probes (no live log)
export PATH="/usr/bin:/mingw64/bin:/c/Program Files/nodejs:/c/Python314:$PATH"; export FLOODSIM_OFFLINE=all
cd /c/Users/kylew/FloodSim-pluvial || exit 1
D=benchmarks/pluvial/diag/exp204; L=/c/Users/kylew/sparc-live/logs/Flood--pluvial-exp204.log; P="C:/Users/kylew/Documents/FloodSim Projects"; END=61200
if [ "$1" = probe ]; then L=/c/Users/kylew/sparc-live/logs/Flood--pluvial-exp204-arm-probes.log; END=600; D2=$D/probe/arm-; else D2=$D/; fi
declare -A R=([bell]="$P/PLUV-Q-bell-blvd-northern-blvd-2k-2025-10-30/runs/2026-12-10_180829_2025-10-30-Existing-conditions"
  [wallabout]="$P/PLUV-BK-wallabout-st-throop-ave-1-2025-10-30/runs/2026-12-10_111430_2025-10-30-Existing-conditions"
  [linden]="$P/PLUV-Q-whitestone-expressway-lind-2025-10-30/runs/2026-12-10_172544_2025-10-30-Existing-conditions")
J=(bell-P bell-O wallabout-P wallabout-O linden-P linden-O); N=${#J[@]}; u() { date -u +%Y-%m-%dT%H:%M:%SZ; }
[ -f "$L" ] || echo "Flood EXP-2026-204 arms P (pipes x0.5) and O (outfalls 0.5 m below street), CPU pipe-coupled replay, real basins, ${END} s (thread: Improve street ponding under the new standard): $N jobs" > "$L"
echo "$(u)  start/resume, pid $$" >> "$L"
fin() { grep -q '"swmm_continuity"' "$D2$1.json" 2>/dev/null; }
declare -A PID T0; n=0
for j in "${J[@]}"; do n=$((n+1)); if fin $j; then echo "$(u)  job $n of $N already done: $j" >> "$L"; continue; fi
  s=${j%-*}; a=${j#*-}; E=(INLETS=real); [ $a = P ] && E+=(PIPES=0.5) || E+=(OUTHEAD=0.5); [ $s = linden ] && E+=(STIDE=1)
  env "${E[@]}" node $D/exp204-coupled.mjs "${R[$s]}" $D2$j.json $END > $D2$j.log 2>&1 & PID[$j]=$!; T0[$j]=$(date +%s); echo "$(u)  job $n of $N started: $j (pid ${PID[$j]}; ${E[*]})" >> "$L"; done
fail=0; last=0
while :; do left=0
  for j in "${!PID[@]}"; do p=${PID[$j]}; [ -z "$p" ] && continue
    if kill -0 $p 2>/dev/null; then left=$((left+1)); else wait $p; rc=$?; PID[$j]=; k=0; for x in "${!J[@]}"; do [ "${J[$x]}" = $j ] && k=$((x+1)); done
      if [ $rc -eq 0 ] && fin $j; then echo "$(u)  job $k of $N done in $(( $(date +%s) - ${T0[$j]} )) s: $j" >> "$L"; else fail=$rc; [ $fail -eq 0 ] && fail=9; echo "$(u)  job $k of $N FAILED rc=$rc: $j (see $D2$j.log)" >> "$L"; fi; fi; done
  [ $left -eq 0 ] && break
  now=$(date +%s); if [ $((now-last)) -ge 600 ]; then last=$now; s=""; for j in "${J[@]}"; do h=$(grep -oE '^t [0-9.]+' $D2$j.log 2>/dev/null | tail -1 | cut -c3-); s="$s $j ${h:-0}h"; done; echo "$(u)  sim hours of 17:$s" >> "$L"; fi
  sleep 5; done
if [ $fail -eq 0 ]; then echo "$(u)  ALL_DONE rc=0" >> "$L"; else echo "$(u)  FAILED rc=$fail" >> "$L"; fi
