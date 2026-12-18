#!/usr/bin/env bash
# FloodSim/EXP-2026-143 scored run (GPU, TEST; Kyle typed approval 18 Dec 13:53Z: scored cap 1.6 GPU h). c8/exp139/exp139.sh
# copied; changed: one site (Red Clay 01480015, layout 4 "RT-3 01480015 A join tide", rebuilt by exp143/build143.mjs --up 1500
# --ds 3, every check again), the estimate NEED=<s> and CAP=<s> from the EXP-143 timing (CAP = min(5760, 1.5 x NEED); passed in,
# refused above 5760 s = 1.6 GPU h), the paths and messages, and the check: exp143/check143.mjs (c6/exp124/check.mjs unchanged,
# then its outlet-share trigger judged against the sum of both inflows, rule item 6).
# Early stop when the app logs "Land cover unavailable" (NLCD 502 in run -0023), one rerun. Check unchanged (c6/exp124/check.mjs,
# EXP-123 frames rule). ONE scored run per site; no level read here (the independent verifier scores).
# RESUME=1 CAP=<s> (only on Kyle's typed go, a rule amendment first): finish a run stopped at its cap from the project's
# runs/_checkpoint with c8/exp131/run.mjs RESUME=1 (EXP-128/131/132 path). The project is NOT rebuilt, the checkpoint is NOT set
# aside, and the checkout must be the stopped run's own commit (the forcing fingerprint holds the app commit): check out that
# commit detached and restore benchmarks/ from the branch tip. Outputs go to <site>/scored/ as before.
#   SPARC_RUN_ID=<runs.py new ... --exp FloodSim/EXP-2026-143> NEED=<s> CAP=<s> bash benchmarks/cycles/c8/exp143/exp143.sh
[ -n "$SPARC_RUN_ID" ] || { echo "SPARC_RUN_ID missing"; exit 2; }
id=01480015; need=${NEED:-}; [ -n "$need" ] && [ -n "$CAP" ] || { echo "NEED=<s> and CAP=<s> (from the EXP-143 timing) are required"; exit 2; }
[ "$CAP" -le 5760 ] || { echo "CAP $CAP s is over Kyle's 1.6 GPU h (5760 s)"; exit 2; }
[ -n "$RESUME" ] && { [ -n "$CAP" ] || { echo "RESUME=1 needs CAP=<s>"; exit 2; }; need=0; }
export SPARC_EXP=FloodSim/EXP-2026-143 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--$SPARC_RUN_ID.log
export SPARC_PYTHON=/c/Python314/python.exe FLOODSIM_PYTHON=C:/Python314/python.exe FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm
[ -n "$USGS_API_KEY" ] || . /c/Users/kylew/rt2-runner/key.sh
FS=${FS:-/c/Users/kylew/FloodSim-c7}; cd $FS || exit 9
CHI=${CHI:-/c/Users/kylew/Desktop/CHI-runner}; BR=${BR:-claude/project-thread-mls5pz}
X=benchmarks/cycles/c8/exp143; D=$X/$id/scored; L=/c/Users/kylew/sparc-live/logs/exp143/$id-scored${RESUME:+-resume}; P="$HOME/Documents/FloodSim Projects"; mkdir -p $L/tmp $D
export TEMP="$(cygpath -w $L/tmp)" TMP="$(cygpath -w $L/tmp)"
say() { echo "$(date -u +%FT%TZ)  $*" >> $SPARC_LIVE_LOG; }
used() { cat $L/used.s 2>/dev/null || echo 0; }
gpu() { nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits | tr -d ' \r'; }
mine_off() { powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | ?{ \$_.Name -match 'msedge|chrome' -and \$_.CommandLine -like '*exp143\\$id-scored\\tmp\\floodsim-batch*' } | %{ Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" > /dev/null 2>&1; }
# Results are committed from a separate worktree at the branch tip, so the run's own checkout (and its code state) is never touched.
commit() { local wt=$L/wt; git fetch -q origin $BR; rm -rf $wt; git worktree add -q --detach $wt FETCH_HEAD || { say "PUSH FAILED (worktree)"; return 1; }
  mkdir -p $wt/$D; cp -r $D/. $wt/$D/; ( cd $wt && git add $D && git commit -q -m "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && for i in 1 2 3 4; do git push -q origin HEAD:refs/heads/$BR && exit 0
    git fetch -q origin $BR && git rebase -q FETCH_HEAD; sleep $((i*15)); done; exit 1 ) || say "PUSH FAILED"; git worktree remove --force $wt; }
c520() { powershell.exe -NoProfile -Command "@(Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | ?{ \$_.CommandLine -match 'probe-run\.mjs' }).Count" | tr -dc '0-9'; }
say "EXP-2026-143 scored start: $(basename $FS) $(git rev-parse --short HEAD) on $BR; site $id layout 4 (two inflows, south edge held at 0.97 m), 3 steps (RT_PEAKREF), one 2 m run, default fill (K 64), checkpoint every 3 min; estimate $need s, cap $CAP s"
say "queue: CHI wait_for_gpu.sh gpu_queue only"
[ -z "$RESUME" ] && [ -f $D/p3-tools.json ] && { say "[1/1] already filed"; say "ALL_DONE"; exit 0; }
# Queue (coordinator 08:15Z): no queue-ahead logic of our own; CHI wait_for_gpu.sh's one gpu_queue (c8bfff4+) decides the order.
# EXP-143 A1: ALLOW_PARTIAL=1 starts even when the estimate passes the cap; the run then stops at the cap as a paused partial with its
# checkpoint kept (resumed only on Kyle's typed raise).
if [ -z "$ALLOW_PARTIAL" ] && [ $(( $(used) + need )) -gt $CAP ]; then say "[1/1] STOP before $id: GPU time used $(used) s + estimate $need s would pass the cap $CAP s"; say "rc=7"; exit 7; fi
run1() { local log=$L/$id.p3.log t0 base pid r mt="" since m age g1 g2 g3
  if [ -n "$RESUME" ]; then proj="RT-3 $id A join tide"; [ -d "$P/$proj/runs/_checkpoint" ] || { say "[1/1] no checkpoint in $proj"; return 1; }; say "[1/1] resume $proj from runs/_checkpoint (not rebuilt)"
  else node $X/build143.mjs --up 1500 --ds 3 > $L/build.log 2>&1 || { say "[1/1] build failed: $(tail -1 $L/build.log)"; return 1; }; cat $L/build.log >> $SPARC_LIVE_LOG
  proj=$(grep -a '^PROJECT ' $L/build.log | sed 's/^PROJECT //'); [ -d "$P/$proj" ] || { say "[1/1] project $proj not found"; return 1; }; fi
  local idle=0 w=0 cpu; while [ $w -lt 1800 ]; do cpu=$(powershell.exe -NoProfile -Command "[math]::Round(((Get-Counter '\\Processor(_Total)\\% Processor Time' -SampleInterval 5 -MaxSamples 12).CounterSamples.CookedValue | Measure-Object -Average).Average)" | tr -dc '0-9')
    say "[1/1] idle-host check: CPU ${cpu:-?} % over 60 s"; if [ -n "$cpu" ] && [ "$cpu" -lt 25 ]; then idle=1; break; fi; sleep 120; w=$((w+180)); done
  [ $idle -eq 1 ] || { say "[1/1] host not idle within 30 min; stopping before the GPU"; say "rc=5"; exit 5; }
  bash $CHI/tools/gate2/wait_for_gpu.sh 12 > $L/gate.last 2>&1; r=$?
  { [ $r -eq 0 ] && tail -1 $L/gate.last | grep -aqE "free \(|queue: claimed by"; } || { say "GPU gate refused or gave up (exit $r): $(grep -a 'REFUSED' $L/gate.last | tail -1) $(tail -1 $L/gate.last)"; say "rc=3"; exit 3; }
  say "[1/1] $id: GPU free; GPU time so far $(used) s of $CAP; estimate $need s"
  [ -z "$RESUME" ] && [ -d "$P/$proj/runs/_checkpoint" ] && mv "$P/$proj/runs/_checkpoint" "$P/$proj/runs/_checkpoint.aside-$(date -u +%H%M%S)"
  [ -f $log ] && mv $log $log.$(date -u +%H%M%S); [ -f $log.server ] && mv $log.server $log.server.$(date -u +%H%M%S)
  base=$(used); t0=$(date +%s); since=$t0; CKEVERY=3 SERVER_LOG="$(cygpath -w $log.server)" node benchmarks/cycles/c8/$([ -n "$RESUME" ] && echo exp131 || echo exp130)/run.mjs "$proj" > $log 2>&1 & pid=$!
  while kill -0 $pid 2>/dev/null; do sleep 10; echo $((base + $(date +%s) - t0)) > $L/used.s
    if grep -aiq "Land cover unavailable" $log; then taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off; say "[1/1] Land cover unavailable in the app log: stopped early (tool failure)"; return 2; fi
    if [ $(used) -ge $CAP ]; then taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off; say "[1/1] STOPPED AT CAP ($(used) s)"; return 7; fi
    m="$(grep -ao 'model time [0-9.]* h' $log | tail -1)|$(grep -ac 'Fill:' $log)"; [ "$m" != "$mt" ] && { mt=$m; since=$(date +%s); }
    age=$(( $(date +%s) - since ))
    if grep -aq "Fill:" $log && [ $age -gt 1800 ]; then g1=$(gpu); g2=$g1; g3=$g1
      if [ "${g1:-99}" -lt 5 ]; then sleep 60; g2=$(gpu); sleep 60; g3=$(gpu); fi
      if [ "${g1:-99}" -lt 5 ] && [ "${g2:-99}" -lt 5 ] && [ "${g3:-99}" -lt 5 ]; then say "[1/1] STALL (model clock ${mt%%|*} unchanged ${age} s); stopping it"
        taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off; kill $pid 2>/dev/null; break; fi; fi
  done; wait $pid; r=$?; echo $((base + $(date +%s) - t0)) > $L/used.s; mine_off; WALL=$(( $(date +%s) - t0 ))
  if grep -aq "saved without gauge_cells.json" $log; then say "[1/1] saved without gauge_cells.json (gauge dropped: wall/off grid); no rerun"; return 3; fi
  if grep -aiq "Land cover unavailable" $log; then say "[1/1] Land cover unavailable in the app log (tool failure)"; return 2; fi
  if grep -aq "layer: 0 buildings, 0 road segments" $log; then say "[1/1] 0 buildings and 0 roads in the app log (OSM tool failure)"; return 2; fi
  RUN=$(grep -ao 'filed 2026-[0-9_-]*' $log | tail -1 | cut -d' ' -f2); PROJ=$proj
  [ -n "$RUN" ] && return 0; say "[1/1] no run filed (exit $r, $WALL s): $(tail -2 $log | tr '\n' ' ' | sed 's/-\?[0-9]\+\(\.[0-9]\+\)\? \?m\b/# m/g' | cut -c1-240)"; return 2; }
say "[1/1] $id P3-style run at 2 m (configuration A, EXP-143 layout 4, RT_PEAKREF)"
tries=0; while :; do run1; r=$?
  if [ $r -eq 2 ] && [ $tries -eq 0 ] && [ -z "$RESUME" ]; then tries=1; say "[1/1] one rerun (tool failure)"; continue; fi; break; done
if [ $r -eq 7 ]; then PRJ="$P/$proj"; cp $L/$id.p3.log $D/run.log; cp $L/$id.p3.log.server $D/server.log 2>/dev/null; cp "$PRJ/rt1.json" $D/rt1.json 2>/dev/null
  mt=$(grep -ao 'model time [0-9.]* h' $L/$id.p3.log | tail -1)
  node -e 'const fs=require("fs"),p=require("path"),[ck,mt,cap,out]=process.argv.slice(1);const has=fs.existsSync(ck);
    fs.writeFileSync(out,JSON.stringify({site:process.argv[5],stage:"p3",run:null,paused:true,why:"per-job GPU cap "+cap+" s reached",lastModelTime:mt||null,checkpoint:has?ck:null,
      checkpointFiles:has?fs.readdirSync(ck).map(f=>({file:f,bytes:fs.statSync(p.join(ck,f)).size})):null,notScored:["paused partial at the GPU cap"]},null,1))' "$(cygpath -w "$PRJ/runs/_checkpoint")" "$mt" $CAP $D/p3-tools.json $id
  commit "EXP-2026-143 $id: paused partial at the GPU cap ($(used) s); checkpoint kept"; say "[1/1] filed as a paused partial; checkpoint kept in $PRJ/runs/_checkpoint"; say "GPU time used $(used) s"; say "rc=7"; exit 7; fi
if [ $r -ne 0 ]; then echo "{\"site\":\"$id\",\"stage\":\"p3\",\"run\":null,\"failure\":$r,\"notScored\":[\"tool failure $r\"]}" > $D/p3-tools.json; commit "EXP-2026-143 $id: no run filed (tool failure $r); not scorable"; say "GPU time used $(used) s"; say "rc=1"; exit 1; fi
d="$P/$PROJ/runs/$RUN"; for f in summary.json gauge_cells.json lines.json; do [ -f "$d/$f" ] && cp "$d/$f" $D/; done; cp "$P/$PROJ/rt1.json" $D/rt1.json; echo $RUN > $D/RUN
cp $L/$id.p3.log $D/run.log; cp $L/$id.p3.log.server $D/server.log 2>/dev/null
node $X/check143.mjs "$PROJ" --run $RUN --out $D > $L/$id.p3.check 2>&1; while read -r l; do say "[1/1] $l"; done < $L/$id.p3.check
lc=$(grep -aic "land cover unavailable" $L/$id.p3.log); n4=$(cat $L/$id.p3.log $L/$id.p3.log.server 2>/dev/null | grep -aiE "\b429\b|too many requests" | wc -l)
bl=$(grep -a '  layer: .*buildings' $L/$id.p3.log | tail -1 | sed 's/^.*  layer: //'); ex=$(ls -t $FS/.cache/*.json | head -40 | xargs grep -l osm-local 2>/dev/null | head -1)
exf=""; [ -n "$ex" ] && exf=$(node -e "try{const j=JSON.parse(require('fs').readFileSync('${ex%.json}','utf8'));console.log(j.osm3s.extract+' '+j.elements.length)}catch(e){console.log('')}")
echo "{\"landCoverUnavailable\": $lc, \"http429\": $n4, \"buildingsRoads\": $(node -e 'console.log(JSON.stringify(process.argv[1]))' "$bl"), \"newestOsmLocalCache\": \"$exf\", \"layers\": $(grep -a '  layer: ' $L/$id.p3.log | sed 's/^.*  layer: //' | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.stringify(s.split("\n").filter(Boolean))))')}" > $D/logcheck.json
say "[1/1] log check: land cover unavailable $lc, 429s $n4, $bl; newest local-OSM cache answer: $exf"
say "[1/1] $id done in $WALL s (run $RUN); GPU time so far $(used) s"
commit "EXP-2026-143 $id: one 2 m run filed (outputs only, not scored); no level read"
say "GPU time used $(used) s ($(awk -v u=$(used) 'BEGIN{printf "%.2f", u/3600}') h of $(awk -v c=$CAP 'BEGIN{printf "%.2f", c/3600}'))"
say "ALL_DONE"
