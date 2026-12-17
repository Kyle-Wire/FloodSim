#!/usr/bin/env bash
# EXP-2026-522: EXP-520 TB/CB rerun with startStage on. TB522 (FLOOD-NYC-20261216-0002) first; CB522
# (FLOOD-NYC-20261216-0003) only if TB522's SWMM continuity is within +-5 % and its summary names drainage.startStage true.
# FloodSim-cb520 at boska2 f5001d2 (build B .inp fe923cc1...c76 checked by build522.mjs). Each run: storm+city pre-check
# (batch.mjs --check --require utilities), then CHI c8bfff4 wait_for_gpu.sh (shared gpu_queue) with SPARC_EXP and
# SPARC_RUN_ID, stop at 1800 s (0.5 GPU h, no verdict), first checkpoint kept. STOP file here stops it between steps.
export PATH="/usr/bin:/mingw64/bin:/c/Program Files/nodejs:/c/Python314:/c/Python314/Scripts:/c/Windows/System32:/c/Windows/System32/WindowsPowerShell/v1.0:/c/Windows/System32/Wbem:$PATH"
export PYTHONUTF8=1 FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm FLOODSIM_PROJECTS=C:/Users/kylew/sparc-scratch/compound-probe/exp522/projects
export SPARC_EXP=FloodSim/EXP-2026-522 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--compound-exp522.log
E=/c/Users/kylew/sparc-scratch/compound-probe/exp522; L=$SPARC_LIVE_LOG; GATE=$E/chi-c8bfff4/tools/gate2/wait_for_gpu.sh; WANT=f5001d2; CAP=1800; P=$FLOODSIM_PROJECTS
u() { date -u +%FT%TZ; }; say() { echo "$(u)  $*" >> "$L"; }
mkdir "$E/lock" 2>/dev/null || { kill -0 "$(cat "$E/lock/pid" 2>/dev/null)" 2>/dev/null && { echo already running; exit 3; }; }
echo $$ > "$E/lock/pid"; trap 'rm -rf "$E/lock"' EXIT
end() { say "$2"; [ "$1" = 0 ] && say ALL_DONE || say "FAILED rc=$1"; exit "$1"; }
cd /c/Users/kylew/FloodSim-cb520 || end 1 "no worktree"
say "[1/8] queued (pid $$): FloodSim $(git rev-parse --short HEAD); TB522 first, CB522 only if TB continuity within +-5 %"
n=0; for j in "FLOOD-NYC-20261216-0002 TIDE-edgemere-2025-10-30-TB522 coast,drains,cityDrains" "FLOOD-NYC-20261216-0003 TIDE-edgemere-2025-10-30-CB522 rain,coast,drains,cityDrains"; do
  set -- $j; n=$((n+1)); RID=$1; F=$2; W=$3; export SPARC_RUN_ID=$RID
  if [ $n = 2 ]; then
    TS=$(ls -d "$P/TIDE-edgemere-2025-10-30-TB522/runs"/2026-* 2>/dev/null | tail -1)/summary.json
    c=$(python -c "import json,sys;d=json.load(open(sys.argv[1],encoding='utf-8'));n=d['results']['network'];s=d['settings']['inputs'].get('startStage');h=d['forcing']['parts']['drainage'];print(n['errorPct'],n.get('combinedRel'),s,h)" "$(cygpath -w "$TS")" 2>&1) || end 1 "cannot read TB522 summary: $c"
    set -- $c; say "TB522 books: SWMM continuity $1 %, combined $2, inputs.startStage $3, drainage part $4 (520: 77753726)"
    [ "$3" = "True" ] && [ "$4" != "77753726" ] || end 1 "TB522 summary does not show startStage on (inputs $3, drainage part $4): CB522 not run"
    python -c "import sys;sys.exit(0 if abs(float(sys.argv[1]))<=5 else 1)" "$1" || end 0 "[8/8] TB522 continuity $1 % is outside +-5 %: CB522 not run (proposal rule); scoring next"
  fi
  [ -e "$E/STOP" ] && end 1 "stopped by its STOP file before $RID"
  s0=$((2*n)); say "[$s0/8] $RID ($F): storm+city pre-check"
  node tools/batch.mjs "$F" --check --require utilities > "$E/precheck-$RID.out" 2>&1; rc=$?; tail -1 "$E/precheck-$RID.out" >> "$L"; [ $rc = 0 ] || end $rc "pre-check failed rc=$rc for $RID: no run"
  bash "$GATE" 24 >> "$L" 2>&1; g=$?; [ $g = 0 ] || end $g "GPU gate rc=$g for $RID"
  [ "$(git rev-parse --short=7 HEAD)" = "$WANT" ] && [ -z "$(git status --porcelain -uno)" ] || end 1 "worktree is not clean at $WANT"
  say "[$((s0+1))/8] run $n started: $RID ($F), stop at $CAP s"; t0=$(date +%s); why=""; kept=""
  node benchmarks/compound/probe-run.mjs "$F:$W" > "$E/$RID.out" 2>&1 & N=$!; k=0
  while kill -0 $N 2>/dev/null; do sleep 10; e=$(( $(date +%s)-t0 )); k=$((k+1))
    if [ -z "$kept" ] && [ -s "$P/$F/runs/_checkpoint/meta.json" ] && grep -q '"bytes"' "$P/$F/runs/_checkpoint/meta.json"; then sleep 8; cp -r "$P/$F/runs/_checkpoint" "$E/first-checkpoint-$RID" && kept=1 && say "$RID first checkpoint kept at $e s"; fi
    [ $((k%30)) = 0 ] && say "$RID running, $e s"
    [ $e -ge $CAP ] && { why="over the $CAP s (0.5 GPU h) stop: no verdict"; MSYS2_ARG_CONV_EXCL='*' taskkill.exe /PID "$(cat /proc/$N/winpid)" /T /F >/dev/null 2>&1; break; }; done
  wait $N; rc=$?; s=$(( $(date +%s)-t0 )); echo "$RID $s" >> "$E/used.txt"
  sed -E 's/\[batch\] //' "$E/$RID.out" | tail -14 | cut -c1-300 >> "$L"
  [ -z "$why" ] || end 1 "$RID stopped: $why"
  [ $rc = 0 ] || end $rc "$RID FAILED rc=$rc after $s s (see exp522/$RID.out)"
  say "[$((s0+1))/8] run $n done: $RID in $s s"
done
end 0 "[8/8] both runs done (TB522 then CB522); verifier and scoring next"
