#!/usr/bin/env bash
# FloodSim/EXP-2026-132 (T3 GPU, cap 0.6 GPU h = 2160 s, DEV; approved by the coordinator 17 Dec 06:21Z). Run-to-run control:
# EXP-131 arm 1 again (fillK 64, unbroken, fill 1 h in the page, checkpoint every 3 min, same commit and worktree), then
# compare.mjs (EXP-130's, unchanged) 131 arm 1 vs control, rasterdiff.mjs on max_speed.asc for both pairs, judge.mjs = the
# EXP-132 pass line and EXP-131 amendment A1, all registered before this ran.
#   SPARC_RUN_ID=<python tools/os/runs.py new --model floodsim --region philadelphia-pa --exp FloodSim/EXP-2026-132> bash benchmarks/cycles/c8/exp132/exp132.sh
[ -n "$SPARC_RUN_ID" ] || { echo "SPARC_RUN_ID missing"; exit 2; }
export SPARC_EXP=FloodSim/EXP-2026-132 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--$SPARC_RUN_ID.log
export SPARC_PYTHON=/c/Python314/python.exe FLOODSIM_PYTHON=C:/Python314/python.exe FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm
[ -n "$USGS_API_KEY" ] || . /c/Users/kylew/rt2-runner/key.sh
FS=${FS:-/c/Users/kylew/FloodSim-c7}; cd $FS || exit 9
CHI=${CHI:-/c/Users/kylew/Desktop/CHI-runner}; BR=${BR:-claude/project-thread-mls5pz}
C8=benchmarks/cycles/c8; X=$C8/exp132; D=$X/out; L=/c/Users/kylew/sparc-live/logs/exp132; P="$HOME/Documents/FloodSim Projects"; proj="RT-3 01467048 A"; CAP=2160
mkdir -p $L/tmp $D; export TEMP='C:\Users\kylew\sparc-live\logs\exp132\tmp' TMP='C:\Users\kylew\sparc-live\logs\exp132\tmp'
say() { echo "$(date -u +%FT%TZ)  $*" >> $SPARC_LIVE_LOG; }
mine_off() { powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | ?{ \$_.Name -match 'msedge|chrome' -and \$_.CommandLine -like '*exp132\\tmp\\floodsim-batch*' } | %{ Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" > /dev/null 2>&1; }
push() { for i in 1 2 3 4; do git push -q -u origin HEAD:refs/heads/$BR && return 0; git fetch -q origin $BR && git merge -q --no-edit FETCH_HEAD; sleep $((i*15)); done; say "PUSH FAILED"; }
commit() { git add $X; git commit -q -m "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && push; }
R="$P/$proj/runs"; A1RUN=$(cat $C8/exp131/out/arm1.RUN); B1RUN=$(cat $C8/exp131/out/arm2.RUN)
[ -d "$R/$A1RUN" ] && [ -d "$R/$B1RUN" ] || { say "EXP-131 run folders missing"; say "rc=4"; exit 4; }
say "EXP-2026-132 start: $(git rev-parse --short HEAD) on $BR; $proj, control = EXP-131 arm 1 again; cap $CAP s"
if [ ! -f $D/ctl.RUN ]; then
  bash $CHI/tools/gate2/wait_for_gpu.sh 6 > $L/gate.last 2>&1; r=$?
  { [ $r -eq 0 ] && tail -1 $L/gate.last | grep -aqE "free \(|queue: claimed by"; } || { say "GPU gate refused or gave up (exit $r): $(tail -1 $L/gate.last)"; say "rc=3"; exit 3; }
  [ -d "$R/_checkpoint" ] && mv "$R/_checkpoint" "$R/_checkpoint.aside-exp132-$(date -u +%H%M%S)"
  log=$L/ctl.log; t0=$(date +%s); say "[1/1] control: fillK 64 unbroken, Run"
  FILLH=1 FILLK= CKEVERY=3 SERVER_LOG="$(cygpath -w $log.server)" node $C8/exp131/run.mjs "$proj" > $log 2>&1 & pid=$!
  while kill -0 $pid 2>/dev/null; do sleep 10; echo $(( $(date +%s) - t0 )) > $L/used.s
    if [ $(cat $L/used.s) -ge $CAP ]; then taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off; say "[1/1] STOPPED AT CAP ($(cat $L/used.s) s)"
      cp $log $D/ctl.run.log; commit "EXP-2026-132: control stopped at cap"; say "rc=7"; exit 7; fi; done
  wait $pid; mine_off; cp $log $D/ctl.run.log
  RUN=$(grep -ao 'filed 2026-[0-9_-]*' $log | tail -1 | cut -d' ' -f2); [ -n "$RUN" ] || { say "[1/1] no run filed: $(tail -2 $log | tr '\n' ' ' | cut -c1-240)"; commit "EXP-2026-132: control not filed"; say "rc=1"; exit 1; }
  echo $RUN > $D/ctl.RUN; echo $(( $(date +%s) - t0 )) > $D/ctl.wall.s; say "[1/1] filed $RUN in $(cat $D/ctl.wall.s) s"
fi
d="$R/$(cat $D/ctl.RUN)"; mkdir -p $D/ctl; for f in summary.json gauge_cells.json lines.json; do [ -f "$d/$f" ] && cp "$d/$f" $D/ctl/; done
w() { cygpath -w "$R/$1"; }
node $C8/exp130/compare.mjs "$(w $A1RUN)" "$(w $(cat $D/ctl.RUN))" $D/compare-control.json > $L/compare.out 2>&1; say "131 arm 1 vs control: $(tail -1 $L/compare.out)"
node $X/rasterdiff.mjs "$R/$A1RUN/max_speed.asc" "$R/$(cat $D/ctl.RUN)/max_speed.asc" $D/rdiff-control.json > $L/rd1.out 2>&1; say "max_speed control pair: $(tail -1 $L/rd1.out)"
node $X/rasterdiff.mjs "$R/$A1RUN/max_speed.asc" "$R/$B1RUN/max_speed.asc" $D/rdiff-131.json > $L/rd2.out 2>&1; say "max_speed 131 pair: $(tail -1 $L/rd2.out)"
node $X/judge.mjs $C8 > $L/judge.out 2>&1; say "$(tail -1 $L/judge.out)"
commit "EXP-2026-132: run-to-run control; $(tail -1 $L/judge.out)"
say "GPU time used $(cat $L/used.s) s"; say "ALL_DONE"
