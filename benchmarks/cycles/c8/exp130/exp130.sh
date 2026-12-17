#!/usr/bin/env bash
# FloodSim/EXP-2026-130 (T3 GPU, cap 1.5 GPU h = 5400 s, DEV; needs coordinator approval): one real project, Pennypack
# "RT-3 01467048 A" (EXP-120's P3 project, 2.38 M cells, 11.67 h fill), on one commit, checkpoint every 3 min in every arm:
#   arm 1 fillK 64 (default), unbroken; arm 2 fillK=sized, unbroken; arm 3 fillK=sized, stopped (browser killed) once the
#   project's checkpoint is 2 model hours into the steps, then finished by c7/exp129/run-resume.mjs (EXP-128's resume path).
# compare.mjs (registered before any arm ran) judges arm 1 vs 2 (the fill switch) and arm 2 vs 3 (the resume path).
# Built from c7/exp129/exp129.sh. The project's runs/_checkpoint is set aside by RENAME before arms 1-3 (nothing deleted).
#   SPARC_RUN_ID=<python tools/os/runs.py new --model floodsim --region philadelphia-pa --exp FloodSim/EXP-2026-130> bash benchmarks/cycles/c8/exp130/exp130.sh
[ -n "$SPARC_RUN_ID" ] || { echo "SPARC_RUN_ID missing: python tools/os/runs.py new --model floodsim --region philadelphia-pa --exp FloodSim/EXP-2026-130"; exit 2; }
export SPARC_EXP=FloodSim/EXP-2026-130 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--$SPARC_RUN_ID.log
export SPARC_PYTHON=/c/Python314/python.exe FLOODSIM_PYTHON=C:/Python314/python.exe FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm
[ -n "$USGS_API_KEY" ] || . /c/Users/kylew/rt2-runner/key.sh
FS=${FS:-/c/Users/kylew/FloodSim-c7}; cd $FS || exit 9
CHI=${CHI:-/c/Users/kylew/Desktop/CHI-runner}; BR=${BR:-claude/project-thread-mls5pz}
X=benchmarks/cycles/c8/exp130; D=$X/out; L=/c/Users/kylew/sparc-live/logs/exp130; P="$HOME/Documents/FloodSim Projects"; proj="RT-3 01467048 A"; CAP=5400
mkdir -p $L/tmp $D; export TEMP='C:\Users\kylew\sparc-live\logs\exp130\tmp' TMP='C:\Users\kylew\sparc-live\logs\exp130\tmp'
say() { echo "$(date -u +%FT%TZ)  $*" >> $SPARC_LIVE_LOG; }
used() { cat $L/used.s 2>/dev/null || echo 0; }
mine_off() { powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | ?{ \$_.Name -match 'msedge|chrome' -and \$_.CommandLine -like '*exp130\\tmp\\floodsim-batch*' } | %{ Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" > /dev/null 2>&1; }
push() { for i in 1 2 3 4; do git push -q -u origin HEAD:refs/heads/$BR && return 0; git fetch -q origin $BR && git merge -q --no-edit FETCH_HEAD; sleep $((i*15)); done; say "PUSH FAILED"; }
commit() { git add $X; git commit -q -m "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && push; }
R="$P/$proj/runs"; [ -d "$R" ] || { say "project $proj not found"; say "rc=4"; exit 4; }
say "EXP-2026-130 start: $(git rev-parse --short HEAD) on $BR; $proj, fillK 64, sized, sized + stop + resume; cap $CAP s"
bash $CHI/tools/gate2/wait_for_gpu.sh 6 > $L/gate.last 2>&1; r=$?
{ [ $r -eq 0 ] && tail -1 $L/gate.last | grep -aqE "free \(|queue: claimed by"; } || { say "GPU gate refused or gave up (exit $r): $(tail -1 $L/gate.last)"; say "rc=3"; exit 3; }
ckt() { grep -ao '"t": *[0-9.]*' "$R/_checkpoint/meta.json" 2>/dev/null | head -1 | grep -o '[0-9.]*$' | cut -d. -f1; }
# arm k fillK [stop]: stop = kill the arm once the checkpoint is >= 7200 s into the steps, then resume it
arm() { local k=$1 fk=$2 stop=$3 log=$L/arm$1.log t0 pid base RUN c
  [ -f $D/arm$k.RUN ] && { say "[$k/3] already filed: $(cat $D/arm$k.RUN)"; return 0; }
  [ -d "$R/_checkpoint" ] && mv "$R/_checkpoint" "$R/_checkpoint.aside-exp130-$k-$(date -u +%H%M%S)"
  base=$(used); t0=$(date +%s); say "[$k/3] fillK ${fk:-64}${stop:+, stop at a checkpoint >= 7200 s then resume}: Run (GPU time so far $base s)"
  FILLK=$fk CKEVERY=3 SERVER_LOG="$(cygpath -w $log.server)" node $X/run.mjs "$proj" > $log 2>&1 & pid=$!
  while kill -0 $pid 2>/dev/null; do sleep 10; echo $((base + $(date +%s) - t0)) > $L/used.s
    if [ $(used) -ge $CAP ]; then taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off; say "[$k/3] STOPPED AT CAP ($(used) s)"; return 7; fi
    if [ -n "$stop" ] && c=$(ckt) && [ -n "$c" ] && [ "$c" -ge 7200 ]; then taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off
      cp "$R/_checkpoint/meta.json" $D/arm$k.checkpoint-meta.json; cp $log $D/arm$k.before-stop.log; say "[$k/3] stopped on purpose, checkpoint at $c s; resuming"
      SERVER_LOG="$(cygpath -w $log.server2)" node benchmarks/cycles/c7/exp129/run-resume.mjs "$proj" > $log 2>&1 & pid=$!; stop=""; fi; done
  wait $pid; mine_off; cp $log $D/arm$k.run.log
  RUN=$(grep -ao 'filed 2026-[0-9_-]*' $log | tail -1 | cut -d' ' -f2); [ -n "$RUN" ] || { say "[$k/3] no run filed: $(tail -2 $log | tr '\n' ' ' | cut -c1-240)"; return 1; }
  echo $RUN > $D/arm$k.RUN; echo $(( $(date +%s) - t0 )) > $D/arm$k.wall.s
  fills=$(grep -ac "Fill: " $log); say "[$k/3] filed $RUN in $(cat $D/arm$k.wall.s) s; fill lines $fills"; }
for k in 1 2 3; do a=""; [ $k -ge 2 ] && a=sized; s=""; [ $k -eq 3 ] && s=1
  arm $k "$a" "$s" || { r=$?; commit "EXP-2026-130: arm $k not filed (rc $r)"; say "rc=$r"; exit $r; }; done
for k in 1 2 3; do d="$R/$(cat $D/arm$k.RUN)"; mkdir -p $D/arm$k; for f in summary.json gauge_cells.json lines.json; do [ -f "$d/$f" ] && cp "$d/$f" $D/arm$k/; done; done
w() { cygpath -w "$R/$(cat $D/arm$1.RUN)"; }
node $X/compare.mjs "$(w 1)" "$(w 2)" $D/compare-fill.json > $L/compare-fill.out 2>&1; say "fill switch (1 vs 2): $(tail -1 $L/compare-fill.out)"
node $X/compare.mjs "$(w 2)" "$(w 3)" $D/compare-resume.json > $L/compare-resume.out 2>&1; say "resume (2 vs 3): $(tail -1 $L/compare-resume.out)"
commit "EXP-2026-130: Pennypack, 3 arms filed; fill switch $(grep -o 'PASS\|FAIL' $L/compare-fill.out | head -1), resume $(grep -o 'PASS\|FAIL' $L/compare-resume.out | head -1)"
say "GPU time used $(used) s"; say "ALL_DONE"
