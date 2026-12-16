#!/usr/bin/env bash
# EXP-2026-211: the 5 trunk-head runs at once (CPU only, never the GPU), 0-72000 s, real basins (EXP-204 C's file), DEV storm 2025-10-30.
# Wallabout a = 0.35 / 0.70 / 1.00, Wallabout a = 0.70 with no rain (control N), Linden a = 0.70 (tide kept on its water, as EXP-204 C),
# A2: Wallabout S (toStream, stage held at each invert) and the free-outlet real-basin replay to 72000 s (no saved one with this read exists).
# No mid-run checkpoint (SWMM state is not saved): re-running skips finished runs, adopts live ones, restarts anything else at 0.
export PATH="/usr/bin:/mingw64/bin:/c/Program Files/nodejs:/c/Python314:$PATH"
cd /c/Users/kylew/FloodSim-pond3 || exit 1
D=benchmarks/pluvial/diag/exp211; L=/c/Users/kylew/sparc-live/logs/Flood--pond3-exp211.log; P="C:/Users/kylew/Documents/FloodSim Projects"; END=72000
declare -A R=([w]="$P/PLUV-BK-wallabout-st-throop-ave-1-2025-10-30/runs/2026-12-10_111430_2025-10-30-Existing-conditions"
  [l]="$P/PLUV-Q-whitestone-expressway-lind-2025-10-30/runs/2026-12-10_172544_2025-10-30-Existing-conditions")
declare -A ENV=([w-S]="HOLD_INVERT=1 H_IN=9.13" [w-free]="H_IN=9.13" [w-T035]="TRUNK=0.35 H_IN=9.13" [w-T070]="TRUNK=0.70 H_IN=9.13" [w-T100]="TRUNK=1.00 H_IN=9.13" [w-T070dry]="TRUNK=0.70 H_IN=9.13 NORAIN=1" [l-T070]="TRUNK=0.70 H_IN=4.69 STIDE=1")
J=(w-T035 w-T070 w-T100 w-T070dry l-T070 w-S w-free); N=${#J[@]}; u() { date -u +%Y-%m-%dT%H:%M:%SZ; }; say() { echo "$(u)  $*" >> "$L"; }
[ -f "$L" ] || echo "Flood EXP-2026-211 trunk-head hydrograph at the off-site outlets, CPU coupled replay, real basins, ${END} s (thread: Improve street ponding for the Northeast, cycle 3): $N jobs. Run id: none (CHI tools/os not on THE-COW)" > "$L"
say "start/resume, pid $$"
fin() { grep -q '"swmm_continuity"' "$D/$1.json" 2>/dev/null; }
livepid() { local q; for q in /proc/[0-9]*; do [ "$(cat $q/exename 2>/dev/null | grep -c node)" = 1 ] && tr '\0' '\n' < $q/cmdline 2>/dev/null | grep -qx "$D/$1.json" && { echo ${q#/proc/}; return; }; done; }
declare -A PID T0 OWN; n=0
for j in "${J[@]}"; do n=$((n+1)); if fin $j; then say "[$n/$N] already done: $j"; continue; fi
  q=$(livepid $j); if [ -n "$q" ]; then PID[$j]=$q; T0[$j]=$(date +%s); say "[$n/$N] already running: $j (pid $q)"; continue; fi
  env INLETS=real ${ENV[$j]} node $D/exp211-coupled.mjs "${R[${j%%-*}]}" $D/$j.json $END > $D/$j.log 2>&1 & PID[$j]=$!; OWN[$j]=1; T0[$j]=$(date +%s); say "[$n/$N] started: $j (pid ${PID[$j]}; INLETS=real ${ENV[$j]})"; done
fail=0; last=0
while :; do left=0
  for j in "${!PID[@]}"; do p=${PID[$j]}; [ -z "$p" ] && continue
    if kill -0 $p 2>/dev/null; then left=$((left+1)); else rc=0; [ -n "${OWN[$j]}" ] && { wait $p; rc=$?; }; PID[$j]=; k=0; for x in "${!J[@]}"; do [ "${J[$x]}" = $j ] && k=$((x+1)); done
      if [ $rc -eq 0 ] && fin $j; then say "[$k/$N] done in $(( $(date +%s) - ${T0[$j]} )) s: $j"; else fail=$rc; [ $fail -eq 0 ] && fail=9; say "[$k/$N] FAILED rc=$rc: $j (see $D/$j.log)"; fi; fi; done
  [ $left -eq 0 ] && break
  now=$(date +%s); if [ $((now-last)) -ge 600 ]; then last=$now; s=""; for j in "${J[@]}"; do h=$(grep -oE '^t [0-9.]+' $D/$j.log 2>/dev/null | tail -1 | cut -c3-); s="$s $j ${h:-0}h"; done; say "sim hours of 20:$s"; fi
  sleep 5; done
if [ $fail -eq 0 ]; then say "ALL_DONE rc=0"; else say "FAILED rc=$fail"; fi
