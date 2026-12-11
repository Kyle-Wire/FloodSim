#!/usr/bin/env bash
# TI2 (FASTLOOP A5.1): TO (tag O2, The Battery) and TI (tag I2, USGS 01311850) at hamilton and beach84 on replay dates
# 2026-04-18 and 2024-11-13, April first. 8 runs, one at a time, no score read here. Checkpointed: a finished run is skipped.
# Before every run: if another flood job is at the GPU gate or on the GPU, it goes first; then our own wait_for_gpu.
# Only "<UTC>  ALL_DONE" closes the log, after all 8. Stop between runs: touch /c/Users/kylew/sparc-data/ti2.STOP
# Detached (Git Bash):  cd /c/Users/kylew/FloodSim-tidal && nohup bash benchmarks/tidal/run-ti2.sh > /dev/null 2>&1 &
set -uo pipefail
export PATH="/usr/bin:/mingw64/bin:/c/Program Files/nodejs:/c/Python314:/c/Python314/Scripts:/c/Windows/System32:/c/Windows/System32/WindowsPowerShell/v1.0:/c/Windows/System32/Wbem:$PATH"
export FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm
cd "$(dirname "$0")/../.." || exit 1
GATE=/c/Users/kylew/Desktop/CHI-runner/tools/gate2/wait_for_gpu.sh; STOP=/c/Users/kylew/sparc-data/ti2.STOP
L="${SPARC_LIVE_LOGS:-/c/Users/kylew/sparc-live/logs}/Flood--tidal-probe.log"; P="$HOME/Documents/FloodSim Projects"
say() { echo "$(date -u +%FT%TZ)  $*" >> "$L"; }
# another thread's job at the gate (Git Bash wait_for_gpu) or running: ours is never up at the moments this is asked
others() { ps -ef | awk '{ c = ($5 ~ /^[A-Z]/) ? 7 : 6 } $c ~ /(^|\/)bash$/ && $(c+1) ~ /wait_for_gpu\.sh$/ { n++ } END { print n + 0 }'; }
busy() { powershell.exe -NoProfile -Command "@(Get-CimInstance Win32_Process | Where-Object { (\$_.Name -match 'chrome|msedge' -and \$_.CommandLine -match 'floodsim-batch') -or (\$_.Name -eq 'node.exe' -and \$_.CommandLine -match 'run-queue\.mjs|tools[\\/]batch\.mjs|suite\.mjs|validate\.mjs|calibrate\.mjs') }).Count" | tr -d '\r '; }
Q=(); for d in 2026-04-18 2024-11-13; do for b in hamilton beach84; do for t in O2 I2; do Q+=("TIDE-$b-$d-$t"); done; done; done
say "TI2 (A5.1): FloodSim $(git rev-parse --short HEAD), pid $$, 8 runs, April first"
B="node benchmarks/tidal/build.mjs --sensors benchmarks/tidal/data/floodnet-sensors.csv --box hamilton,beach84 --dates 2026-04-18,2024-11-13 --drain network"
[ -f "$P/${Q[0]}/project.json" ] || { $B --tag O2 >> "$L" 2>&1 && $B --tag I2 --set tideSite=01311850 >> "$L" 2>&1 || { say "TI2 stopped: building the projects failed"; exit 1; }; }
for i in "${!Q[@]}"; do
  p=${Q[$i]}; n=$((i + 1)); ok=0
  ls "$P/$p/runs/"2*/summary.json > /dev/null 2>&1 && { say "job $n of 8 done earlier: $p"; continue; }
  for try in 1 2 3; do
    [ -e "$STOP" ] && { say "TI2 paused by its STOP file before job $n"; exit 0; }
    y=0
    while :; do
      while [ "$(others)" != 0 ] || [ "$(busy)" != 0 ]; do [ $y = 0 ] && { y=1; say "TI2 yields before job $n of 8: another flood job is at the gate or running"; }; sleep 60; done
      # settle: a job whose gate opened seconds before ours has no browser up yet, so look again after 90 s
      bash "$GATE" 24 >> "$L" 2>&1 && [ "$(others)" = 0 ] && sleep 90 && [ "$(others)" = 0 ] && [ "$(busy)" = 0 ] && break
    done
    [ $y = 1 ] && say "TI2 resumes"
    say "job $n of 8: $p (try $try)"; t0=$(date +%s)
    node benchmarks/tidal/run.mjs "$p" 2>&1 | sed -uE 's/^job 1 of 1/  run/; s/^job 1 (done|FAILED)/  run \1/; s/\[batch\] job 1 of 1/[batch] run/' >> "$L"; rc=${PIPESTATUS[0]}
    [ "$rc" = 0 ] && { say "job $n done in $(( $(date +%s) - t0 )) s: $p"; ok=1; break; }
    say "job $n not finished (try $try of 3, rc=$rc); retrying in 5 min"; sleep 300
  done
  [ $ok = 1 ] || { say "TI2 stopped: job $n failed 3 times; finished runs are kept"; exit 1; }
done
say "ALL_DONE"; say "rc=0"
