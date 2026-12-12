#!/usr/bin/env bash
# FloodSim/EXP-2026-107 (Kyle approved, cmsg_013HE6sc1CeGVyUp17zsv9UmS7TAK1eZ2eTwBPZELWPzJH; amendment A1): held-out TEST
# river check. rt3.sh's lanes, cut down:
#  - P2: the P1 passers among RT-3 reserves (not batch-4 06471800, 042490673) plus the continued draw (A1), in rt3Order,
#    dry run at --dx 4 with rt3/run-dry.mjs, judged by rt3/p2.mjs (tool fields only), until 8 pass P2.
#  - P3: those 8 at 2 m (rt3/build.mjs configuration A; app code = main c605000), run with run-dry.mjs (no scorer, metre
#    values blanked). NO SCORING: outputs copied to benchmarks/cycles/c3/exp107/<id>/ for the independent verifier.
#    Tool check with exp107/p3tools.mjs (tool fields only) and a grep for "Land cover unavailable".
#  - Before every GPU job: wait_for_gpu.sh with SPARC_EXP (runs exp.py gate). Tool failure (no run filed, stall killed,
#    Overpass down, land cover unavailable) gets one rerun. Restart-safe: P2 done = entry in p2.json; P3 done = filed dir.
. /c/Users/kylew/rt2-runner/key.sh
[ -n "$USGS_API_KEY" ] || { echo "=== STOP: USGS_API_KEY not set"; echo "rc=2"; exit 2; }
export SPARC_EXP=FloodSim/EXP-2026-107 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--river-exp107.log SPARC_PYTHON=/c/Python314/python.exe
FS=/c/Users/kylew/FloodSim-c3; cd $FS || exit 9
R=benchmarks/rating/rt3; X=benchmarks/cycles/c3/exp107; L=/c/Users/kylew/sparc-live/logs/exp107; mkdir -p $L $X
P="$HOME/Documents/FloodSim Projects"; BR=claude/project-thread-cvmrwg; NEED=8; EXCL=" 06471800 042490673 "
say() { echo "=== $(date -u '+%F %TZ')  $*"; }
push() { for i in 1 2 3 4; do git push -q origin HEAD:refs/heads/$BR && return 0
  git fetch -q origin $BR && git merge -q --no-edit FETCH_HEAD; sleep $((i*15)); done; say "PUSH FAILED"; }
