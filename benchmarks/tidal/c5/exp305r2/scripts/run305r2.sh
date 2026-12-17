#!/usr/bin/env bash
# FloodSim/EXP-2026-305-r2 (17 Dec 2026), run FLOOD-NYC-20261217-0001: Beach 35 St tide-only twin, 19 Apr 2026 high tide
# (replay 2026-04-18), edgemere box, Inwood 01311850 edge, build B (fe923cc1), ONE change from the 16 Dec r2 set-up:
# startStage on (EXP-305 A4). ckEvery 4. Code: FloodSim-305r2s = origin/claude/project-thread-9xce57 99ac1db.
# Project: sparc-scratch/tidal-c5-305r2/projects/TIDE-edgemere-2026-04-18-B35 (copy of the 16 Dec project; old one untouched).
# CPU checks first (storm, OSM, drains sha fe923cc1 + startStage), then CHI wait_for_gpu.sh (exp gate + run gate + shared
# gpu_queue). Watchdog: stops the run at CAP s after it starts (no verdict). Copies every checkpoint out of _checkpoint.
# Live log Flood--FLOOD-NYC-20261217-0001.log; ends with ALL_DONE + rc=0 or rc=N.
# Stop before start: touch /c/Users/kylew/sparc-data/b35r2.STOP
set -uo pipefail
export PATH="/usr/bin:/mingw64/bin:/c/Program Files/nodejs:/c/Python314:/c/Python314/Scripts:/c/Windows/System32:/c/Windows/System32/WindowsPowerShell/v1.0:/c/Windows/System32/Wbem:$PATH"
RID=FLOOD-NYC-20261217-0001
B=/c/Users/kylew/sparc-scratch/tidal-c5-305r2
export FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm FLOODSIM_PROJECTS=C:/Users/kylew/sparc-scratch/tidal-c5-305r2/projects
export FLOODSIM_OFFLINE=waterservices.usgs.gov
L=/c/Users/kylew/sparc-live/logs/Flood--$RID.log
export SPARC_EXP=FloodSim/EXP-2026-305-r2 SPARC_RUN_ID=$RID SPARC_LIVE_LOG=C:/Users/kylew/sparc-live/logs/Flood--$RID.log
FS=/c/Users/kylew/FloodSim-305r2s; cd "$FS" || exit 1
GATE=/c/Users/kylew/Desktop/CHI-runner/tools/gate2/wait_for_gpu.sh; STOP=/c/Users/kylew/sparc-data/b35r2.STOP
PJ=TIDE-edgemere-2026-04-18-B35; PD="$FLOODSIM_PROJECTS/$PJ"; CK=$B/ckpts; CAP=${CAP:-3024}
mkdir -p "$CK"
say() { echo "$(date -u +%FT%TZ)  $*" >> "$L"; }
mine_kill() { powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { \$_.CommandLine -match 'FloodSim-305r2s' -or \$_.CommandLine -match 'tidal-c5-305r2' } | ForEach-Object { Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }"; }
say "[0/4] $SPARC_EXP run $RID: FloodSim $(git rev-parse --short HEAD), project $PJ (startStage on), pid $$, cap ${CAP} s"
ls "$PD/runs/"2*/summary.json > /dev/null 2>&1 && { say "a finished run exists: nothing to do"; say "ALL_DONE"; exit 0; }
[ -e "$STOP" ] && { say "stopped by its STOP file before start"; say "rc=3"; exit 3; }
# 1) storm check (NWIS cache only): must load the 18 Apr 2026 storm with the Inwood water level
CO=$(mktemp); node tools/batch.mjs "$PJ" --check > "$CO" 2>&1; c=$?; cat "$CO" >> "$L"
if [ "$c" != 0 ]; then say "storm check FAILED (exit $c): not starting, no GPU used"; say "rc=5"; exit 5; fi
grep -q "Storm of 2026-04-18" "$CO" && grep -q "water level USGS 01311850" "$CO" && grep -q " 0 mm" "$CO" || { say "storm check: not the 18 Apr 2026 / 0 mm / USGS 01311850 storm: not starting, no GPU used"; say "rc=5"; exit 5; }
say "storm check OK: $(grep 'storm (' "$CO" | tail -1 | sed 's/^[^ ]* [^ ]*  //')"; rm -f "$CO"
# 2) OSM guard
og=$(python -I $B/tools/osmguard305.py "$FS" "$FLOODSIM_OSM_DIR" "$PD/project.json" 2>&1); c=$?; say "$og"
[ "$c" != 0 ] && { say "OSM guard REFUSED: not starting, no GPU used"; say "rc=5"; exit 5; }
# 3) drains identity + startStage in the app's own settings (instrumented copy of the same commit, GPU stubbed)
dc=$(cd $B/tools && node check305r2.mjs > /dev/null 2>&1; python -I -c "
import json,sys
j=json.load(open('C:/Users/kylew/sparc-scratch/tidal-c5-305r2/check305.json')); u=j['util']; s=j['settings']
ok=j['sha'].startswith('fe923cc1') and j['sha2']==j['sha'] and u['utilityInlets']['n']==472 and u['utilityOutfalls']['n']==12 and s.get('startStage') is True
print(('OK' if ok else 'MISMATCH')+f\" sha {j['sha'][:8]} rebuild {j['sha2'][:8]}, {j['nodes']} nodes {j['pipes']} pipes, city inlets {u['utilityInlets']['n']}, outfalls {u['utilityOutfalls']['n']}, startStage {s.get('startStage')}, stageEdge {s.get('stageEdge')}, ckEvery {s.get('ckEvery')}\")
sys.exit(0 if ok else 5)" 2>&1); c=$?; say "drains check: $dc"
[ "$c" != 0 ] && { say "drains check REFUSED: not starting, no GPU used"; say "rc=5"; exit 5; }
# 4) GPU gate: exp gate, run gate, shared gpu_queue (first come, first served; claims on a free GPU)
say "[1/4] CPU checks passed; waiting in the shared GPU queue"
bash "$GATE" 24 >> "$L" 2>&1; g=$?
[ "$g" != 0 ] && { say "GPU gate exit $g: not starting, no GPU used"; say "rc=2"; exit 2; }
[ -e "$STOP" ] && { say "stopped by its STOP file at the gate"; say "rc=3"; exit 3; }
say "[2/4] run started on the GPU: $PJ"; t0=$(date +%s)
node benchmarks/tidal/run.mjs "$PJ" >> "$L" 2>&1 &
RP=$!; capped=0; last=""; n=0
while kill -0 $RP 2>/dev/null; do
  sleep 15; el=$(( $(date +%s) - t0 ))
  m="$PD/runs/_checkpoint/meta.json"
  if [ -f "$m" ]; then st=$(stat -c %Y "$m" 2>/dev/null); if [ "$st" != "$last" ]; then sleep 10; n=$((n+1)); d=$(printf "%s/ck%02d" "$CK" $n); rm -rf "$d.tmp"; cp -r "$PD/runs/_checkpoint" "$d.tmp" && mv "$d.tmp" "$d" && { last=$st; say "checkpoint $n copied to $d (${el} s)"; }; fi; fi
  if [ $el -ge $CAP ]; then capped=1; say "CAP: ${el} s on the GPU, stopping the run (no verdict)"; mine_kill; kill $RP 2>/dev/null; break; fi
done
wait $RP 2>/dev/null; rc=$?; el=$(( $(date +%s) - t0 ))
say "[3/4] run ended after ${el} s (GPU h $(awk "BEGIN{printf \"%.3f\", $el/3600}")), rc=$rc$([ $capped = 1 ] && echo ', CAPPED')"
[ $capped = 1 ] && { say "rc=4"; exit 4; }
ls "$PD/runs/"2*/summary.json > /dev/null 2>&1 || { say "no finished run"; say "rc=1"; exit 1; }
say "[4/4] finished run: $(ls -d "$PD/runs/"2* | tail -1)"; say "ALL_DONE"; say "rc=0"
