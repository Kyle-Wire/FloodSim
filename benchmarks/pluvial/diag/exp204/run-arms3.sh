#!/usr/bin/env bash
# EXP-2026-204 after amendment A2 (CPU only, never the GPU): arm P (every pipe x0.5, launched 13:59:21Z) and arm C, its control (full-size pipes,
# all else the same: coupled replay, real basins, Oct 2025 storm, 0-61200 s, Linden with the tide). C takes the slots of the stopped arm O.
# A site's C starts only when its P is no longer running. Finished runs are skipped, live ones adopted, anything else starts at 0 (no mid-run checkpoint).
# bash run-arms3.sh         the 6 runs           bash run-arms3.sh probe   the 10-min probes of C (own log)
export PATH="/usr/bin:/mingw64/bin:/c/Program Files/nodejs:/c/Python314:$PATH"; export FLOODSIM_OFFLINE=all
cd /c/Users/kylew/FloodSim-pluvial || exit 1
D=benchmarks/pluvial/diag/exp204; L=/c/Users/kylew/sparc-live/logs/Flood--pluvial-exp204.log; P="C:/Users/kylew/Documents/FloodSim Projects"; END=61200; D2=$D/
read -r -a J < $D/arms-jobs.txt
if [ "$1" = probe ]; then L=/c/Users/kylew/sparc-live/logs/Flood--pluvial-exp204-armC-probes.log; END=600; D2=$D/probe/arm-; J=(bell-C wallabout-C linden-C); fi
declare -A R=([bell]="$P/PLUV-Q-bell-blvd-northern-blvd-2k-2025-10-30/runs/2026-12-10_180829_2025-10-30-Existing-conditions"
  [wallabout]="$P/PLUV-BK-wallabout-st-throop-ave-1-2025-10-30/runs/2026-12-10_111430_2025-10-30-Existing-conditions"
  [linden]="$P/PLUV-Q-whitestone-expressway-lind-2025-10-30/runs/2026-12-10_172544_2025-10-30-Existing-conditions")
N=${#J[@]}; u() { date -u +%Y-%m-%dT%H:%M:%SZ; }; say() { echo "$(u)  $*" >> "$L"; }
[ -f "$L" ] || echo "Flood EXP-2026-204 arm C (full-size pipes, control for arm P), 10-min probes (thread: Improve street ponding under the new standard): $N jobs" > "$L"
say "start/resume after A2, $N jobs, pid $$"
fin() { grep -q '"swmm_continuity"' "$D2$1.json" 2>/dev/null; }
livepid() { local q; for q in /proc/[0-9]*; do grep -q node $q/exename 2>/dev/null && tr '\0' '\n' < $q/cmdline 2>/dev/null | grep -qx "$D2$1.json" && { echo ${q#/proc/}; return; }; done; }
declare -A PID T0 OWN ST K; n=0; for j in "${J[@]}"; do n=$((n+1)); K[$j]=$n; ST[$j]=wait; done
start() { local j=$1 s=${1%-*} a=${1#*-} E=(INLETS=real); case $a in P) E+=(PIPES=0.5);; C) ;; *) say "unknown arm $j"; exit 2;; esac; [ $s = linden ] && E+=(STIDE=1)
  env "${E[@]}" node $D/exp204-coupled.mjs "${R[$s]}" $D2$j.json $END > $D2$j.log 2>&1 & PID[$j]=$!; OWN[$j]=1; T0[$j]=$(date +%s); ST[$j]=run; say "job ${K[$j]} of $N started: $j (pid ${PID[$j]}; ${E[*]})"; }
for j in "${J[@]}"; do if fin $j; then ST[$j]=done; say "job ${K[$j]} of $N already done: $j"; continue; fi
  q=$(livepid $j); if [ -n "$q" ]; then PID[$j]=$q; ST[$j]=run; T0[$j]=$(stat -c %Y /proc/$q); say "job ${K[$j]} of $N already running: $j (pid $q)"; fi; done
fail=0; last=0
while :; do left=0
  for j in "${J[@]}"; do s=${j%-*}
    if [ "${ST[$j]}" = run ] && ! kill -0 ${PID[$j]} 2>/dev/null; then rc=0; if [ -n "${OWN[$j]}" ]; then wait ${PID[$j]}; rc=$?; else sleep 12; fi # an adopted run is logged by the older supervisor first
      if [ $rc -eq 0 ] && fin $j; then ST[$j]=done; grep -qE "done in [0-9]+ s: $j\$" "$L" || say "job ${K[$j]} of $N done in $(( $(date +%s) - ${T0[$j]} )) s: $j"
      else ST[$j]=failed; fail=$rc; [ $fail -eq 0 ] && fail=9; say "job ${K[$j]} of $N FAILED rc=$rc: $j (see $D2$j.log)"; fi; fi
    if [ "${ST[$j]}" = wait ]; then p=${ST[$s-P]}; { [ "${j#*-}" = P ] || [ -z "$p" ] || [ "$p" = done ] || [ "$p" = failed ]; } && start $j; fi
    case ${ST[$j]} in run|wait) left=$((left+1));; esac; done
  [ $left -eq 0 ] && break
  now=$(date +%s); if [ $((now-last)) -ge 600 ]; then last=$now; s=""; for j in "${J[@]}"; do h=$(grep -oE '^t [0-9.]+' $D2$j.log 2>/dev/null | tail -1 | cut -c3-); s="$s $j ${h:-0}h"; done; say "sim hours of 17:$s"; fi
  sleep 5; done
if [ $fail -eq 0 ]; then say "ALL_DONE rc=0"; else say "FAILED rc=$fail"; fi
