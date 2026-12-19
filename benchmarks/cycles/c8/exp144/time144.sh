#!/usr/bin/env bash
# FloodSim/EXP-2026-144 timing (GPU; DEV sites; Kyle typed approval 18 Dec 17:11:44Z, cmsg ...W9CXYcTFiyYPjbM4E6wnWf: timing
# cap 0.5 GPU h, then the two DEV scored runs, total 3.0 GPU h). c8/exp143/time143.sh copied; changed: the site is an argument
# (01467048 Pennypack or 01410784 Sicklerville), the build step (exp144/build144.mjs, the A1 plan checks again, RUN_TAG=time so the
# filed plan files stay), the cap (900 s per site, 1800 s = 0.5 GPU h for both), the paths and messages, and the rule item 5 setup
# check: one river inflow logged, "cells outside the polygon are walls, not sinks" logged, the other edges closed except the
# outlet side; written to <timing>/setup.json. No level read.
#   SPARC_RUN_ID=<runs.py new ...> [TCAP=<s>, default 900; Kyle raised the timing cap 18:23Z] bash benchmarks/cycles/c8/exp144/time144.sh <site>
[ -n "$SPARC_RUN_ID" ] || { echo "SPARC_RUN_ID missing"; exit 2; }
SITE=$1; case "$SITE" in 01467048|01410784) ;; 01480015) [ -n "$HELD" ] || { echo "01480015 needs HELD=1 (A3)"; exit 2; };; *) echo "site 01467048, 01410784 or 01480015 with HELD=1"; exit 2;; esac
export SPARC_EXP=${SPARC_EXP:-FloodSim/EXP-2026-144} SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--$SPARC_RUN_ID.log
export SPARC_PYTHON=/c/Python314/python.exe FLOODSIM_PYTHON=C:/Python314/python.exe FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm
[ -n "$USGS_API_KEY" ] || . /c/Users/kylew/rt2-runner/key.sh
FS=${FS:-/c/Users/kylew/FloodSim-c7}; cd $FS || exit 9
CHI=${CHI:-/c/Users/kylew/Desktop/CHI-runner}; BR=${BR:-claude/project-thread-mls5pz}
X=benchmarks/cycles/c8/exp144; D=$X/$SITE/timing${DIAG:+-diag}; L=/c/Users/kylew/sparc-live/logs/exp144/$SITE; P="$HOME/Documents/FloodSim Projects"; CAP=${TCAP:-900}
mkdir -p $L/tmp $D; export TEMP="$(cygpath -w $L/tmp)" TMP="$(cygpath -w $L/tmp)"
say() { echo "$(date -u +%FT%TZ)  $*" >> $SPARC_LIVE_LOG; }
mine_off() { powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | ?{ \$_.Name -match 'msedge|chrome' -and \$_.CommandLine -like '*exp144\\$SITE\\tmp\\floodsim-batch*' } | %{ Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" > /dev/null 2>&1; }
commit() { local wt=$L/wt; git fetch -q origin $BR; rm -rf $wt; git worktree add -q --detach $wt FETCH_HEAD || { say "PUSH FAILED (worktree)"; return 1; }
  mkdir -p $wt/$D; cp -r $D/. $wt/$D/; ( cd $wt && git add $D && git commit -q -m "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && for i in 1 2 3 4; do git push -q origin HEAD:refs/heads/$BR && exit 0
    git fetch -q origin $BR && git rebase -q FETCH_HEAD; sleep $((i*15)); done; exit 1 ) || say "PUSH FAILED"; git worktree remove --force $wt; }
say "EXP-2026-144 timing $SITE start: $(git rev-parse --short HEAD); [1/3] build"
RUN_TAG=time node $X/build144.mjs --site $SITE ${HELD:+--held} ${GROW:+--grow $GROW} > $L/build.log 2>&1; r=$?; cat $L/build.log >> $SPARC_LIVE_LOG
proj=$(grep -a '^PROJECT ' $L/build.log | sed 's/^PROJECT //'); [ $r -eq 0 ] && [ -n "$proj" ] || { say "build failed (rc $r)"; say "rc=4"; exit 4; }
cp $L/build.log $D/build.log
say "[2/3] idle-host check"; idle=0; w=0
while [ $w -lt 1800 ]; do cpu=$(powershell.exe -NoProfile -Command "[math]::Round(((Get-Counter '\\Processor(_Total)\\% Processor Time' -SampleInterval 5 -MaxSamples 12).CounterSamples.CookedValue | Measure-Object -Average).Average)" | tr -dc '0-9')
  say "idle-host check: CPU ${cpu:-?} % over 60 s"; if [ -n "$cpu" ] && [ "$cpu" -lt 25 ]; then idle=1; break; fi; sleep 120; w=$((w+180)); done
[ $idle -eq 1 ] || { say "host not idle within 30 min; stopping before the GPU"; say "rc=5"; exit 5; }
bash $CHI/tools/gate2/wait_for_gpu.sh 6 > $L/gate.last 2>&1; r=$?
{ [ $r -eq 0 ] && tail -1 $L/gate.last | grep -aqE "free \(|queue: claimed by"; } || { say "GPU gate refused or gave up (exit $r): $(tail -1 $L/gate.last)"; say "rc=3"; exit 3; }
log=$L/timing.log; t0=$(date +%s); say "[3/3] $proj: K 64, fillTrace=1, fill 2 h in the page; cap $CAP s"
[ -n "$DIAG" ] && ( while :; do powershell.exe -NoProfile -Command "\$m=(Get-Counter '\\Memory\\Available MBytes','\\Memory\\Pages Input/sec','\\Paging File(_Total)\\% Usage' -SampleInterval 1 -MaxSamples 1).CounterSamples.CookedValue; \$p=Get-Process msedge,chrome -ErrorAction SilentlyContinue | Sort-Object CPU -Descending | Select-Object -First 3 | %{ '{0}:{1:N0}s:{2:N0}MB' -f \$_.Id,\$_.CPU,(\$_.WorkingSet64/1MB) }; '{0},{1:N0},{2:N0},{3:N1},{4}' -f (Get-Date).ToUniversalTime().ToString('HH:mm:ss'),\$m[0],\$m[1],\$m[2],(\$p -join ' ')" | tr -d '\r'; sleep 4; done ) > $D/host.csv & hp=$!
( while :; do echo "$(date -u +%T),$(nvidia-smi --query-gpu=utilization.gpu,clocks.sm,memory.used --format=csv,noheader,nounits | tr -d ' \r')"; sleep 5; done ) > $D/gpu.csv & sp=$!
FILLH=2 FILLTRACE=1 CKEVERY=30 SERVER_LOG="$(cygpath -w $log.server)" node benchmarks/cycles/c8/exp135/run.mjs "$proj" > $log 2>&1 & pid=$!
rc=0; while kill -0 $pid 2>/dev/null; do sleep 5; el=$(( $(date +%s) - t0 ))
  if grep -aiq "Land cover unavailable" $log; then taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off; say "Land cover unavailable in the app log: stopped early (tool failure)"; rc=6; break; fi
  if grep -aq "Fill trace: hour 2" $log; then taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off; break; fi
  if [ $el -ge $CAP ]; then taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off; say "STOPPED AT CAP ($el s)"; rc=7; break; fi; done
kill $sp ${hp:-} 2>/dev/null; mine_off; echo $(( $(date +%s) - t0 )) > $D/wall.s
cp $log $D/timing.log; grep -a "Fill trace:\|Fill: \|set-up\|Setup\|setup" $log > $D/trace.txt
# rule item 5: the setup lines (model setup only, no level)
n1=$(grep -ac "River inflow: steady-flow test at" $log); nw=$(grep -ac "cells outside the polygon are walls, not sinks" $log); ne=$(grep -ac "Other edges closed" $log)
grep -a "River inflow:\|Model area edge:\|Other edges\|River outlet:" $log > $D/setup-lines.txt
ok=false; [ "$n1" -ge 1 ] && [ "$n1" -le 2 ] && ok=true
echo "{\"rule\": \"EXP-2026-144 item 5\", \"inflowLines\": $n1, \"wallLines\": $nw, \"edgesClosedLines\": $ne, \"pass\": $ok, \"note\": \"wall and edge lines may be filtered by the batch runner; the run's summary.json solver.polyEdge/sides is the check at scoring (check144.mjs)\"}" > $D/setup.json
say "setup check (item 5): inflow lines $n1, wall lines $nw, edges-closed lines $ne -> $( $ok && echo PASS || echo FAIL)"
$ok || { [ $rc -eq 0 ] && rc=8; }
say "timing wall $(cat $D/wall.s) s; $(grep -a 'Fill trace: hour' $log | tail -2 | sed 's/^.*Fill trace: //' | tr '\n' ' ')"
commit "EXP-2026-144 timing $SITE (floodplain area, walls): set-up + 2 fill hours at K64 + setup check (no level read)"
[ $rc -eq 0 ] && { say "GPU time $(cat $D/wall.s) s"; say "ALL_DONE"; } || { say "rc=$rc"; exit $rc; }
