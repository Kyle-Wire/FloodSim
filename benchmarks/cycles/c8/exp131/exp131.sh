#!/usr/bin/env bash
# FloodSim/EXP-2026-131 (T3 GPU, cap 1.9 GPU h = 6840 s, DEV; needs coordinator approval). Replaces EXP-130 (stopped at its cap,
# unscored: the 11.67 h fill at 227 m3/s is compute-bound, 3,057 s at K 64, and the estimate had left the fill out).
# Pennypack "RT-3 01467048 A", fill set IN THE PAGE to 1 h, no settle (both arms the same), checkpoint every 3 min, one commit:
#   arm 1 fillK 64, unbroken;  arm 2 fillK=sized, browser killed once the checkpoint is >= 7200 s into the steps, then resumed
#   (RESUME=1, same page edits). compare.mjs (EXP-130's, unchanged) on arm 1 vs 2: PASS = fill switch AND resume path both pass.
#   A FAIL does not say which; EXP-130's split arms would then be run on this shorter set-up.
#   SPARC_RUN_ID=<python tools/os/runs.py new --model floodsim --region philadelphia-pa --exp FloodSim/EXP-2026-131> bash benchmarks/cycles/c8/exp131/exp131.sh
[ -n "$SPARC_RUN_ID" ] || { echo "SPARC_RUN_ID missing"; exit 2; }
export SPARC_EXP=FloodSim/EXP-2026-131 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--$SPARC_RUN_ID.log
export SPARC_PYTHON=/c/Python314/python.exe FLOODSIM_PYTHON=C:/Python314/python.exe FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm
[ -n "$USGS_API_KEY" ] || . /c/Users/kylew/rt2-runner/key.sh
FS=${FS:-/c/Users/kylew/FloodSim-c7}; cd $FS || exit 9
CHI=${CHI:-/c/Users/kylew/Desktop/CHI-runner}; BR=${BR:-claude/project-thread-mls5pz}
X=benchmarks/cycles/c8/exp131; D=$X/out; L=/c/Users/kylew/sparc-live/logs/exp131; P="$HOME/Documents/FloodSim Projects"; proj="RT-3 01467048 A"; CAP=6840
mkdir -p $L/tmp $D; export TEMP='C:\Users\kylew\sparc-live\logs\exp131\tmp' TMP='C:\Users\kylew\sparc-live\logs\exp131\tmp'
say() { echo "$(date -u +%FT%TZ)  $*" >> $SPARC_LIVE_LOG; }
used() { cat $L/used.s 2>/dev/null || echo 0; }
mine_off() { powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | ?{ \$_.Name -match 'msedge|chrome' -and \$_.CommandLine -like '*exp131\\tmp\\floodsim-batch*' } | %{ Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" > /dev/null 2>&1; }
push() { for i in 1 2 3 4; do git push -q -u origin HEAD:refs/heads/$BR && return 0; git fetch -q origin $BR && git merge -q --no-edit FETCH_HEAD; sleep $((i*15)); done; say "PUSH FAILED"; }
commit() { git add $X; git commit -q -m "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && push; }
R="$P/$proj/runs"; [ -d "$R" ] || { say "project $proj not found"; say "rc=4"; exit 4; }
say "EXP-2026-131 start: $(git rev-parse --short HEAD) on $BR; $proj, fill 1 h in the page, arm 1 K64, arm 2 sized + stop + resume; cap $CAP s"
bash $CHI/tools/gate2/wait_for_gpu.sh 6 > $L/gate.last 2>&1; r=$?
{ [ $r -eq 0 ] && tail -1 $L/gate.last | grep -aqE "free \(|queue: claimed by"; } || { say "GPU gate refused or gave up (exit $r): $(tail -1 $L/gate.last)"; say "rc=3"; exit 3; }
ckt() { grep -ao '"t": *[0-9.]*' "$R/_checkpoint/meta.json" 2>/dev/null | head -1 | grep -o '[0-9.]*$' | cut -d. -f1; }
kill_arm() { taskkill //PID $(cat /proc/$1/winpid) //T //F > /dev/null 2>&1; mine_off; }
arm() { local k=$1 fk=$2 stop=$3 log=$L/arm$1.log t0 pid base RUN c
  [ -f $D/arm$k.RUN ] && { say "[$k/2] already filed: $(cat $D/arm$k.RUN)"; return 0; }
  [ -d "$R/_checkpoint" ] && mv "$R/_checkpoint" "$R/_checkpoint.aside-exp131-$k-$(date -u +%H%M%S)"
  base=$(used); t0=$(date +%s); say "[$k/2] fillK ${fk:-64}${stop:+, stop at a checkpoint >= 7200 s then resume}: Run (GPU time so far $base s)"
  FILLH=1 FILLK=$fk CKEVERY=3 SERVER_LOG="$(cygpath -w $log.server)" node $X/run.mjs "$proj" > $log 2>&1 & pid=$!
  while kill -0 $pid 2>/dev/null; do sleep 10; echo $((base + $(date +%s) - t0)) > $L/used.s
    if [ $(used) -ge $CAP ]; then kill_arm $pid; say "[$k/2] STOPPED AT CAP ($(used) s)"; return 7; fi
    if [ -n "$stop" ] && c=$(ckt) && [ -n "$c" ] && [ "$c" -ge 7200 ]; then kill_arm $pid
      cp "$R/_checkpoint/meta.json" $D/arm$k.checkpoint-meta.json; cp $log $D/arm$k.before-stop.log; say "[$k/2] stopped on purpose, checkpoint at $c s; resuming"
      RESUME=1 FILLH=1 FILLK=$fk CKEVERY=3 SERVER_LOG="$(cygpath -w $log.server2)" node $X/run.mjs "$proj" > $log 2>&1 & pid=$!; stop=""; fi; done
  wait $pid; mine_off; cp $log $D/arm$k.run.log
  RUN=$(grep -ao 'filed 2026-[0-9_-]*' $log | tail -1 | cut -d' ' -f2); [ -n "$RUN" ] || { say "[$k/2] no run filed: $(tail -2 $log | tr '\n' ' ' | cut -c1-240)"; return 1; }
  echo $RUN > $D/arm$k.RUN; echo $(( $(date +%s) - t0 )) > $D/arm$k.wall.s
  say "[$k/2] filed $RUN in $(cat $D/arm$k.wall.s) s; fill lines $(grep -ac 'Fill: ' $log)"; }
arm 1 "" "" || { r=$?; commit "EXP-2026-131: arm 1 not filed (rc $r)"; say "rc=$r"; exit $r; }
arm 2 sized 1 || { r=$?; commit "EXP-2026-131: arm 2 not filed (rc $r)"; say "rc=$r"; exit $r; }
for k in 1 2; do d="$R/$(cat $D/arm$k.RUN)"; mkdir -p $D/arm$k; for f in summary.json gauge_cells.json lines.json; do [ -f "$d/$f" ] && cp "$d/$f" $D/arm$k/; done; done
w() { cygpath -w "$R/$(cat $D/arm$1.RUN)"; }
node benchmarks/cycles/c8/exp130/compare.mjs "$(w 1)" "$(w 2)" $D/compare.json > $L/compare.out 2>&1; say "arm 1 vs 2: $(tail -1 $L/compare.out)"
commit "EXP-2026-131: Pennypack K64 unbroken vs sized + stop + resume (1 h fill); compare $(grep -o 'PASS\|FAIL' $L/compare.out | head -1)"
say "GPU time used $(used) s"; say "ALL_DONE"