commit() { git add $R/p1.json $R/p2.json $X 2>/dev/null; git commit -q -m "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && push; }
J() { node -e "const fs=require('fs'),R='$R';const j=f=>fs.existsSync(R+'/'+f)?JSON.parse(fs.readFileSync(R+'/'+f,'utf8')):{sites:[]};$1"; }
cands() { J "const S=JSON.parse(fs.readFileSync(R+'/sites.json','utf8')).sites.filter(x=>x.role==='reserve'&&!'$EXCL'.includes(' '+x.id+' ')).sort((a,b)=>a.rt3Order-b.rt3Order);const q=j('p1.json').sites;console.log(S.filter(x=>q.some(s=>s.id===x.id&&s.pass)).map(x=>x.id).join(' '))"; }
p2state() { J "const p=j('p2.json').sites.find(s=>s.id==='$1');console.log(p?(p.pass?'pass':'fail'):'none')"; }
# OpenStreetMap (coordinator 12 Dec 03:22Z): an Overpass outage must not cost a held-out site. Before each job: if public
# Overpass answers, use it (as RT-3); if not, use a Geofabrik extract in sparc-data/osm when the site's state has one
# (server FLOODSIM_OSM_DIR); with neither, the job is deferred to the end of the queue, not failed.
export FLOODSIM_PYTHON=C:/Python314/python.exe; OSMD=C:/Users/kylew/sparc-data/osm
overpass_up() { [ "$(curl -s -m 40 -o /dev/null -w '%{http_code}' --data-urlencode 'data=[out:json][timeout:25];way["highway"](40.10,-74.20,40.12,-74.18);out ids;' https://overpass-api.de/api/interpreter)" = 200 ]; }
state_of() { J "const s=JSON.parse(fs.readFileSync(R+'/sites.json','utf8')).sites.find(x=>x.id==='$1');console.log(s?s.state:'')"; }
extract_for() { local f="$OSMD/$(echo "$1" | tr 'A-Z ' 'a-z-')-latest.osm.pbf"; [ -f "$f" ] && echo "$f"; }
osm_pick() { unset FLOODSIM_OSM_DIR; local st=$(state_of $1) ex; ex=$(extract_for "$st")
  # a site that already failed on Overpass in this experiment uses its state's extract when there is one
  if [ -n "$ex" ] && [ -f $L/$1.overpass-failed ]; then export FLOODSIM_OSM_DIR=$OSMD; OSMSRC="local extract $(basename $ex) (Overpass failed this site before)"; return 0; fi
  if overpass_up; then OSMSRC="public Overpass"; return 0; fi
  if [ -n "$ex" ]; then export FLOODSIM_OSM_DIR=$OSMD; OSMSRC="local extract $(basename $ex) (Overpass unreachable)"; return 0; fi
  OSMSRC="none: Overpass unreachable and no extract for $st"; return 1; }
gpu() { nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits | tr -d ' \r'; }
latest_after_build() { local d="$P/$1"; [ -f "$d/rt1.json" ] || return 1; local b=$(stat -c %Y "$d/rt1.json") r
  r=$(ls -1 "$d/runs" 2>/dev/null | grep '^2' | sort | tail -1); [ -n "$r" ] && [ -f "$d/runs/$r/gauge_cells.json" ] && [ $(stat -c %Y "$d/runs/$r") -ge $b ] && echo $r; }
gate() { bash "/c/Users/kylew/Desktop/Climate Inspection/tools/gate2/wait_for_gpu.sh" 6 > $L/gate.last 2>&1; local r=$?; [ $r -eq 0 ] && ! tail -1 $L/gate.last | grep -aq "free (" && r=9   # a killed wait_for_gpu must not count as free
  tail -1 $L/gate.last | sed 's/^/    gpu gate: /'; [ $r -eq 0 ] || { say "STOP: GPU gate exit $r: $(grep -a 'REFUSED\|gave up' $L/gate.last | tail -1)"; echo "rc=$r"; exit 3; }; }
# run one project; 0 filed, 1 build failed, 2 tool failure (rerun allowed), 3 saved without gauge_cells.json (no rerun). A run filed after the last build is kept.
run1() { local id=$1 proj=$2 dx=$3 log=$4 t0 rc run pid age g1 g2 g3
  run=$(latest_after_build "$proj") && { say "$proj: run $run already filed after the last build; kept, not rerun"; echo $run > $log.run; return 0; }
  osm_pick $id || { say "$proj: $OSMSRC; deferred (not a failure)"; return 4; }
  say "$proj: OSM from $OSMSRC"; echo "$(date -u '+%F %TZ') $id $proj: $OSMSRC" >> $X/osm-source.txt
  gate
  node $R/build.mjs --dx $dx --site $id > $log.build 2>&1 || { say "$proj: build failed: $(tail -1 $log.build | sed 's/-\?[0-9]\+\(\.[0-9]\+\)\? \?m\b/# m/g' | cut -c1-200)"; return 1; }
  [ -d "$P/$proj/runs/_checkpoint" ] && mv "$P/$proj/runs/_checkpoint" "$P/$proj/runs/_checkpoint.aside-$(date -u +%H%M%S)"
  t0=$(date +%s); timeout 10h node $R/run-dry.mjs "$proj" > $log 2>&1 & pid=$!
  local mt="" since=$(date +%s) m
  while kill -0 $pid 2>/dev/null; do sleep 60
    # stalled: past the first Fill, the model clock (or, before the first clock line, the log) unchanged for 20 min, GPU < 5 % x3
    m="$(grep -ao "model time [0-9.]* h" $log | tail -1)|$(grep -ac "Fill:" $log)"; [ "$m" != "$mt" ] && { mt=$m; since=$(date +%s); }
    age=$(( $(date +%s) - since ))
    if grep -aq "Fill:" $log && [ $age -gt 1200 ]; then g1=$(gpu); sleep 60; g2=$(gpu); sleep 60; g3=$(gpu)
      m="$(grep -ao "model time [0-9.]* h" $log | tail -1)|$(grep -ac "Fill:" $log)"; age=$(( $(date +%s) - since ))
      if [ "$m" = "$mt" ] && [ $age -gt 1200 ] && [ "${g1:-99}" -lt 5 ] && [ "${g2:-99}" -lt 5 ] && [ "${g3:-99}" -lt 5 ]; then
        say "$proj: STALL (model clock ${mt%%|*} unchanged ${age} s, GPU ${g1}/${g2}/${g3} %); stopping it"
        for p in $(powershell.exe -NoProfile -Command "(Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | ?{ \$_.CommandLine -match 'run-dry.mjs \"$proj\"' }).ProcessId" | tr -c '0-9' ' '); do taskkill //PID $p //T //F > /dev/null 2>&1; done
        # its browser is not always in the node tree (12 Dec: a stalled run left its Edge behind): stop floodsim-batch Edge started by this job
        powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | ?{ \$_.Name -match 'msedge|chrome' -and \$_.CommandLine -match 'floodsim-batch' -and \$_.CreationDate -ge (Get-Date '$(date -d @$t0 '+%F %T')') } | %{ Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }"
        kill $pid 2>/dev/null; break; fi; fi
  done; wait $pid; rc=$?
  # run-dry.mjs leaves its browser open when it throws (12 Dec: 01408000's Overpass failure left Edge running, and the next
  # GPU gate waited on it): close any floodsim-batch browser this job started
  powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | ?{ \$_.Name -match 'msedge|chrome' -and \$_.CommandLine -match 'floodsim-batch' -and \$_.CreationDate -ge (Get-Date '$(date -d @$t0 '+%F %T')') } | %{ Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }"
  if grep -aq "saved without gauge_cells.json" $log; then say "$proj: FAILED, saved without gauge_cells.json (app dropped the gauge; no rerun)"; return 3; fi
  if grep -aq "Overpass unavailable" $log; then touch $L/$id.overpass-failed; say "$proj: Overpass unavailable (no run); deferred, not a failure"; return 4; fi
  if grep -aq "Land cover unavailable" $log; then say "$proj: Land cover unavailable in the log (tool failure)"; return 2; fi
  run=$(latest_after_build "$proj") || { say "$proj: tool failure, exit $rc, wall $(( $(date +%s) - t0 )) s: $(tail -2 $log | tr '\n' ' ' | cut -c1-240)"; return 2; }
  w=$(( $(date +%s) - t0 )); say "$proj: run $run filed, done in $w s"; echo "done in $w s" > $log.say; echo $run > $log.run; return 0; }
USED_RERUN=" 03080000 "   # 03080000 stalled once (00:17Z 12 Dec, before the surge hold): its next try is its one rerun
twice() { local r n=2; [[ "$USED_RERUN" == *" $2 "* ]] && { n=1; say "$3: this is its one rerun (first try stalled earlier)"; }
  for try in $(seq 1 $n); do "$@"; r=$?; [ $r -ne 2 ] && return $r; [ $try -lt $n ] && say "$3: one rerun (tool failure)"; done; USED_RERUN="$USED_RERUN $2 "; return 2; }

say "EXP-2026-107 start: P2 candidates in draw order: $(cands)"
# ---- P2 lane
k=0
DEFER=""; PASS2=""
p2loop() { for id in "$@"; do
  n=$(J "console.log(j('p2.json').sites.filter(s=>s.pass&&' $(cands) '.includes(' '+s.id+' ')).length)"); [ $n -ge $NEED ] && break
  st=$(p2state $id); [ "$st" != none ] && { say "P2 $id: already judged ($st)"; continue; }
  k=$((k+1)); say "P2 dry run $k: $id (P2 passes so far $n of $NEED)"
  twice run1 $id "RT-3 $id A dry" 4 $L/$id.dry.log; r=$?
  if [ $r -eq 4 ]; then DEFER="$DEFER $id"; say "P2 $id: deferred to the end of the queue (OSM: $OSMSRC)"; continue; fi
  if [ $r -eq 0 ]; then node $R/p2.mjs $id --run $(cat $L/$id.dry.log.run) 2>&1 | sed 's/^/    /'
  else J "const f=R+'/p2.json',p=j('p2.json');p.sites=p.sites.filter(s=>s.id!=='$id');p.sites.push({id:'$id',pass:false,why:'$([ $r = 1 ] && echo 'build failed' || { [ $r = 3 ] && echo 'P2 fail: no gauge cell read (gauge dropped by app, no gauge_cells.json)'; } || echo 'tool failure twice')',checked:new Date().toISOString()});fs.writeFileSync(f,JSON.stringify(p,null,1))"; say "P2 $id: FAIL (no run)"; fi
  commit "EXP-2026-107 P2, $id: dry run at 4 m checked (tool fields only); no level read"
done; }
p2loop $(cands)
if [ -n "$DEFER" ]; then d1=$DEFER; DEFER=""; say "P2 deferred sites, one more try at the end of the queue:$d1"; p2loop $d1; fi
[ -n "$DEFER" ] && say "P2 still deferred (OSM unavailable; not P2 fails, not judged):$DEFER"
P3=$(J "const p=j('p2.json').sites;console.log('$(cands)'.split(' ').filter(id=>p.some(s=>s.id===id&&s.pass)).join(' '))")
n3=$(echo $P3 | wc -w); say "P2 DONE: $n3 pass: $P3"
[ $n3 -lt $NEED ] && say "P2 gave $n3 of $NEED (the draw is used up; A2: verdict needs n >= 6 scorable)"
# ---- P3 lane: held for Kyle's OK on the revised GPU hours unless the go file exists
if [ ! -f /c/Users/kylew/rt2-runner/exp107.p3-go ]; then say "P3 HELD: runner stops after P2 to wait for Kyle's OK on the revised GPU estimate (P3 not started)"; echo "rc=0 (held after P2)"; exit 0; fi
i=0; D3=""
p3loop() { for id in "$@"; do i=$((i+1)); proj="RT-3 $id A"
  if [ -f $X/$id/summary.json ]; then say "job $i of $n3: $id already filed"; continue; fi
  say "job $i of $n3: $id P3 at 2 m (configuration A)"
  twice run1 $id "$proj" 2 $L/$id.p3.log; r=$?
  if [ $r -eq 4 ]; then D3="$D3 $id"; say "job $i: $id deferred (OSM: $OSMSRC)"; continue; fi
  if [ $r -eq 0 ]; then run=$(cat $L/$id.p3.log.run); d="$P/$proj/runs/$run"; mkdir -p $X/$id
    for f in summary.json gauge_cells.json lines.json; do [ -f "$d/$f" ] && cp "$d/$f" $X/$id/; done; cp "$P/$proj/rt1.json" $X/$id/rt1.json; echo $run > $X/$id/RUN
    node $X/p3tools.mjs $id --run $run 2>&1 | sed 's/^/    /'
    say "job $i of $n3 done: $id, run $run filed ($(grep -ao 'done in [0-9]* s' $L/$id.p3.log.say 2>/dev/null | tail -1))"
  else mkdir -p $X/$id; printf '{\n "site": "%s",\n "run": null,\n "setup": "tool failure: %s; not scorable"\n}\n' $id "$([ $r = 1 ] && echo 'build failed' || { [ $r = 3 ] && echo 'no gauge cell read (gauge dropped by app, no gauge_cells.json)'; } || echo 'no run filed on the one rerun')" > $X/$id/tool.json; say "job $i: $id tool failure, filed as not scorable"; fi
  commit "EXP-2026-107 P3, $id A: run filed (outputs only, not scored); no level read"
done; }
p3loop $P3
if [ -n "$D3" ]; then d3=$D3; D3=""; i=0; say "P3 deferred sites, one more try at the end:$d3"; p3loop $d3; fi
[ -n "$D3" ] && say "P3 still deferred (OSM unavailable; not filed, not scorable yet):$D3"
say "$(date -u '+%F %TZ')  ALL_DONE ($n3 P3 sites)"
echo "$(date -u '+%FT%TZ')  ALL_DONE"
