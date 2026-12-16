#!/usr/bin/env bash
# EXP-2026-523: TB522 rerun with the coupler exchange log (--param exchangeLog=60, via FLOODSIM_URL_PARAMS, which
# tools/batch.mjs reads), project TIDE-edgemere-2025-10-30-TB523 = TB522's project files (name only differs), run id
# FLOOD-NYC-20261216-0004 (runs.py). FloodSim-cb520 at boska2 0c26cfa (Core 90a5825 exchangeLog). Pre-check, then CHI
# c8bfff4 wait_for_gpu.sh (shared gpu_queue), stop at 1800 s, first checkpoint kept. At the end: exchange.json must
# exist (else stop, no rerun), and exp.py finish runs at once with the GPU hours so the GPU frees.
export PATH="/usr/bin:/mingw64/bin:/c/Program Files/nodejs:/c/Python314:/c/Python314/Scripts:/c/Windows/System32:/c/Windows/System32/WindowsPowerShell/v1.0:/c/Windows/System32/Wbem:$PATH"
export PYTHONUTF8=1 FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm FLOODSIM_PROJECTS=C:/Users/kylew/sparc-scratch/compound-probe/exp523/projects
export SPARC_EXP=FloodSim/EXP-2026-523 SPARC_RUN_ID=FLOOD-NYC-20261216-0004 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--compound-exp523.log
E=/c/Users/kylew/sparc-scratch/compound-probe/exp523; L=$SPARC_LIVE_LOG; C=$E/chi-c8bfff4; GATE=$C/tools/gate2/wait_for_gpu.sh; WANT=0c26cfa; CAP=1800; P=$FLOODSIM_PROJECTS
F=TIDE-edgemere-2025-10-30-TB523; W=coast,drains,cityDrains; RID=$SPARC_RUN_ID
u() { date -u +%FT%TZ; }; say() { echo "$(u)  $*" >> "$L"; }
mkdir "$E/lock" 2>/dev/null || { kill -0 "$(cat "$E/lock/pid" 2>/dev/null)" 2>/dev/null && { echo already running; exit 3; }; }
echo $$ > "$E/lock/pid"; trap 'rm -rf "$E/lock"' EXIT
fin() { python "$(cygpath -w $C/tools/exp/exp.py)" finish FloodSim/EXP-2026-523 --status "$1" --gpu-h "$2" --result "$3" >> "$L" 2>&1; python "$(cygpath -w $C/tools/gate2/gpu_queue.py)" release FloodSim/EXP-2026-523 >> "$L" 2>&1; }
end() { say "$2"; [ "$1" = 0 ] && say ALL_DONE || say "FAILED rc=$1"; exit "$1"; }
cd /c/Users/kylew/FloodSim-cb520 || end 1 "no worktree"
say "[1/5] queued (pid $$): $RID ($F), FloodSim $(git rev-parse --short HEAD), exchangeLog=60"
[ -e "$E/STOP" ] && end 1 "stopped by its STOP file"
say "[2/5] storm+city pre-check"; node tools/batch.mjs "$F" --check --require utilities > "$E/precheck.out" 2>&1; rc=$?; tail -1 "$E/precheck.out" >> "$L"; [ $rc = 0 ] || end $rc "pre-check failed rc=$rc: no run"
bash "$GATE" 24 >> "$L" 2>&1; g=$?; [ $g = 0 ] || end $g "GPU gate rc=$g"
[ "$(git rev-parse --short=7 HEAD)" = "$WANT" ] && [ -z "$(git status --porcelain -uno)" ] || end 1 "worktree is not clean at $WANT"
say "[3/5] run started: $RID ($F), stop at $CAP s"; t0=$(date +%s); why=""; kept=""
FLOODSIM_URL_PARAMS="exchangeLog=60" node benchmarks/compound/probe-run.mjs "$F:$W" > "$E/$RID.out" 2>&1 & N=$!; k=0
while kill -0 $N 2>/dev/null; do sleep 10; e=$(( $(date +%s)-t0 )); k=$((k+1))
  if [ -z "$kept" ] && [ -s "$P/$F/runs/_checkpoint/meta.json" ] && grep -q '"bytes"' "$P/$F/runs/_checkpoint/meta.json"; then sleep 8; cp -r "$P/$F/runs/_checkpoint" "$E/first-checkpoint-$RID" && kept=1 && say "$RID first checkpoint kept at $e s"; fi
  [ $((k%30)) = 0 ] && say "$RID running, $e s"
  [ $e -ge $CAP ] && { why="over the $CAP s (0.5 GPU h) stop: no verdict"; MSYS2_ARG_CONV_EXCL='*' taskkill.exe /PID "$(cat /proc/$N/winpid)" /T /F >/dev/null 2>&1; break; }; done
wait $N; rc=$?; s=$(( $(date +%s)-t0 )); echo "$RID $s" >> "$E/used.txt"; gh=$(python -c "print(round($s/3600,3))")
sed -E 's/\[batch\] //' "$E/$RID.out" | tail -14 | cut -c1-300 >> "$L"
R=$(ls -d "$P/$F/runs"/2026-* 2>/dev/null | tail -1)
if [ -n "$why" ]; then fin stopped $gh "stopped at the 0.5 GPU h cap: no verdict"; end 1 "$RID stopped: $why"; fi
if [ $rc != 0 ]; then fin failed $gh "run failed rc=$rc after $s s"; end $rc "$RID FAILED rc=$rc after $s s"; fi
if [ -z "$R" ] || [ ! -s "$R/exchange.json" ]; then fin failed $gh "exchange.json missing: stop, no rerun"; end 1 "exchange.json missing in ${R:-no run folder}: stop, no rerun (proposal)"; fi
fin done $gh "run complete, exchange.json written; replay and reading pending; see proposal"
end 0 "[4/5] run done: $RID in $s s, $gh GPU h; exchange.json $(stat -c %s "$R/exchange.json") bytes in $R; exp.py finished; replay next"
