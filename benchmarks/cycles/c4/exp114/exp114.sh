#!/usr/bin/env bash
# FloodSim/EXP-2026-114: two RT-3 configuration A reaches at their observed USGS peak flows (WV first, then PA), unscored.
# Hard cap 2.0 GPU h over both jobs (wall time of every attempt, kept in $L/used.s, so a restart cannot reset it).
# Restart-safe: a site whose result file is here is skipped. One rerun after a tool failure. Stops only its own programs:
# its browsers keep their profiles in their own temp folder, so they are told apart by path.
export SPARC_EXP=FloodSim/EXP-2026-114 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--river-exp114.log SPARC_PYTHON=/c/Python314/python.exe FLOODSIM_PYTHON=C:/Python314/python.exe
[ -n "$USGS_API_KEY" ] || . /c/Users/kylew/rt2-runner/key.sh
cd /c/Users/kylew/FloodSim-c4 || exit 9
X=benchmarks/cycles/c4/exp114; L=/c/Users/kylew/sparc-live/logs/exp114; P="$HOME/Documents/FloodSim Projects"; CAP=7200; mkdir -p $L/tmp
export TEMP='C:\Users\kylew\sparc-live\logs\exp114\tmp' TMP='C:\Users\kylew\sparc-live\logs\exp114\tmp'
say() { echo "$(date -u +%FT%TZ)  $*" >> $SPARC_LIVE_LOG; }
used() { cat $L/used.s 2>/dev/null || echo 0; }
mine_off() { powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | ?{ \$_.Name -match 'msedge|chrome' -and \$_.CommandLine -like '*exp114\\tmp\\floodsim-batch*' } | %{ Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" > /dev/null 2>&1; }
osm_pick() { unset FLOODSIM_OSM_DIR
  if [ ! -f $L/overpass-failed ] && [ "$(curl -s -m 40 -o /dev/null -w '%{http_code}' --data-urlencode 'data=[out:json][timeout:25];way["highway"](40.10,-74.20,40.12,-74.18);out ids;' https://overpass-api.de/api/interpreter)" = 200 ]; then OSMSRC="public Overpass"
  else export FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm; OSMSRC="local extract"; fi; }
# 0 filed, 2 tool failure, 7 stopped at the cap
run1() { local id=$1 proj="RT-3 $1 A peaks" log=$L/$1.log t0 base pid r
  [ $(used) -ge $CAP ] && return 7
  bash /c/Users/kylew/Desktop/CHI-runner/tools/gate2/wait_for_gpu.sh 12 > $L/gate.last 2>&1; r=$?
  { [ $r -eq 0 ] && tail -1 $L/gate.last | grep -aq "free ("; } || { say "GPU gate refused or gave up (exit $r): $(tail -1 $L/gate.last)"; say "rc=3"; exit 3; }
  osm_pick; say "$id: OSM from $OSMSRC; GPU time so far $(used) s of $CAP"
  [ -d "$P/$proj/runs/_checkpoint" ] && mv "$P/$proj/runs/_checkpoint" "$P/$proj/runs/_checkpoint.aside-$(date -u +%H%M%S)"
  [ -f $log ] && mv $log $log.$(date -u +%H%M%S)
  base=$(used); t0=$(date +%s); node $X/run-peaks.mjs "$proj" > $log 2>&1 & pid=$!
  while kill -0 $pid 2>/dev/null; do sleep 10; echo $((base + $(date +%s) - t0)) > $L/used.s
    if [ $(used) -ge $CAP ]; then taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off; say "STOPPED AT CAP ($(used) s) during $id"; return 7; fi
  done; wait $pid; r=$?; echo $((base + $(date +%s) - t0)) > $L/used.s; mine_off; WALL=$(( $(date +%s) - t0 ))
  grep -aq "Overpass unavailable" $log && touch $L/overpass-failed
  if grep -aq "Land cover unavailable" $log; then say "$id: land cover unavailable (tool failure)"; return 2; fi
  RUN=$(grep -ao 'filed 2026-[0-9_-]*' $log | tail -1 | cut -d' ' -f2)
  [ -n "$RUN" ] && return 0; say "$id: no run filed (exit $r, $WALL s): $(tail -2 $log | tr '\n' ' ' | cut -c1-240)"; return 2; }
n=0; rc=0
for id in 03202750 01452000; do n=$((n+1))
  [ -f $X/$id/$id.json ] && { say "job $n of 2: $id already done"; continue; }
  say "job $n of 2: $id at its observed peak flows"
  run1 $id; r=$?; [ $r -eq 2 ] && { say "job $n: one rerun"; run1 $id; r=$?; }
  [ $r -eq 7 ] && { rc=7; break; }
  [ $r -ne 0 ] && { say "job $n of 2: $id FAILED"; rc=1; continue; }
  mkdir -p $X/$id; cp $L/$id.log $X/$id/run.log
  node $X/check.mjs "RT-3 $id A peaks" --run $RUN --out $X/$id 2>&1 | while read -r l; do say "$l"; done
  say "job $n done in $WALL s (run $RUN)"
done
say "GPU time used $(used) s"
[ $rc -eq 0 ] && say "ALL_DONE" || say "rc=$rc"
