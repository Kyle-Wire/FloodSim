#!/usr/bin/env bash
# FloodSim/EXP-2026-122 (coordinator approval relayed 16 Dec 07:41Z, cap 1.5 GPU h, DEV; run FLOOD-CAM-20261216-0002):
# Great Egg Harbor near Sicklerville 01410784, EXP-121's box (RT_BACKWATER_DS=3) with the 2 steps in rising order
# (RT_STEP_ORDER=rising: fill 10 h + hold 5 h at 3.5 m3/s, then 10 h + 5 h at 14.6 m3/s; 30 h simulated), ONE 2 m run, checked
# on the P2 rules from tool fields (check.mjs), NOT SCORED here; outputs filed under exp122/01410784/ for the independent verifier.
# exp121/exp121.sh with: new run id, cap 5400 s, estimate from EXP-121's measured 2740 s per 20 h (x 30/20), and at the cap the
# run is stopped (its runs/_checkpoint kept) and filed as a paused partial. Queue: waits only while a 520 GPU job (probe-run.mjs) runs.
export SPARC_EXP=FloodSim/EXP-2026-122 SPARC_RUN_ID=FLOOD-CAM-20261216-0002 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--FLOOD-CAM-20261216-0002.log
export SPARC_PYTHON=/c/Python314/python.exe FLOODSIM_PYTHON=C:/Python314/python.exe FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm
[ -n "$USGS_API_KEY" ] || . /c/Users/kylew/rt2-runner/key.sh
FS=/c/Users/kylew/FloodSim-c5; cd $FS || exit 9
CHI=/c/Users/kylew/sparc-scratch/chi-exp-cr5; BR=claude/project-thread-9tf52h; id=01410784
X=benchmarks/cycles/c5/exp122; D=$X/$id; L=/c/Users/kylew/sparc-live/logs/exp122; P="$HOME/Documents/FloodSim Projects"; CAP=5400; mkdir -p $L/tmp $D
export TEMP='C:\Users\kylew\sparc-live\logs\exp122\tmp' TMP='C:\Users\kylew\sparc-live\logs\exp122\tmp'
say() { echo "$(date -u +%FT%TZ)  $*" >> $SPARC_LIVE_LOG; }
used() { cat $L/used.s 2>/dev/null || echo 0; }
gpu() { nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits | tr -d ' \r'; }
mine_off() { powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | ?{ \$_.Name -match 'msedge|chrome' -and \$_.CommandLine -like '*exp122\\tmp\\floodsim-batch*' } | %{ Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" > /dev/null 2>&1; }
push() { for i in 1 2 3 4; do git push -q -u origin HEAD:refs/heads/$BR && return 0; git fetch -q origin $BR && git merge -q --no-edit FETCH_HEAD; sleep $((i*15)); done; say "PUSH FAILED"; }
commit() { git add $X; git commit -q -m "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && push; }
c520() { powershell.exe -NoProfile -Command "@(Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | ?{ \$_.CommandLine -match 'probe-run\.mjs' }).Count" | tr -dc '0-9'; }
echo "$(date -u +%FT%TZ)  EXP-2026-122 runs as FLOOD-CAM-20261216-0002: Live log Flood--FLOOD-CAM-20261216-0002.log (rule 4 name)" >> /c/Users/kylew/sparc-live/logs/Flood--river-exp122.log
say "EXP-2026-122 start: FloodSim-c5 $(git rev-parse --short HEAD) on $BR; Sicklerville $id short box (3 D/S), 2 steps rising, one 2 m run; cap $CAP s"
say "queue: waiting only while a 520 GPU job (probe-run.mjs) runs (coordinator 07:41Z)"
[ -f $D/p3-tools.json ] && { say "[1/1] already filed"; say "ALL_DONE"; exit 0; }
last=0; t0w=$(date +%s); while [ "$(c520)" != "0" ]; do [ $(( $(date +%s) - last )) -ge 900 ] && { say "queue: a 520 GPU job is running; waiting"; last=$(date +%s); }
  [ $(( $(date +%s) - t0w )) -gt 21600 ] && { say "STOP: 520 job still running after 6 h"; say "rc=5"; exit 5; }; sleep 60; done
say "queue: no 520 GPU job running; to the GPU gate"
need=$(awk 'BEGIN{ printf "%d", 2740*30/20 }')
if [ $(( $(used) + need )) -gt $CAP ]; then say "[1/1] STOP before $id: GPU time used $(used) s + estimate $need s would pass the cap $CAP s"; say "rc=7"; exit 7; fi
run1() { local log=$L/$id.p3.log t0 base pid r proj mt="" since m age g1 g2 g3
  node $X/build.mjs --site $id --dx 2 > $log.build 2>&1 || { say "[1/1] build failed: $(tail -1 $log.build | cut -c1-200)"; return 1; }
  proj=$(grep -a '^PROJECT ' $log.build | cut -c9-); say "[1/1] $(head -1 $log.build)"
  bash $CHI/tools/gate2/wait_for_gpu.fixed-exp122.sh 12 > $L/gate.last 2>&1; r=$?
  { [ $r -eq 0 ] && tail -1 $L/gate.last | grep -aqE "free \(|queue: claimed by"; } || { say "GPU gate refused or gave up (exit $r): $(grep -a 'REFUSED' $L/gate.last | tail -1) $(tail -1 $L/gate.last)"; say "rc=3"; exit 3; }
  [ "$(c520)" != "0" ] && { say "[1/1] a 520 job started while waiting; back to the queue"; return 4; }
  say "[1/1] $id: GPU free; GPU time so far $(used) s of $CAP; estimate $need s"
  [ -d "$P/$proj/runs/_checkpoint" ] && mv "$P/$proj/runs/_checkpoint" "$P/$proj/runs/_checkpoint.aside-$(date -u +%H%M%S)"
  [ -f $log ] && mv $log $log.$(date -u +%H%M%S); [ -f $log.server ] && mv $log.server $log.server.$(date -u +%H%M%S)
  base=$(used); t0=$(date +%s); since=$t0; SERVER_LOG="$(cygpath -w $log.server)" node $X/run.mjs "$proj" > $log 2>&1 & pid=$!
  while kill -0 $pid 2>/dev/null; do sleep 10; echo $((base + $(date +%s) - t0)) > $L/used.s
    if [ $(used) -ge $CAP ]; then taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off; say "[1/1] STOPPED AT CAP ($(used) s)"; return 7; fi
    m="$(grep -ao 'model time [0-9.]* h' $log | tail -1)|$(grep -ac 'Fill:' $log)"; [ "$m" != "$mt" ] && { mt=$m; since=$(date +%s); }
    age=$(( $(date +%s) - since ))
    if grep -aq "Fill:" $log && [ $age -gt 1200 ]; then g1=$(gpu); g2=$g1; g3=$g1
      if [ "${g1:-99}" -lt 5 ]; then sleep 60; g2=$(gpu); sleep 60; g3=$(gpu); fi
      if [ "${g1:-99}" -lt 5 ] && [ "${g2:-99}" -lt 5 ] && [ "${g3:-99}" -lt 5 ]; then say "[1/1] STALL (model clock ${mt%%|*} unchanged ${age} s); stopping it"
        taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off; kill $pid 2>/dev/null; break; fi; fi
  done; wait $pid; r=$?; echo $((base + $(date +%s) - t0)) > $L/used.s; mine_off; WALL=$(( $(date +%s) - t0 ))
  if grep -aq "saved without gauge_cells.json" $log; then say "[1/1] saved without gauge_cells.json (gauge dropped: wall/off grid); no rerun"; return 3; fi
  if grep -aiq "Land cover unavailable" $log; then say "[1/1] Land cover unavailable in the app log (tool failure)"; return 2; fi
  if grep -aq "layer: 0 buildings, 0 road segments" $log; then say "[1/1] 0 buildings and 0 roads in the app log (OSM tool failure)"; return 2; fi
  RUN=$(grep -ao 'filed 2026-[0-9_-]*' $log | tail -1 | cut -d' ' -f2); PROJ=$proj
  [ -n "$RUN" ] && return 0; say "[1/1] no run filed (exit $r, $WALL s): $(tail -2 $log | tr '\n' ' ' | sed 's/-\?[0-9]\+\(\.[0-9]\+\)\? \?m\b/# m/g' | cut -c1-240)"; return 2; }
say "[1/1] $id P3-style run at 2 m (configuration A, RT_BACKWATER_DS=3, RT_STEP_ORDER=rising: 3.5 then 14.6)"
tries=0; while :; do run1; r=$?; [ $r -eq 4 ] && { while [ "$(c520)" != "0" ]; do sleep 60; done; continue; }
  if [ $r -eq 2 ] && [ $tries -eq 0 ]; then tries=1; say "[1/1] one rerun (tool failure)"; continue; fi; break; done
if [ $r -eq 7 ]; then PRJ="$P/RT-3 $id A peaks rising"; cp $L/$id.p3.log $D/run.log; cp $L/$id.p3.log.server $D/server.log 2>/dev/null; cp "$PRJ/rt1.json" $D/rt1.json 2>/dev/null
  mt=$(grep -ao 'model time [0-9.]* h' $L/$id.p3.log | tail -1)
  node -e 'const fs=require("fs"),p=require("path"),[ck,mt,cap,out]=process.argv.slice(1);const has=fs.existsSync(ck);
    fs.writeFileSync(out,JSON.stringify({site:"01410784",stage:"p3",run:null,paused:true,why:"per-job GPU cap "+cap+" s reached",lastModelTime:mt||null,checkpoint:has?ck:null,
      checkpointFiles:has?fs.readdirSync(ck).map(f=>({file:f,bytes:fs.statSync(p.join(ck,f)).size})):null,notScored:["paused partial at the GPU cap"]},null,1))' "$(cygpath -w "$PRJ/runs/_checkpoint")" "$mt" $CAP $D/p3-tools.json
  commit "EXP-2026-122 $id: paused partial at the GPU cap ($(used) s); checkpoint kept"; say "[1/1] filed as a paused partial; checkpoint kept in $PRJ/runs/_checkpoint"; say "GPU time used $(used) s"; say "rc=7"; exit 7; fi
if [ $r -ne 0 ]; then echo "{\"site\":\"$id\",\"stage\":\"p3\",\"run\":null,\"failure\":$r,\"notScored\":[\"tool failure $r\"]}" > $D/p3-tools.json; commit "EXP-2026-122 $id: no run filed (tool failure $r); not scorable"; say "GPU time used $(used) s"; say "rc=1"; exit 1; fi
d="$P/$PROJ/runs/$RUN"; for f in summary.json gauge_cells.json lines.json; do [ -f "$d/$f" ] && cp "$d/$f" $D/; done; cp "$P/$PROJ/rt1.json" $D/rt1.json; echo $RUN > $D/RUN
cp $L/$id.p3.log $D/run.log; cp $L/$id.p3.log.server $D/server.log 2>/dev/null
node $X/check.mjs "$PROJ" --run $RUN --out $D --stage p3 > $L/$id.p3.check 2>&1; while read -r l; do say "[1/1] $l"; done < $L/$id.p3.check
lc=$(grep -aic "land cover unavailable" $L/$id.p3.log); n4=$(cat $L/$id.p3.log $L/$id.p3.log.server 2>/dev/null | grep -aiE "\b429\b|too many requests" | wc -l)
bl=$(grep -a '  layer: .*buildings' $L/$id.p3.log | tail -1 | sed 's/^.*  layer: //'); ex=$(ls -t /c/Users/kylew/FloodSim-c5/.cache/*.json | head -40 | xargs grep -l osm-local 2>/dev/null | head -1)
exf=""; [ -n "$ex" ] && exf=$(node -e "try{const j=JSON.parse(require('fs').readFileSync('${ex%.json}','utf8'));console.log(j.osm3s.extract+' '+j.elements.length)}catch(e){console.log('')}")
echo "{\"landCoverUnavailable\": $lc, \"http429\": $n4, \"buildingsRoads\": $(node -e 'console.log(JSON.stringify(process.argv[1]))' "$bl"), \"newestOsmLocalCache\": \"$exf\", \"layers\": $(grep -a '  layer: ' $L/$id.p3.log | sed 's/^.*  layer: //' | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.stringify(s.split("\n").filter(Boolean))))')}" > $D/logcheck.json
say "[1/1] log check: land cover unavailable $lc, 429s $n4, $bl; newest local-OSM cache answer: $exf"
say "[1/1] $id done in $WALL s (run $RUN); GPU time so far $(used) s"
commit "EXP-2026-122 $id: one 2 m run filed (outputs only, not scored); no level read"
say "GPU time used $(used) s ($(awk -v u=$(used) 'BEGIN{printf "%.2f", u/3600}') h of 1.5)"
say "ALL_DONE"
