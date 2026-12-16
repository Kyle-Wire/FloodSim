#!/usr/bin/env bash
# EXP-2026-305 (tidal cycle 3): Beach 35 St tide-only twin on build B (fe923cc1), one GPU run, cap 1 GPU h.
# Code: FloodSim-b305 (claude/project-thread-c3zw4v 9ea1102). Project: sparc-scratch/tidal-c3/exp305/projects/TIDE-edgemere-2026-04-18-B35.
# Yields to other flood jobs at the gate or running, then CHI wait_for_gpu.sh (SPARC_EXP gate). Watchdog: stops the run at
# 3600 s after it starts (no verdict). Keeps the first checkpoint. Live log Flood--tidal-b35.log; ends with ALL_DONE or rc=N.
# Stop before start: touch /c/Users/kylew/sparc-data/b35.STOP
set -uo pipefail
export PATH="/usr/bin:/mingw64/bin:/c/Program Files/nodejs:/c/Python314:/c/Python314/Scripts:/c/Windows/System32:/c/Windows/System32/WindowsPowerShell/v1.0:/c/Windows/System32/Wbem:$PATH"
export FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm FLOODSIM_PROJECTS=C:/Users/kylew/sparc-scratch/tidal-c3/exp305/projects
# Retry (r2): NWIS answers from the seeded cache only (attempt 1 failed on a live 502); a miss is refused, nothing sent.
export FLOODSIM_OFFLINE=waterservices.usgs.gov
export SPARC_EXP=FloodSim/EXP-2026-305-r2 SPARC_LIVE_LOG=C:/Users/kylew/sparc-live/logs/Flood--tidal-b35.log
FS=/c/Users/kylew/FloodSim-b305; cd "$FS" || exit 1
GATE=/c/Users/kylew/Desktop/CHI-runner/tools/gate2/wait_for_gpu.sh; STOP=/c/Users/kylew/sparc-data/b35.STOP
L=/c/Users/kylew/sparc-live/logs/Flood--tidal-b35.log; PJ=TIDE-edgemere-2026-04-18-B35; PD="$FLOODSIM_PROJECTS/$PJ"
CK=/c/Users/kylew/sparc-data/tidal-b35-ckpt-first; CAP=${CAP:-3024}
say() { echo "$(date -u +%FT%TZ)  $*" >> "$L"; }
others() { ps -ef | awk '{ c = ($5 ~ /^[A-Z]/) ? 7 : 6 } $c ~ /(^|\/)bash$/ && $(c+1) ~ /wait_for_gpu\.sh$/ { n++ } END { print n + 0 }'; }
busy() { powershell.exe -NoProfile -Command "@(Get-CimInstance Win32_Process | Where-Object { (\$_.Name -match 'chrome|msedge' -and \$_.CommandLine -match 'floodsim-batch') -or (\$_.Name -eq 'node.exe' -and \$_.CommandLine -match 'run-queue\.mjs|tools[\\/]batch\.mjs|suite\.mjs|validate\.mjs|calibrate\.mjs') }).Count" | tr -d '\r '; }
mine_kill() { powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { \$_.CommandLine -match 'FloodSim-b305' -or \$_.CommandLine -match '$PJ' } | ForEach-Object { Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }"; }
say "[0/3] EXP-2026-305-r2 (retry after NWIS 502): FloodSim $(git rev-parse --short HEAD), build B fe923cc1 checked on CPU, pid $$, cap ${CAP} s"
ls "$PD/runs/"2*/summary.json > /dev/null 2>&1 && { say "a finished run exists: nothing to do"; say "ALL_DONE"; exit 0; }
[ -e "$STOP" ] && { say "stopped by its STOP file before start"; say "rc=3"; exit 3; }
ahead() { python -I -c "
import json,glob,re
D='C:/Users/kylew/sparc-live/experiments/'
o=[]
for f in glob.glob(D+'FloodSim__EXP-2026-*.json'):
  r=json.load(open(f,encoding='utf-8')); m=re.search(r'EXP-2026-(\d{3})',r['key']); n=int(m[1]); h=float(r.get('gpu_h_cap',r.get('gpu_h_est')) or 0)
  # river 120 (coordinator 03:50Z), and any compound 5xx run or rerun with GPU hours (coordinator 06:17Z)
  if r['state'] in ('proposed','approved','running') and (n==120 or (500<=n<600 and h>0)): o.append(r['key'][9:]+' '+r['state'])
print('; '.join(sorted(o)))" | tr -d '\r'; }
i=0; while a=$(ahead); [ -n "$a" ]; do [ -e "$STOP" ] && { say "stopped by its STOP file before start"; say "rc=3"; exit 3; }; [ $((i%15)) = 0 ] && say "queued behind: $a"; i=$((i+1)); sleep 60; done
# Core storm check (e61bd3d, coordinator 04:02Z): open the project with NWIS cache-only, load the storm, run nothing.
# Must exit 0 and show the Inwood water level; exit 3 (no storm) or 1 (did not open) = stop, no GPU.
CO=$(mktemp); node tools/batch.mjs "$PJ" --check > "$CO" 2>&1; c=$?; cat "$CO" >> "$L"
if [ "$c" != 0 ]; then say "storm check FAILED (exit $c): not starting, no GPU used"; say "rc=5"; exit 5; fi
grep -q "water level" "$CO" || { say "storm check exit 0 but no water level in the storm: not starting, no GPU used"; say "rc=5"; exit 5; }
say "storm check OK: $(grep 'storm (' "$CO" | tail -1 | sed 's/^[^ ]*  //')"; rm -f "$CO"
# OSM guard (river 04:18Z): refuse if the box's extract gives 0 buildings or 0 roads (osm_local.py smallest-extract pick).
og=$(python -I /c/Users/kylew/sparc-scratch/tidal-c3/tools/osmguard305.py "$FS" "$FLOODSIM_OSM_DIR" "$PD/project.json" 2>&1); c=$?; say "$og"
[ "$c" != 0 ] && { say "OSM guard REFUSED (0 buildings or 0 roads, or no extract): not starting, no GPU used"; say "rc=5"; exit 5; }
# City-drains check (coordinator 06:17Z: compound CB520's batch build fell back to the synthetic net). Open the project with
# no URL flag (as the batch path does), GPU off, NWIS cache-only, on the same commit; want sha fe923cc1, 472 city inlets, 12 outfalls.
dc=$(cd /c/Users/kylew/sparc-scratch/tidal-c3/tools && FLOODSIM_OFFLINE=waterservices.usgs.gov node check305.mjs > /dev/null 2>&1; python -I -c "
import json,sys
j=json.load(open('C:/Users/kylew/sparc-scratch/tidal-c3/exp305/check305.json')); u=j['util']
ok=j['sha'].startswith('fe923cc1') and j['sha2']==j['sha'] and u['utilityInlets']['n']==472 and u['utilityOutfalls']['n']==12
print(('OK' if ok else 'MISMATCH')+f\" sha {j['sha'][:8]} rebuild {j['sha2'][:8]}, {j['nodes']} nodes {j['pipes']} pipes, city inlets {u['utilityInlets']['n']}, outfalls {u['utilityOutfalls']['n']}\")
sys.exit(0 if ok else 5)" 2>&1); c=$?; say "drains check: $dc"
[ "$c" != 0 ] && { say "drains check REFUSED (not build B with city drains): not starting, no GPU used"; say "rc=5"; exit 5; }
y=0
while :; do
  while [ "$(others)" != 0 ] || [ "$(busy)" != 0 ]; do [ $y = 0 ] && { y=1; say "yields: another flood job is at the gate or running"; }; sleep 60; done
  bash "$GATE" 24 >> "$L" 2>&1; g=$?; [ "$g" = 2 ] && { say "GPU gate REFUSED (rc=2): not starting"; say "rc=2"; exit 2; }
  [ "$g" = 0 ] && [ "$(others)" = 0 ] && sleep 90 && [ "$(others)" = 0 ] && [ "$(busy)" = 0 ] && break
done
[ $y = 1 ] && say "resumes"
say "[1/3] run started on the GPU: $PJ"; t0=$(date +%s)
node benchmarks/tidal/run.mjs "$PJ" >> "$L" 2>&1 &
RP=$!; kept=0; capped=0
while kill -0 $RP 2>/dev/null; do
  sleep 20; el=$(( $(date +%s) - t0 ))
  if [ $kept = 0 ] && [ -f "$PD/runs/_checkpoint/meta.json" ]; then sleep 20; rm -rf "$CK.tmp"; cp -r "$PD/runs/_checkpoint" "$CK.tmp" && mv "$CK.tmp" "$CK" && { kept=1; say "first checkpoint kept at $CK (${el} s)"; }; fi
  if [ $el -ge $CAP ]; then capped=1; say "CAP: ${el} s on the GPU, stopping the run (no verdict)"; mine_kill; kill $RP 2>/dev/null; break; fi
done
wait $RP 2>/dev/null; rc=$?; el=$(( $(date +%s) - t0 ))
say "[2/3] run ended after ${el} s (GPU h $(awk "BEGIN{printf \"%.3f\", $el/3600}")), rc=$rc$([ $capped = 1 ] && echo ', CAPPED')"
[ $capped = 1 ] && { say "rc=4"; exit 4; }
ls "$PD/runs/"2*/summary.json > /dev/null 2>&1 || { say "no finished run"; say "rc=1"; exit 1; }
say "[3/3] finished run: $(ls -d "$PD/runs/"2* | tail -1)"; say "ALL_DONE"; say "rc=0"
