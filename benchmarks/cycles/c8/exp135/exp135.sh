#!/usr/bin/env bash
# FloodSim/EXP-2026-135 (T2 GPU, cap 0.8 GPU h = 2880 s, DEV; needs coordinator approval). Where the low-flow fill's wall time goes on
# the EXACT build EXP-133 ran ("RT-3 01410784 A peaks rising", NOT rebuilt), fill set in the page to 3 h (no settle), fillTrace=1:
#   arm 1 fillK 64, arm 2 fillK=sized; each stopped once the page logs "Fill trace: hour 3" (no steps, no run filed).
# nvidia-smi sampled every 5 s beside each arm. Output: c8/exp135/out/ (trace lines, GPU samples), committed from a temp worktree.
#   SPARC_RUN_ID=<runs.py new --model floodsim --region camden-nj --exp FloodSim/EXP-2026-135> bash benchmarks/cycles/c8/exp135/exp135.sh
[ -n "$SPARC_RUN_ID" ] || { echo "SPARC_RUN_ID missing"; exit 2; }
export SPARC_EXP=FloodSim/EXP-2026-135 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--$SPARC_RUN_ID.log
export SPARC_PYTHON=/c/Python314/python.exe FLOODSIM_PYTHON=C:/Python314/python.exe FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm
[ -n "$USGS_API_KEY" ] || . /c/Users/kylew/rt2-runner/key.sh
FS=${FS:-/c/Users/kylew/FloodSim-c7}; cd $FS || exit 9
CHI=${CHI:-/c/Users/kylew/Desktop/CHI-runner}; BR=${BR:-claude/project-thread-mls5pz}
X=benchmarks/cycles/c8/exp135; D=$X/out; L=/c/Users/kylew/sparc-live/logs/exp135; P="$HOME/Documents/FloodSim Projects"; proj="RT-3 01410784 A peaks rising"; CAP=2880
mkdir -p $L/tmp $D; export TEMP='C:\Users\kylew\sparc-live\logs\exp135\tmp' TMP='C:\Users\kylew\sparc-live\logs\exp135\tmp'
say() { echo "$(date -u +%FT%TZ)  $*" >> $SPARC_LIVE_LOG; }
used() { cat $L/used.s 2>/dev/null || echo 0; }
mine_off() { powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | ?{ \$_.Name -match 'msedge|chrome' -and \$_.CommandLine -like '*exp135\\tmp\\floodsim-batch*' } | %{ Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" > /dev/null 2>&1; }
commit() { local wt=$L/wt; git fetch -q origin $BR; rm -rf $wt; git worktree add -q --detach $wt FETCH_HEAD || { say "PUSH FAILED (worktree)"; return 1; }
  mkdir -p $wt/$X; cp -r $X/. $wt/$X/; ( cd $wt && git add $X && git commit -q -m "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && for i in 1 2 3 4; do git push -q origin HEAD:refs/heads/$BR && exit 0
    git fetch -q origin $BR && git rebase -q FETCH_HEAD; sleep $((i*15)); done; exit 1 ) || say "PUSH FAILED"; git worktree remove --force $wt; }
R="$P/$proj/runs"; [ -d "$R" ] || { say "project $proj not found"; say "rc=4"; exit 4; }
say "EXP-2026-135 start: $(git rev-parse --short HEAD); $proj (not rebuilt), fill 3 h in the page, fillTrace=1, arm 1 K64, arm 2 sized; cap $CAP s"
bash $CHI/tools/gate2/wait_for_gpu.sh 6 > $L/gate.last 2>&1; r=$?
{ [ $r -eq 0 ] && tail -1 $L/gate.last | grep -aqE "free \(|queue: claimed by"; } || { say "GPU gate refused or gave up (exit $r): $(tail -1 $L/gate.last)"; say "rc=3"; exit 3; }
kill_arm() { taskkill //PID $(cat /proc/$1/winpid) //T //F > /dev/null 2>&1; mine_off; }
arm() { local k=$1 fk=$2 log=$L/arm$1.log t0 pid base sp
  base=$(used); t0=$(date +%s); say "[$k/2] fillK ${fk:-64}, fillTrace=1, fill 3 h: Run (GPU time so far $base s)"
  [ -d "$R/_checkpoint" ] && mv "$R/_checkpoint" "$R/_checkpoint.aside-exp135-$k-$(date -u +%H%M%S)"
  ( while :; do echo "$(date -u +%T),$(nvidia-smi --query-gpu=utilization.gpu,clocks.sm,memory.used --format=csv,noheader,nounits | tr -d ' \r')"; sleep 5; done ) > $D/arm$k.gpu.csv & sp=$!
  FILLH=3 FILLK=$fk FILLTRACE=1 CKEVERY=30 SERVER_LOG="$(cygpath -w $log.server)" node $X/run.mjs "$proj" > $log 2>&1 & pid=$!
  while kill -0 $pid 2>/dev/null; do sleep 5; echo $((base + $(date +%s) - t0)) > $L/used.s
    if grep -aq "Fill trace: hour 3" $log; then kill_arm $pid; break; fi
    if [ $(used) -ge $CAP ]; then kill_arm $pid; kill $sp; say "[$k/2] STOPPED AT CAP ($(used) s)"; cp $log $D/arm$k.log; return 7; fi; done
  kill $sp 2>/dev/null; mine_off; cp $log $D/arm$k.log; grep -a "Fill trace:\|Fill: \|fillK" $log > $D/arm$k.trace.txt
  echo $(( $(date +%s) - t0 )) > $D/arm$k.wall.s; say "[$k/2] done in $(cat $D/arm$k.wall.s) s; $(grep -a 'Fill trace: hour' $log | tail -1 | sed 's/^.*Fill trace: //')"; }
arm 1 "" || { r=$?; commit "EXP-2026-135: arm 1 stopped (rc $r)"; say "rc=$r"; exit $r; }
arm 2 sized || { r=$?; commit "EXP-2026-135: arm 2 stopped (rc $r)"; say "rc=$r"; exit $r; }
commit "EXP-2026-135: fill traces on the EXP-133 build, K64 vs sized, 3 fill hours each"
say "GPU time used $(used) s"; say "ALL_DONE"
