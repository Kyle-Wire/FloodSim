#!/usr/bin/env bash
# FloodSim/EXP-2026-137 A7 timing (T3 GPU, cap 0.3 GPU h = 1080 s, TEST, no level read; Kyle card 16:26Z "Yes, build and time it").
# 1) CPU: write the short-box Schuylkill project (plan-a6.mjs --ds 0.01 --write: the plan-a7 box, 5.15 M cells, 2 m).
# 2) idle-host check (as EXP-136), GPU gate, then c8/exp135/run.mjs on that project at the default fill (K 64), fillTrace=1, the
#    fill set in the page to 2 h; stopped once the page logs "Fill trace: hour 2" (no steps, no run filed, no level read).
# Output c8/exp137/01474500/timing/ (trace lines, GPU samples, wall), committed from a temp worktree.
#   SPARC_RUN_ID=<runs.py new ...> bash benchmarks/cycles/c8/exp137/time137.sh
[ -n "$SPARC_RUN_ID" ] || { echo "SPARC_RUN_ID missing"; exit 2; }
export SPARC_EXP=${SPARC_EXP:-FloodSim/EXP-2026-138} SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--$SPARC_RUN_ID.log
export SPARC_PYTHON=/c/Python314/python.exe FLOODSIM_PYTHON=C:/Python314/python.exe FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm
[ -n "$USGS_API_KEY" ] || . /c/Users/kylew/rt2-runner/key.sh
FS=${FS:-/c/Users/kylew/FloodSim-c7}; cd $FS || exit 9
CHI=${CHI:-/c/Users/kylew/Desktop/CHI-runner}; BR=${BR:-claude/project-thread-mls5pz}
X=benchmarks/cycles/c8/exp137; D=$X/01474500/timing; L=/c/Users/kylew/sparc-live/logs/exp137; P="$HOME/Documents/FloodSim Projects"; CAP=1080
mkdir -p $L/tmp $D; export TEMP='C:\Users\kylew\sparc-live\logs\exp137\tmp' TMP='C:\Users\kylew\sparc-live\logs\exp137\tmp'
say() { echo "$(date -u +%FT%TZ)  $*" >> $SPARC_LIVE_LOG; }
mine_off() { powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | ?{ \$_.Name -match 'msedge|chrome' -and \$_.CommandLine -like '*exp137\\tmp\\floodsim-batch*' } | %{ Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" > /dev/null 2>&1; }
commit() { local wt=$L/wt; git fetch -q origin $BR; rm -rf $wt; git worktree add -q --detach $wt FETCH_HEAD || { say "PUSH FAILED (worktree)"; return 1; }
  mkdir -p $wt/$D; cp -r $D/. $wt/$D/; ( cd $wt && git add $D && git commit -q -m "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && for i in 1 2 3 4; do git push -q origin HEAD:refs/heads/$BR && exit 0
    git fetch -q origin $BR && git rebase -q FETCH_HEAD; sleep $((i*15)); done; exit 1 ) || say "PUSH FAILED"; git worktree remove --force $wt; }
say "EXP-2026-137 A7 timing start: $(git rev-parse --short HEAD); [1/3] build"
if [ -f "$P/RT-3 01474500 A/project.json" ]; then proj="RT-3 01474500 A"; say "project $proj already built (run -0013, 16:27Z): used as is, not rebuilt"; echo "PROJECT $proj (built by run -0013)" > $L/build.log
else node $X/plan-a6.mjs --ds 0.01 --write > $L/build.log 2>&1; r=$?; cat $L/build.log >> $SPARC_LIVE_LOG
proj=$(grep -a '^PROJECT ' $L/build.log | sed 's/^PROJECT //'); [ $r -eq 0 ] && [ -n "$proj" ] || { say "build failed (rc $r)"; say "rc=4"; exit 4; }; fi
cp $L/build.log $D/build.log
say "[2/3] idle-host check"; idle=0; w=0
while [ $w -lt 1800 ]; do cpu=$(powershell.exe -NoProfile -Command "[math]::Round(((Get-Counter '\\Processor(_Total)\\% Processor Time' -SampleInterval 5 -MaxSamples 12).CounterSamples.CookedValue | Measure-Object -Average).Average)" | tr -dc '0-9')
  say "idle-host check: CPU ${cpu:-?} % over 60 s"; if [ -n "$cpu" ] && [ "$cpu" -lt 25 ]; then idle=1; break; fi; sleep 120; w=$((w+180)); done
[ $idle -eq 1 ] || { say "host not idle within 30 min; stopping before the GPU"; say "rc=5"; exit 5; }
bash $CHI/tools/gate2/wait_for_gpu.sh 6 > $L/gate.last 2>&1; r=$?
{ [ $r -eq 0 ] && tail -1 $L/gate.last | grep -aqE "free \(|queue: claimed by"; } || { say "GPU gate refused or gave up (exit $r): $(tail -1 $L/gate.last)"; say "rc=3"; exit 3; }
log=$L/timing.log; t0=$(date +%s); say "[3/3] $proj: K 64, fillTrace=1, fill 2 h in the page; cap $CAP s"
( while :; do echo "$(date -u +%T),$(nvidia-smi --query-gpu=utilization.gpu,clocks.sm,memory.used --format=csv,noheader,nounits | tr -d ' \r')"; sleep 5; done ) > $D/gpu.csv & sp=$!
FILLH=2 FILLTRACE=1 CKEVERY=30 SERVER_LOG="$(cygpath -w $log.server)" node benchmarks/cycles/c8/exp135/run.mjs "$proj" > $log 2>&1 & pid=$!
rc=0; while kill -0 $pid 2>/dev/null; do sleep 5; el=$(( $(date +%s) - t0 ))
  if grep -aq "Fill trace: hour 2" $log; then taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off; break; fi
  if [ $el -ge $CAP ]; then taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off; say "STOPPED AT CAP ($el s)"; rc=7; break; fi; done
kill $sp 2>/dev/null; mine_off; echo $(( $(date +%s) - t0 )) > $D/wall.s
cp $log $D/timing.log; grep -a "Fill trace:\|Fill: \|set-up\|Setup\|setup" $log > $D/trace.txt
say "timing wall $(cat $D/wall.s) s; $(grep -a 'Fill trace: hour' $log | tail -2 | sed 's/^.*Fill trace: //' | tr '\n' ' ')"
commit "EXP-2026-137 A7 timing: Schuylkill short box, set-up + 2 fill hours at K64 (no level read)"
[ $rc -eq 0 ] && { say "GPU time $(cat $D/wall.s) s"; say "ALL_DONE"; } || { say "rc=$rc"; exit $rc; }
