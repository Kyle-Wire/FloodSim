#!/usr/bin/env bash
# EXP-2026-521: TB520 rerun with stageEdge on (project TIDE-edgemere-2025-10-30-TB521), run id FLOOD-NYC-20261216-0001
# (tools/os/runs.py, CHI c8bfff4: the new gate refuses hand-made ids). FloodSim-cb520 at boska2 88febcd, build B
# (.inp fe923cc1...c76, checked by build521.mjs). Joins the one GPU queue only after tidal 305-r2 and 311 are in it or
# closed (order521.py), after a storm+city pre-check (batch.mjs --check --require utilities, scratch FloodSim-chk521).
# Gate: CHI PR 251 wait_for_gpu.sh (c8bfff4, gpu_queue.py) from a scratch copy. Stops at 1800 s (0.5 GPU h, no verdict).
# Copies every checkpoint as it appears (ckEvery 4 min in the project). STOP file in this folder stops it between steps.
export PATH="/usr/bin:/mingw64/bin:/c/Program Files/nodejs:/c/Python314:/c/Python314/Scripts:/c/Windows/System32:/c/Windows/System32/WindowsPowerShell/v1.0:/c/Windows/System32/Wbem:$PATH"
export PYTHONUTF8=1 FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm FLOODSIM_PROJECTS=C:/Users/kylew/sparc-scratch/compound-probe/exp520/projects
export SPARC_EXP=FloodSim/EXP-2026-521 SPARC_RUN_ID=FLOOD-NYC-20261216-0001 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--compound-tb521.log
E=/c/Users/kylew/sparc-scratch/compound-probe/exp521; L=$SPARC_LIVE_LOG; GATE=$E/chi-c8bfff4/tools/gate2/wait_for_gpu.sh; WANT=88febcd; CAP=1800; P=$FLOODSIM_PROJECTS
F=TIDE-edgemere-2025-10-30-TB521; W=coast,drains,cityDrains; RID=$SPARC_RUN_ID; CHK=/c/Users/kylew/sparc-scratch/compound-probe/exp520/FloodSim-chk521
u() { date -u +%FT%TZ; }; say() { echo "$(u)  $*" >> "$L"; }
mkdir "$E/lock" 2>/dev/null || { kill -0 "$(cat "$E/lock/pid" 2>/dev/null)" 2>/dev/null && { echo already running; exit 3; }; }
echo $$ > "$E/lock/pid"; trap 'rm -rf "$E/lock"' EXIT
end() { say "$2"; [ "$1" = 0 ] && say ALL_DONE || say "FAILED rc=$1"; exit "$1"; }
cd /c/Users/kylew/FloodSim-cb520 || end 1 "no worktree"
say "[1/6] queued (pid $$): $RID ($F), FloodSim $(git rev-parse --short HEAD); joins the GPU queue after tidal 305-r2 and 311"
i=0; while a=$(python "$(cygpath -w $E/order521.py)") || a="order check failed"; [ -n "$a" ]; do [ -e "$E/STOP" ] && end 1 "stopped by its STOP file"; [ $((i%10)) = 0 ] && say "waiting to join: $a"; i=$((i+1)); sleep 60; done
say "[2/6] storm+city pre-check (batch.mjs --check --require utilities)"
( cd "$CHK" && node tools/batch.mjs "$F" --check --require utilities ) > "$E/precheck.out" 2>&1; rc=$?; tail -2 "$E/precheck.out" >> "$L"; [ $rc = 0 ] || end $rc "pre-check failed rc=$rc: queue held"
[ -e "$E/STOP" ] && end 1 "stopped by its STOP file"
say "[3/6] gate and GPU queue (CHI c8bfff4 wait_for_gpu.sh)"
bash "$GATE" 24 >> "$L" 2>&1; g=$?; [ $g = 0 ] || end $g "GPU gate rc=$g"
[ "$(git rev-parse --short=7 HEAD)" = "$WANT" ] && [ -z "$(git status --porcelain -uno)" ] || end 1 "worktree is not clean at $WANT"
say "[4/6] run started: $RID ($F), stop at $CAP s"; t0=$(date +%s); why=""; last=""; nk=0
node benchmarks/compound/probe-run.mjs "$F:$W" > "$E/$RID.out" 2>&1 & N=$!; k=0
while kill -0 $N 2>/dev/null; do sleep 10; e=$(( $(date +%s)-t0 )); k=$((k+1))
  m="$P/$F/runs/_checkpoint/meta.json"
  if [ -s "$m" ] && grep -q '"bytes"' "$m"; then s=$(cat "$m"); if [ "$s" != "$last" ]; then sleep 8; nk=$((nk+1)); cp -r "$P/$F/runs/_checkpoint" "$E/ckpt-$nk" && last=$s && say "checkpoint $nk kept at $e s: $(head -c 120 "$m")"; fi; fi
  [ $((k%30)) = 0 ] && say "$RID running, $e s"
  [ $e -ge $CAP ] && { why="over the $CAP s (0.5 GPU h) stop: no verdict"; MSYS2_ARG_CONV_EXCL='*' taskkill.exe /PID "$(cat /proc/$N/winpid)" /T /F >/dev/null 2>&1; break; }; done
wait $N; rc=$?; s=$(( $(date +%s)-t0 )); echo "$RID $s" >> "$E/used.txt"
sed -E 's/\[batch\] //' "$E/$RID.out" | tail -14 | cut -c1-300 >> "$L"
[ -z "$why" ] || end 1 "$RID stopped: $why"
[ $rc = 0 ] || end $rc "$RID FAILED rc=$rc after $s s (see exp521/$RID.out)"
end 0 "[5/6] run done: $RID in $s s, $nk checkpoints kept; on/off diff, CPU ghost ratio and verifier next"
