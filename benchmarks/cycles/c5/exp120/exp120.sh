#!/usr/bin/env bash
# FloodSim/EXP-2026-120 (coordinator approval 16 Dec 2026, cap 2.0 GPU h, DEV only): two Northeast DEV gauges, Pennypack 01467048
# (RT_PEAKREF) then Great Egg Harbor near Sicklerville 01410784. Per site: P2 dry run (dxSel 4, the plan as filed in c5/screen),
# judged by the rt3 item 5 rule (check.mjs); if it passes, P3 at 2 m (rt3/REGISTRATION.md configuration A). NO SCORING: outputs
# are filed under exp120/<site>/ for the independent verifier. Four GPU jobs, "[k/4]" in the Live log.
# Pattern: c4/exp114/exp114.sh (cap kept in $L/used.s as wall time of every attempt, own browsers told apart by TEMP path,
# local OSM extract because Overpass bans this computer) + c3/exp107 (stall stop, one rerun after a tool failure).
# Queue: tidal EXP-305 goes first: no gate is asked while it is proposed/approved/running in tools/exp. (Compound EXP-520 was
# waited for too until 03:08Z; its queue_ahead520.py yields to river 1xx, so both waited on each other; coordinator: 120 runs
# after 305, then 520.)
# Before a job starts, if the GPU time used plus the job's estimate would pass the cap, the runner stops and reports.
export SPARC_EXP=FloodSim/EXP-2026-120 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--river-exp120.log SPARC_PYTHON=/c/Python314/python.exe FLOODSIM_PYTHON=C:/Python314/python.exe
export FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm
[ -n "$USGS_API_KEY" ] || . /c/Users/kylew/rt2-runner/key.sh
FS=/c/Users/kylew/FloodSim-c5; cd $FS || exit 9
CHI=/c/Users/kylew/Desktop/CHI-runner; BR=claude/project-thread-9tf52h
X=benchmarks/cycles/c5/exp120; L=/c/Users/kylew/sparc-live/logs/exp120; P="$HOME/Documents/FloodSim Projects"; CAP=7200; mkdir -p $L/tmp
export TEMP='C:\Users\kylew\sparc-live\logs\exp120\tmp' TMP='C:\Users\kylew\sparc-live\logs\exp120\tmp'
say() { echo "$(date -u +%FT%TZ)  $*" >> $SPARC_LIVE_LOG; }
used() { cat $L/used.s 2>/dev/null || echo 0; }
gpu() { nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits | tr -d ' \r'; }
mine_off() { powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | ?{ \$_.Name -match 'msedge|chrome' -and \$_.CommandLine -like '*exp120\\tmp\\floodsim-batch*' } | %{ Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" > /dev/null 2>&1; }
push() { for i in 1 2 3 4; do git push -q -u origin HEAD:refs/heads/$BR && return 0; git fetch -q origin $BR && git merge -q --no-edit FETCH_HEAD; sleep $((i*15)); done; say "PUSH FAILED"; }
commit() { git add $X; git commit -q -m "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && push; }
state() { $SPARC_PYTHON $CHI/tools/exp/exp.py show "$1" 2>/dev/null | $SPARC_PYTHON -c "import sys,json; print(json.load(sys.stdin)['state'])" 2>/dev/null || echo none; }
# 03:50Z (coordinator): 305 crashed and is requeued behind 120. Once 305's record has left "running" (failed/done/...) once, the
# wait is dropped for good ($L/305.cleared) and only wait_for_gpu.sh decides, so a requeued 305 (approved again) cannot block 120.
ahead() { local s r=""; [ -f $L/305.cleared ] && { echo ""; return; }
  for k in FloodSim/EXP-2026-305; do s=$(state $k); case $s in proposed|approved|running) r="$r ${k##*/} $s;";; *) echo "$s $(date -u +%FT%TZ)" > $L/305.cleared; say "queue: EXP-2026-305 is $s; its wait is dropped for good (305 requeues behind 120; coordinator 03:50Z); wait_for_gpu.sh alone decides now";; esac; done; echo "$r"; }
wait_queue() { local t0=$(date +%s) a last=0; while a=$(ahead); [ -n "$a" ]; do
    [ $(( $(date +%s) - last )) -ge 900 ] && { say "queue: waiting for$a (they go first)"; last=$(date +%s); }
    [ $(( $(date +%s) - t0 )) -gt 43200 ] && { say "STOP: still waiting for$a after 12 h"; say "rc=5"; exit 5; }
    sleep 120; done; }
# estimate (s) of a job's GPU wall time (revised 16 Dec 04:30Z, before the P2 rerun): the P1 figure (0.26 / 1.17 GPU h) was too low.
# Measured: EXP-114's two 2 m runs took 26.7 and 31.1 s per million 1 m cells per simulated hour, and the stopped 4 m P2 here ran
# about 25 (these small grids are overhead-bound, so 4 m is no cheaper per cell). Estimate = rate x M cells x simulated h + 600 s
# set-up, for P2 and P3 alike; rate = 30, or the largest rate measured by an earlier job of this experiment if higher.
CELLS=( [1]=2.377364 [2]=9.289228 ); HOURS=( [1]=29.17 [2]=34.17 )
est_s() { local n=$1 r=30; [ -f $L/rate ] && r=$(cat $L/rate); awk -v c=${CELLS[$n]} -v h=${HOURS[$n]} -v r=$r 'BEGIN{ printf "%d", (r>30?r:30)*c*h + 600 }'; }
rate_up() { awk -v w=$1 -v c=${CELLS[$2]} -v h=${HOURS[$2]} -v o=$(cat $L/rate 2>/dev/null || echo 0) 'BEGIN{ x=(w-600)/(c*h); printf "%.1f", (x>o?x:o) }' > $L/rate.new && mv $L/rate.new $L/rate; }
# 0 filed, 2 tool failure (rerun allowed), 3 saved without gauge_cells.json, 7 stopped at the cap
run1() { local id=$1 dx=$2 stage=$3 k=$4 log=$L/$1.$3.log t0 base pid r proj mt="" since m age g1 g2 g3
  wait_queue
  local need=$(est_s $5 $stage); if [ $(( $(used) + need )) -gt $CAP ]; then say "[$k/4] STOP before $id $stage: GPU time used $(used) s + estimate $need s would pass the cap $CAP s"; return 7; fi
  node $X/build.mjs --site $id --dx $dx > $log.build 2>&1 || { say "[$k/4] $id $stage: build failed: $(tail -1 $log.build | cut -c1-200)"; return 1; }
  proj=$(grep -a '^PROJECT ' $log.build | cut -c9-); say "[$k/4] $id $stage: $(head -1 $log.build)"
  bash $CHI/tools/gate2/wait_for_gpu.sh 12 > $L/gate.last 2>&1; r=$?
  { [ $r -eq 0 ] && tail -1 $L/gate.last | grep -aq "free ("; } || { say "GPU gate refused or gave up (exit $r): $(tail -1 $L/gate.last)"; say "rc=3"; exit 3; }
  a=$(ahead); [ -n "$a" ] && { say "[$k/4] queue changed while waiting ($a); back to the queue"; run1 "$@"; return $?; }
  say "[$k/4] $id $stage: GPU free; OSM from local extract; GPU time so far $(used) s of $CAP"
  [ -d "$P/$proj/runs/_checkpoint" ] && mv "$P/$proj/runs/_checkpoint" "$P/$proj/runs/_checkpoint.aside-$(date -u +%H%M%S)"
  [ -f $log ] && mv $log $log.$(date -u +%H%M%S); [ -f $log.server ] && mv $log.server $log.server.$(date -u +%H%M%S)
  base=$(used); t0=$(date +%s); since=$t0; SERVER_LOG="$(cygpath -w $log.server)" node $X/run.mjs "$proj" > $log 2>&1 & pid=$!
  while kill -0 $pid 2>/dev/null; do sleep 10; echo $((base + $(date +%s) - t0)) > $L/used.s
    if [ $(used) -ge $CAP ]; then taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off; say "[$k/4] STOPPED AT CAP ($(used) s) during $id $stage"; return 7; fi
    m="$(grep -ao 'model time [0-9.]* h' $log | tail -1)|$(grep -ac 'Fill:' $log)"; [ "$m" != "$mt" ] && { mt=$m; since=$(date +%s); }
    age=$(( $(date +%s) - since ))
    if grep -aq "Fill:" $log && [ $age -gt 1200 ]; then g1=$(gpu); g2=$g1; g3=$g1
      if [ "${g1:-99}" -lt 5 ]; then sleep 60; g2=$(gpu); sleep 60; g3=$(gpu); fi
      if [ "${g1:-99}" -lt 5 ] && [ "${g2:-99}" -lt 5 ] && [ "${g3:-99}" -lt 5 ]; then
        say "[$k/4] $id $stage: STALL (model clock ${mt%%|*} unchanged ${age} s, GPU ${g1}/${g2}/${g3} %); stopping it"
        taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off; kill $pid 2>/dev/null; break; fi; fi
  done; wait $pid; r=$?; echo $((base + $(date +%s) - t0)) > $L/used.s; mine_off; WALL=$(( $(date +%s) - t0 ))
  if grep -aq "saved without gauge_cells.json" $log; then say "[$k/4] $id $stage: saved without gauge_cells.json (gauge dropped: wall/off grid); no rerun"; return 3; fi
  if grep -aiq "Land cover unavailable" $log; then say "[$k/4] $id $stage: Land cover unavailable in the app log (tool failure)"; return 2; fi
  RUN=$(grep -ao 'filed 2026-[0-9_-]*' $log | tail -1 | cut -d' ' -f2); PROJ=$proj
  [ -n "$RUN" ] && return 0; say "[$k/4] $id $stage: no run filed (exit $r, $WALL s): $(tail -2 $log | tr '\n' ' ' | sed 's/-\?[0-9]\+\(\.[0-9]\+\)\? \?m\b/# m/g' | cut -c1-240)"; return 2; }
logcheck() { local id=$1 stage=$2 lc n4 ov; lc=$(grep -aic "land cover unavailable" $L/$id.$stage.log); n4=$(cat $L/$id.$stage.log $L/$id.$stage.log.server 2>/dev/null | grep -aiE "\b429\b|too many requests" | wc -l); ov=$(grep -aic "overpass unavailable" $L/$id.$stage.log)
  echo "{\"landCoverUnavailable\": $lc, \"http429\": $n4, \"overpassUnavailable\": $ov, \"layers\": $(grep -a '  layer: ' $L/$id.$stage.log | sed 's/^.*  layer: //' | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.stringify(s.split("\n").filter(Boolean))))')}"; }
job() { local id=$1 dx=$2 stage=$3 k=$4 n=$5 r
  run1 $id $dx $stage $k $n; r=$?; [ $r -eq 2 ] && { say "[$k/4] $id $stage: one rerun (tool failure)"; run1 $id $dx $stage $k $n; r=$?; }; return $r; }
say "EXP-2026-120 start: worktree FloodSim-c5 $(git rev-parse --short HEAD) on $BR; app = this checkout; no CHI tools/os here, so no run id (log name Flood--river-exp120.log); cap $CAP s"
n=0; rc=0; k=0
for id in 01467048 01410784; do n=$((n+1)); D=$X/$id; mkdir -p $D
  # ---- P2
  k=$((k+1))
  if [ -f $D/p2/p2-tools.json ]; then say "[$k/4] $id P2 already filed"; else
    say "[$k/4] $id P2 dry run at 4 m"
    job $id 4 p2 $k $n; r=$?
    [ $r -eq 7 ] && { rc=7; break; }
    if [ $r -ne 0 ]; then say "[$k/4] $id P2 FAILED (code $r): site not run at P3"; mkdir -p $D/p2; echo "{\"site\":\"$id\",\"stage\":\"p2\",\"run\":null,\"failure\":$r}" > $D/p2/p2-tools.json; commit "EXP-2026-120 $id P2: no run filed (tool failure $r)"; k=$((k+1)); rc=1; continue; fi
    mkdir -p $D/p2; cp $L/$id.p2.log $D/p2/run.log; cp $L/$id.p2.log.server $D/p2/server.log 2>/dev/null; echo $RUN > $D/p2/RUN
    node $X/check.mjs "$PROJ" --run $RUN --out $D/p2 --stage p2 > $L/$id.p2.check 2>&1; while read -r l; do say "[$k/4] $l"; done < $L/$id.p2.check
    logcheck $id p2 > $D/p2/logcheck.json; say "[$k/4] $id P2 log check: $(cat $D/p2/logcheck.json | cut -c1-80)"
    rate_up $WALL $n; say "[$k/4] $id P2 done in $WALL s (run $RUN); GPU time so far $(used) s; rate now $(cat $L/rate) s per M cell-h"
    commit "EXP-2026-120 $id P2: dry run at 4 m filed, tool fields only; no level read"
  fi
  pass=$(node -e "const j=require('./$D/p2/p2-tools.json');console.log(j.p2&&j.p2.pass?1:0)")
  k=$((k+1))
  if [ "$pass" != 1 ]; then say "[$k/4] $id: P2 did not pass ($(node -e "const j=require('./$D/p2/p2-tools.json');console.log(j.p2?.why??j.failure??'')")); P3 not run (rt3 item 7)"; continue; fi
  # ---- P3
  if [ -f $D/p3-tools.json ]; then say "[$k/4] $id P3 already filed"; continue; fi
  say "[$k/4] $id P3 scoring run at 2 m (configuration A)"
  job $id 2 p3 $k $n; r=$?
  [ $r -eq 7 ] && { rc=7; break; }
  if [ $r -ne 0 ]; then say "[$k/4] $id P3 FAILED (code $r): filed as not scorable"; echo "{\"site\":\"$id\",\"stage\":\"p3\",\"run\":null,\"failure\":$r,\"notScored\":[\"tool failure $r\"]}" > $D/p3-tools.json; commit "EXP-2026-120 $id P3: no run filed (tool failure $r); not scorable"; rc=1; continue; fi
  d="$P/$PROJ/runs/$RUN"; for f in summary.json gauge_cells.json lines.json; do [ -f "$d/$f" ] && cp "$d/$f" $D/; done; cp "$P/$PROJ/rt1.json" $D/rt1.json; echo $RUN > $D/RUN
  cp $L/$id.p3.log $D/run.log; cp $L/$id.p3.log.server $D/server.log 2>/dev/null
  node $X/check.mjs "$PROJ" --run $RUN --out $D --stage p3 > $L/$id.p3.check 2>&1; while read -r l; do say "[$k/4] $l"; done < $L/$id.p3.check
  logcheck $id p3 > $D/logcheck.json; say "[$k/4] $id P3 log check: $(cat $D/logcheck.json | cut -c1-80)"
  rate_up $WALL $n
  say "[$k/4] $id P3 done in $WALL s (run $RUN); GPU time so far $(used) s"
  commit "EXP-2026-120 $id P3: run at 2 m filed (outputs only, not scored); no level read"
done
say "GPU time used $(used) s ($(awk -v u=$(used) 'BEGIN{printf "%.2f", u/3600}') h of 2.0)"
[ $rc -eq 0 ] && say "ALL_DONE" || say "rc=$rc"
