#!/usr/bin/env bash
# EXP-2026-204 after amendment A1 (CPU only, never the GPU): arm P (pipes x0.5, as launched 13:59:21Z), O1 = arm O' (every outfall held at ONE level:
# the lowest street at any outfall in the window, less 0.5 m), O1dry = O' with no rain. Real basins, Oct 2025 storm, 0-61200 s.
# Linden keeps the tide on its surface edge cells in every arm; in O' the one level replaces the tide at its outfall.
# No mid-run checkpoint: finished runs are skipped, live ones are adopted, anything else starts at 0.  "probe" = the 10-min probes of O1 and O1dry.
export PATH="/usr/bin:/mingw64/bin:/c/Program Files/nodejs:/c/Python314:$PATH"; export FLOODSIM_OFFLINE=all
cd /c/Users/kylew/FloodSim-pluvial || exit 1
D=benchmarks/pluvial/diag/exp204; L=/c/Users/kylew/sparc-live/logs/Flood--pluvial-exp204.log; P="C:/Users/kylew/Documents/FloodSim Projects"; END=61200; D2=$D/
J=(bell-P wallabout-P linden-P bell-O1 wallabout-O1 linden-O1 bell-O1dry wallabout-O1dry linden-O1dry)
[ "$1" = probe ] || { [ -s $D/arms-jobs.txt ] && read -r -a J < $D/arms-jobs.txt; } # the jobs currently cleared to run in full
if [ "$1" = probe ]; then L=/c/Users/kylew/sparc-live/logs/Flood--pluvial-exp204-armO1-probes.log; END=600; D2=$D/probe/arm-; J=("${J[@]:3}"); fi
declare -A R=([bell]="$P/PLUV-Q-bell-blvd-northern-blvd-2k-2025-10-30/runs/2026-12-10_180829_2025-10-30-Existing-conditions"
  [wallabout]="$P/PLUV-BK-wallabout-st-throop-ave-1-2025-10-30/runs/2026-12-10_111430_2025-10-30-Existing-conditions"
  [linden]="$P/PLUV-Q-whitestone-expressway-lind-2025-10-30/runs/2026-12-10_172544_2025-10-30-Existing-conditions")
N=${#J[@]}; u() { date -u +%Y-%m-%dT%H:%M:%SZ; }
[ -f "$L" ] || echo "Flood EXP-2026-204 arm O' (one outfall level) and its no-rain control, 10-min probes (thread: Improve street ponding under the new standard): $N jobs" > "$L"
echo "$(u)  start/resume after A1, $N jobs, pid $$" >> "$L"
fin() { grep -q '"swmm_continuity"' "$D2$1.json" 2>/dev/null; }
livepid() { local q; for q in /proc/[0-9]*; do [ "$(cat $q/exename 2>/dev/null | grep -c node)" = 1 ] && tr '\0' '\n' < $q/cmdline 2>/dev/null | grep -qx "$D2$1.json" && { echo ${q#/proc/}; return; }; done; }
declare -A PID T0 OWN; n=0
for j in "${J[@]}"; do n=$((n+1)); if fin $j; then echo "$(u)  job $n of $N already done: $j" >> "$L"; continue; fi
  q=$(livepid $j); if [ -n "$q" ]; then PID[$j]=$q; T0[$j]=$(stat -c %Y /proc/$q 2>/dev/null || date +%s); echo "$(u)  job $n of $N already running: $j (pid $q)" >> "$L"; continue; fi
  s=${j%-*}; a=${j#*-}; E=(INLETS=real); case $a in P) E+=(PIPES=0.5);; O1) E+=(OUTLEVEL=0.5);; O1dry) E+=(OUTLEVEL=0.5 NORAIN=1);; *) exit 2;; esac; [ $s = linden ] && E+=(STIDE=1)
  env "${E[@]}" node $D/exp204-coupled.mjs "${R[$s]}" $D2$j.json $END > $D2$j.log 2>&1 & PID[$j]=$!; OWN[$j]=1; T0[$j]=$(date +%s); echo "$(u)  job $n of $N started: $j (pid ${PID[$j]}; ${E[*]})" >> "$L"; done
fail=0; last=0
while :; do left=0
  for j in "${!PID[@]}"; do p=${PID[$j]}; [ -z "$p" ] && continue
    if kill -0 $p 2>/dev/null; then left=$((left+1)); else rc=0; [ -n "${OWN[$j]}" ] && { wait $p; rc=$?; }; PID[$j]=; k=0; for x in "${!J[@]}"; do [ "${J[$x]}" = $j ] && k=$((x+1)); done
      if [ $rc -eq 0 ] && fin $j; then echo "$(u)  job $k of $N done in $(( $(date +%s) - ${T0[$j]} )) s: $j" >> "$L"; else fail=$rc; [ $fail -eq 0 ] && fail=9; echo "$(u)  job $k of $N FAILED rc=$rc: $j (see $D2$j.log)" >> "$L"; fi; fi; done
  [ $left -eq 0 ] && break
  now=$(date +%s); if [ $((now-last)) -ge 600 ]; then last=$now; s=""; for j in "${J[@]}"; do h=$(grep -oE '^t [0-9.]+' $D2$j.log 2>/dev/null | tail -1 | cut -c3-); s="$s $j ${h:-0}h"; done; echo "$(u)  sim hours of 17:$s" >> "$L"; fi
  sleep 5; done
if [ $fail -eq 0 ]; then echo "$(u)  ALL_DONE rc=0" >> "$L"; else echo "$(u)  FAILED rc=$fail" >> "$L"; fi
