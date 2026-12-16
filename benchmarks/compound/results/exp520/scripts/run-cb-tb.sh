#!/usr/bin/env bash
# EXP-2026-520: CB (rain + tide, run id FLOOD-NYC-20261216-CB520) then TB (tide only, FLOOD-NYC-20261216-TB520), one at a time on the GPU,
# v2 (A6, 16 Dec): rerun after the void CB520 (synthetic drains); CB run id CB520R; FloodSim-cb520 at boska2 e0054b5 (PR 67 merged: city layer by default); queue_ahead v4 holds unless --check --require utilities passes.
# edgemere box, FloodSim-cb520 at boska2 f9e460d (build B, .inp fe923cc1...c76, checked by build520.mjs before this started).
# Run ids made by hand: CHI tools/os is not on main. Waits behind tidal EXP-305 and river/ponding (queue_ahead520.py), then the GPU gate.
# Stops a run at 1800 s (0.5 GPU h, no verdict). Safe to start again: a finished run is skipped. STOP file in this folder stops it between steps.
export PATH="/usr/bin:/mingw64/bin:/c/Program Files/nodejs:/c/Python314:/c/Python314/Scripts:/c/Windows/System32:/c/Windows/System32/WindowsPowerShell/v1.0:/c/Windows/System32/Wbem:$PATH"
export PYTHONUTF8=1 FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm FLOODSIM_PROJECTS=C:/Users/kylew/sparc-scratch/compound-probe/exp520/projects
export SPARC_EXP=FloodSim/EXP-2026-520 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--compound-b35-cb-tb.log
E=/c/Users/kylew/sparc-scratch/compound-probe/exp520; L=$SPARC_LIVE_LOG; GATE=/c/Users/kylew/Desktop/CHI-runner/tools/gate2/wait_for_gpu.sh; WANT=e0054b5; CAP=1800; P=$FLOODSIM_PROJECTS
u() { date -u +%FT%TZ; }; say() { echo "$(u)  $*" >> "$L"; }
mkdir "$E/lock" 2>/dev/null || { kill -0 "$(cat "$E/lock/pid" 2>/dev/null)" 2>/dev/null && { echo already running; exit 3; }; }
echo $$ > "$E/lock/pid"; cat /proc/$$/winpid > "$E/lock/winpid" 2>/dev/null; trap 'rm -rf "$E/lock"' EXIT
end() { say "$2"; [ "$1" = 0 ] && say ALL_DONE || say "FAILED rc=$1"; exit "$1"; }
cd /c/Users/kylew/FloodSim-cb520 || end 1 "no worktree"
say "[3/8] queued (pid $$): FloodSim $(git rev-parse --short HEAD), waiting behind EXP-305 and river/ponding, then the GPU gate"
n=0; for j in "FLOOD-NYC-20261216-CB520R TIDE-edgemere-2025-10-30-CB520 rain,coast,drains,cityDrains" "FLOOD-NYC-20261216-TB520 TIDE-edgemere-2025-10-30-TB520 coast,drains,cityDrains"; do
  set -- $j; n=$((n+1)); RID=$1; F=$2; W=$3; s0=$((3+n))
  while :; do [ -e "$E/STOP" ] && end 1 "stopped by its STOP file before $RID"
    i=0; while a=$(python "$(cygpath -w $E/queue_ahead520.py)") || a="queue check failed"; [ -n "$a" ]; do [ -e "$E/STOP" ] && end 1 "stopped by its STOP file before $RID"; [ $((i%10)) = 0 ] && say "$RID queued behind: $a"; i=$((i+1)); sleep 60; done
    bash "$GATE" 24 >> "$L" 2>&1; g=$?; [ $g = 0 ] || end $g "GPU gate rc=$g"
    [ -z "$(python "$(cygpath -w $E/queue_ahead520.py)")" ] && break; done
  [ "$(git rev-parse --short=7 HEAD)" = "$WANT" ] && [ -z "$(git status --porcelain -uno)" ] || end 1 "worktree is not clean at $WANT"
  say "[$s0/8] run $n of 2 started: $RID ($F), stop at $CAP s"; t0=$(date +%s); why=""; kept=""
  node benchmarks/compound/probe-run.mjs "$F:$W" > "$E/$RID.out" 2>&1 & N=$!; k=0
  while kill -0 $N 2>/dev/null; do sleep 10; e=$(( $(date +%s)-t0 )); k=$((k+1))
    if [ -z "$kept" ] && [ -d "$P/$F/runs/_checkpoint" ] && [ -n "$(ls -A "$P/$F/runs/_checkpoint" 2>/dev/null)" ]; then sleep 5; cp -r "$P/$F/runs/_checkpoint" "$E/first-checkpoint-$RID" && kept=1 && say "$RID first checkpoint kept at $e s"; fi
    [ $((k%30)) = 0 ] && say "$RID running, $e s"
    [ $e -ge $CAP ] && { why="over the $CAP s (0.5 GPU h) stop: no verdict"; MSYS2_ARG_CONV_EXCL='*' taskkill.exe /PID "$(cat /proc/$N/winpid)" /T /F >/dev/null 2>&1; break; }; done
  wait $N; rc=$?; s=$(( $(date +%s)-t0 )); echo "$RID $s" >> "$E/used.txt"
  sed -E 's/\[batch\] //' "$E/$RID.out" | tail -14 | cut -c1-300 >> "$L"
  [ -z "$why" ] || end 1 "$RID stopped: $why"
  if [ $rc = 0 ]; then say "[$s0/8] run $n of 2 done: $RID in $s s"; else end $rc "$RID FAILED rc=$rc after $s s (see exp520/$RID.out)"; fi
done
end 0 "[6/8] both runs done (CB then TB); verifier and scoring next (compound thread)"
