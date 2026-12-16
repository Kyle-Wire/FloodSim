#!/usr/bin/env bash
# Probe TD (FASTLOOP A6.1): the tide of 19 Apr 2026 (replay date 2026-04-18) with the bay gauge, estimated drains closed to the
# tide (TI, tag I2) and open to it (TID, tag D2) at beach84 and edgemere, plus hamilton TI. 5 runs, one at a time, no score read here.
# Checkpointed: a finished run is skipped. Another flood job at the GPU gate or on the GPU goes first; then our own wait_for_gpu.
# Only "<UTC>  ALL_DONE" closes the log, after all 5. Stop between runs: touch /c/Users/kylew/sparc-data/td.STOP
# Projects: build.mjs --box edgemere --tag I2 --set tideSite=01311850; --box beach84,edgemere --tag D2 --set tideSite=01311850,shoreOutfalls=true
# (each also has a watch_points.json of its sensors and ckEvery 2). Copies of some checkpoints go to sparc-data/td-ckpt: the first of
# each run (drains in the first minutes) and one per 4 h of tide after it (A5.2 guard).
# Detached (Git Bash):  cd /c/Users/kylew/FloodSim-tidal && nohup bash benchmarks/tidal/run-td.sh > /dev/null 2>&1 &
set -uo pipefail
export PATH="/usr/bin:/mingw64/bin:/c/Program Files/nodejs:/c/Python314:/c/Python314/Scripts:/c/Windows/System32:/c/Windows/System32/WindowsPowerShell/v1.0:/c/Windows/System32/Wbem:$PATH"
export FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm
cd "$(dirname "$0")/../.." || exit 1
GATE=/c/Users/kylew/Desktop/CHI-runner/tools/gate2/wait_for_gpu.sh; STOP=/c/Users/kylew/sparc-data/td.STOP
L="${SPARC_LIVE_LOGS:-/c/Users/kylew/sparc-live/logs}/Flood--tidal-probe.log"; P="$HOME/Documents/FloodSim Projects"
say() { echo "$(date -u +%FT%TZ)  $*" >> "$L"; }
# another thread's job at the gate (Git Bash wait_for_gpu) or running: ours is never up at the moments this is asked
others() { ps -ef | awk '{ c = ($5 ~ /^[A-Z]/) ? 7 : 6 } $c ~ /(^|\/)bash$/ && $(c+1) ~ /wait_for_gpu\.sh$/ { n++ } END { print n + 0 }'; }
busy() { powershell.exe -NoProfile -Command "@(Get-CimInstance Win32_Process | Where-Object { (\$_.Name -match 'chrome|msedge' -and \$_.CommandLine -match 'floodsim-batch') -or (\$_.Name -eq 'node.exe' -and \$_.CommandLine -match 'run-queue\.mjs|tools[\\/]batch\.mjs|suite\.mjs|validate\.mjs|calibrate\.mjs') }).Count" | tr -d '\r '; }
Q=(TIDE-beach84-2026-04-18-{I2,D2} TIDE-edgemere-2026-04-18-{I2,D2} TIDE-hamilton-2026-04-18-I2)
say "TD (A6.1): FloodSim $(git rev-parse --short HEAD), pid $$, 5 runs, tide of 19 Apr 2026"
for p in "${Q[@]}"; do [ -f "$P/$p/project.json" ] && [ -f "$P/$p/watch_points.json" ] || { say "TD stopped: $p is not built"; exit 1; }; done
keep() { # copies, never deletes; ends with this script
  O=/c/Users/kylew/sparc-data/td-ckpt; mkdir -p $O; local last="" at=0
  while kill -0 $$ 2> /dev/null; do for p in "${Q[@]}"; do c="$P/$p/runs/_checkpoint"; t=$(grep -oE '"t":[0-9]+' "$c/meta.json" 2> /dev/null | head -1 | cut -d: -f2); [ -n "$t" ] || continue
    f=$O/$p-$t; [ -f $f.ckpt ] && continue; [ "$last" = "$p" ] && [ $((t - at)) -lt 14400 ] && [ $t -ge $at ] && continue
    cp "$c/meta.json" $f.json && cp "$c/state.ckpt" $f.tmp && cmp -s "$c/meta.json" $f.json && mv $f.tmp $f.ckpt && { last=$p; at=$t; echo "$(date -u +%FT%TZ) $p t=$t" >> $O/log.txt; }
  done; sleep 10; done; }
keep &
for i in "${!Q[@]}"; do
  p=${Q[$i]}; n=$((i + 1)); ok=0
  ls "$P/$p/runs/"2*/summary.json > /dev/null 2>&1 && { say "job $n of 5 done earlier: $p"; continue; }
  for try in 1 2 3; do
    [ -e "$STOP" ] && { say "TD paused by its STOP file before job $n"; exit 0; }
    y=0
    while :; do
      while [ "$(others)" != 0 ] || [ "$(busy)" != 0 ]; do [ $y = 0 ] && { y=1; say "TD yields before job $n of 5: another flood job is at the gate or running"; }; sleep 60; done
      # settle: a job whose gate opened seconds before ours has no browser up yet, so look again after 90 s
      bash "$GATE" 24 >> "$L" 2>&1 && [ "$(others)" = 0 ] && sleep 90 && [ "$(others)" = 0 ] && [ "$(busy)" = 0 ] && break
    done
    [ $y = 1 ] && say "TD resumes"
    say "job $n of 5: $p (try $try)"; t0=$(date +%s)
    node benchmarks/tidal/run.mjs "$p" 2>&1 | sed -uE 's/^job 1 of 1/  run/; s/^job 1 (done|FAILED)/  run \1/; s/\[batch\] job 1 of 1/[batch] run/' >> "$L"; rc=${PIPESTATUS[0]}
    [ "$rc" = 0 ] && { say "job $n done in $(( $(date +%s) - t0 )) s: $p"; ok=1; break; }
    say "job $n not finished (try $try of 3, rc=$rc); retrying in 5 min"; sleep 300
  done
  [ $ok = 1 ] || { say "TD stopped: job $n failed 3 times; finished runs are kept"; exit 1; }
done
say "ALL_DONE"; say "rc=0"
