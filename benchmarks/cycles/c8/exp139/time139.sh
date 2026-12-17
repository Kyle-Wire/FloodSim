#!/usr/bin/env bash
# DIAG=1 (diagnostic rerun, Kyle's pick on the stall card): also logs host counters every 5 s to <timing>/host.csv (free RAM MB,
# hard page faults/s, pagefile % used, and CPU % + working set MB of the top 3 msedge/chrome processes), writes <timing>-diag/.
# Both modes stop early when the app logs "Land cover unavailable" (tool failure, as exp138.sh).
# FloodSim/EXP-2026-139 stage 3 timing (T3 GPU, cap 0.3 GPU h = 1080 s per site, TEST, no level read; Kyle typed approval 20:52Z,
# timing cap 0.6 GPU h in all). time137.sh copied; only the site, the build step, the paths and the commit message changed.
# 1) CPU: write the site's project (exp139/build139.mjs, the filed peak-stepped plan; reused if already built).
# 2) idle-host check (as EXP-136), GPU gate, then c8/exp135/run.mjs on that project at the default fill (K 64), fillTrace=1, the
#    fill set in the page to 2 h; stopped once the page logs "Fill trace: hour 2" (no steps, no run filed, no level read).
# Output c8/exp139/<site>/timing/ (trace lines, GPU samples, wall), committed from a temp worktree.
#   SPARC_RUN_ID=<runs.py new ...> bash benchmarks/cycles/c8/exp139/time139.sh 01480015|01408029
[ -n "$SPARC_RUN_ID" ] || { echo "SPARC_RUN_ID missing"; exit 2; }
SITE=$1; case "$SITE" in 01480015|01408029) ;; *) echo "usage: time139.sh 01480015|01408029"; exit 2;; esac
export SPARC_EXP=${SPARC_EXP:-FloodSim/EXP-2026-139} SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--$SPARC_RUN_ID.log
export SPARC_PYTHON=/c/Python314/python.exe FLOODSIM_PYTHON=C:/Python314/python.exe FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm
[ -n "$USGS_API_KEY" ] || . /c/Users/kylew/rt2-runner/key.sh
FS=${FS:-/c/Users/kylew/FloodSim-c7}; cd $FS || exit 9
CHI=${CHI:-/c/Users/kylew/Desktop/CHI-runner}; BR=${BR:-claude/project-thread-mls5pz}
X=benchmarks/cycles/c8/exp139; D=$X/$SITE/timing${DIAG:+-diag}; L=/c/Users/kylew/sparc-live/logs/exp139/$SITE; P="$HOME/Documents/FloodSim Projects"; CAP=1080
mkdir -p $L/tmp $D; export TEMP="$(cygpath -w $L/tmp)" TMP="$(cygpath -w $L/tmp)"
say() { echo "$(date -u +%FT%TZ)  $*" >> $SPARC_LIVE_LOG; }
mine_off() { powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | ?{ \$_.Name -match 'msedge|chrome' -and \$_.CommandLine -like '*exp139\\$SITE\\tmp\\floodsim-batch*' } | %{ Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" > /dev/null 2>&1; }
commit() { local wt=$L/wt; git fetch -q origin $BR; rm -rf $wt; git worktree add -q --detach $wt FETCH_HEAD || { say "PUSH FAILED (worktree)"; return 1; }
  mkdir -p $wt/$D; cp -r $D/. $wt/$D/; ( cd $wt && git add $D && git commit -q -m "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && for i in 1 2 3 4; do git push -q origin HEAD:refs/heads/$BR && exit 0
    git fetch -q origin $BR && git rebase -q FETCH_HEAD; sleep $((i*15)); done; exit 1 ) || say "PUSH FAILED"; git worktree remove --force $wt; }
say "EXP-2026-139 timing $SITE start: $(git rev-parse --short HEAD); [1/3] build"
node $X/build139.mjs --site $SITE --dx 2 > $L/build.log 2>&1; r=$?; cat $L/build.log >> $SPARC_LIVE_LOG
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
say "timing wall $(cat $D/wall.s) s; $(grep -a 'Fill trace: hour' $log | tail -2 | sed 's/^.*Fill trace: //' | tr '\n' ' ')"
commit "EXP-2026-139 timing${DIAG:+ (diagnostic)} $SITE: set-up + 2 fill hours at K64 (no level read)"
[ $rc -eq 0 ] && { say "GPU time $(cat $D/wall.s) s"; say "ALL_DONE"; } || { say "rc=$rc"; exit $rc; }
