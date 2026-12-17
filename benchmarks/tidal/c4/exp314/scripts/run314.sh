#!/usr/bin/env bash
# EXP-2026-314 (FloodSim, tidal cycle 4): Hamilton tide box, sides closed, stageEdge off (E0) then on (E1), same commit.
# Run id FLOOD-NYC-20261216-0005 (tools/os/runs.py). Each run waits for the one GPU queue (CHI wait_for_gpu.sh), runs
# through benchmarks/tidal/run.mjs (one-job study, utilities=all), keeps the first checkpoint (ckEvery 4 min).
# Cap 3600 s GPU wall for both runs together: over it the run is stopped with no verdict. STOP file stops between runs.
# Detached:  setsid nohup bash run314.sh > run314.out 2>&1 < /dev/null &
export PATH="/usr/bin:/mingw64/bin:/c/Program Files/nodejs:/c/Python314:/c/Python314/Scripts:/c/Windows/System32:/c/Windows/System32/WindowsPowerShell/v1.0:/c/Windows/System32/Wbem:$PATH"
export PYTHONUTF8=1 FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm FLOODSIM_URL_PARAMS="utilities=all"
export SPARC_EXP=FloodSim/EXP-2026-314 SPARC_RUN_ID=FLOOD-NYC-20261216-0005 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--FLOOD-NYC-20261216-0005.log
E=/c/Users/kylew/sparc-scratch/tidal-c4/exp314; FS=/c/Users/kylew/sparc-scratch/tidal-c4/FloodSim-314; CHI=/c/Users/kylew/Desktop/CHI-runner
P="/c/Users/kylew/Documents/FloodSim Projects"; L=$SPARC_LIVE_LOG; WANT=0dd24fb; CAP=3600; RID=$SPARC_RUN_ID
u() { date -u +%FT%TZ; }; say() { echo "$(u)  $*" >> "$L"; }
mkdir "$E/lock" 2>/dev/null || { kill -0 "$(cat "$E/lock/pid" 2>/dev/null)" 2>/dev/null && { echo already running; exit 3; }; }
echo $$ > "$E/lock/pid"; trap 'rm -rf "$E/lock"' EXIT
end() { say "$2"; [ "$1" = 0 ] && { say ALL_DONE; say "rc=0"; } || say "FAILED rc=$1"; exit "$1"; }
cd "$FS" || end 1 "no worktree"
used=0; [ -s "$E/used.txt" ] && used=$(awk '{s+=$2} END {print s+0}' "$E/used.txt")
n=0
for T in E0 E1; do n=$((n+1)); F=TIDE-hamilton-2024-11-15-$T
  [ -e "$E/STOP" ] && end 1 "stopped by its STOP file"
  if ls "$P/$F/runs/"*/summary.json >/dev/null 2>&1; then say "[$n/2] $F has a finished run: skipped"; continue; fi
  [ $used -ge $CAP ] && end 1 "GPU cap $CAP s used ($used s) before $T: no verdict"
  say "[$n/2] $RID $F (stageEdge $([ $T = E1 ] && echo on || echo off), sides closed): waiting for the GPU queue (pid $$)"
  bash "$CHI/tools/gate2/wait_for_gpu.sh" 24 >> "$L" 2>&1; g=$?; [ $g = 0 ] || end $g "GPU gate rc=$g"
  [ "$(git rev-parse --short=7 HEAD)" = "$WANT" ] && [ -z "$(git status --porcelain -uno)" ] || end 1 "worktree is not clean at $WANT"
  left=$((CAP-used)); say "[$n/2] run started: $F at FloodSim $WANT, stop at $left s"; t0=$(date +%s); why=""; kept=0
  node benchmarks/tidal/run.mjs "$F" > "$E/$T.out" 2>&1 & N=$!; k=0
  while kill -0 $N 2>/dev/null; do sleep 10; e=$(( $(date +%s)-t0 )); k=$((k+1))
    m="$P/$F/runs/_checkpoint/meta.json"
    if [ $kept = 0 ] && [ -s "$m" ] && grep -q '"bytes"' "$m"; then sleep 8; cp -r "$P/$F/runs/_checkpoint" "$E/ckpt-$T" && kept=1 && say "[$n/2] first checkpoint kept at $e s: $(head -c 120 "$m")"; fi
    [ $((k%30)) = 0 ] && say "[$n/2] $F running, $e s"
    [ $e -ge $left ] && { why="over the GPU cap ($CAP s for both runs): no verdict"; MSYS2_ARG_CONV_EXCL='*' taskkill.exe /PID "$(cat /proc/$N/winpid)" /T /F >/dev/null 2>&1; break; }; done
  wait $N; rc=$?; s=$(( $(date +%s)-t0 )); used=$((used+s)); echo "$T $s" >> "$E/used.txt"
  grep -E "job|done|FAILED" "$E/$T.out" | sed -E 's/\[batch\] //' | tail -4 | cut -c1-300 >> "$L"
  [ -z "$why" ] || end 1 "[$n/2] $F stopped after $s s: $why"
  [ $rc = 0 ] || end $rc "[$n/2] $F FAILED rc=$rc after $s s (see exp314/$T.out)"
  say "[$n/2] run done: $F in $s s (GPU used so far $used s), checkpoint kept: $kept"
done
end 0 "both runs done ($used s GPU wall); scoring and ghost ratios next (by hand)"
