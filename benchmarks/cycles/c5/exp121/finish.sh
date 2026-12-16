#!/usr/bin/env bash
# FloodSim/EXP-2026-121 (coordinator approval relayed 16 Dec 05:52Z, cap 2.0 GPU h, DEV; run FLOOD-CAM-20261216-0001):
# Great Egg Harbor near Sicklerville 01410784, short box (RT_BACKWATER_DS=3) and 2 steps, ONE 2 m run, checked on the P2 rules
# from tool fields (check.mjs), NOT SCORED here; outputs filed under exp121/01410784/ for the independent verifier.
# exp120/exp120.sh's job logic, one job. Queue (coordinator 05:55Z): compound CB520 is on the GPU; 121 goes between CB520 and
# TB520 because 520's queue_ahead520.py yields to river 1xx. So this waits only while a 520 GPU job (probe-run.mjs) is running,
# not on 520's record, then goes through wait_for_gpu.sh (CHI CR-5 branch, which needs SPARC_RUN_ID) as usual.
export SPARC_EXP=FloodSim/EXP-2026-121 SPARC_RUN_ID=FLOOD-CAM-20261216-0001 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--FLOOD-CAM-20261216-0001.log
export SPARC_PYTHON=/c/Python314/python.exe FLOODSIM_PYTHON=C:/Python314/python.exe FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm
[ -n "$USGS_API_KEY" ] || . /c/Users/kylew/rt2-runner/key.sh
FS=/c/Users/kylew/FloodSim-c5; cd $FS || exit 9
CHI=/c/Users/kylew/sparc-scratch/chi-exp-cr5; BR=claude/project-thread-9tf52h; id=01410784
X=benchmarks/cycles/c5/exp121; D=$X/$id; L=/c/Users/kylew/sparc-live/logs/exp121; P="$HOME/Documents/FloodSim Projects"; CAP=7200; mkdir -p $L/tmp $D
export TEMP='C:\Users\kylew\sparc-live\logs\exp121\tmp' TMP='C:\Users\kylew\sparc-live\logs\exp121\tmp'
say() { echo "$(date -u +%FT%TZ)  $*" >> $SPARC_LIVE_LOG; }
used() { cat $L/used.s 2>/dev/null || echo 0; }
gpu() { nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits | tr -d ' \r'; }
mine_off() { powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | ?{ \$_.Name -match 'msedge|chrome' -and \$_.CommandLine -like '*exp121\\tmp\\floodsim-batch*' } | %{ Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" > /dev/null 2>&1; }
push() { for i in 1 2 3 4; do git push -q -u origin HEAD:refs/heads/$BR && return 0; git fetch -q origin $BR && git merge -q --no-edit FETCH_HEAD; sleep $((i*15)); done; say "PUSH FAILED"; }
commit() { git add $X; git commit -q -m "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && push; }
# finish.sh: the filing tail of exp121.sh, by hand, for a cap extension. Only used if the runner's shell is stopped and the run
# kept going. Usage: bash finish.sh <newcap_s>   (watches the run, kills at the new cap, files exactly as exp121.sh)
NEW=$1; [ -n "$NEW" ] || { echo "usage: finish.sh <new cap s>"; exit 2; }
say "hand finish: runner shell stopped; cap $NEW s (extension approved)"; log=$L/$id.p3.log; base=$(used); t0=$(date +%s)
pid=$(powershell.exe -NoProfile -Command "(Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | ?{ \$_.CommandLine -match 'exp121[\\\\/]run\.mjs' }).ProcessId" | tr -dc '0-9 ' | awk '{print $1}')
[ -n "$pid" ] || { say "hand finish: no run.mjs running"; exit 3; }
while powershell.exe -NoProfile -Command "if (Get-Process -Id $pid -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"; do sleep 10; echo $((base + $(date +%s) - t0)) > $L/used.s
  [ $(used) -ge $NEW ] && { taskkill //PID $pid //T //F > /dev/null 2>&1; mine_off; say "[1/1] STOPPED AT CAP ($(used) s)"; exit 7; }; done
mine_off; RUN=$(grep -ao 'filed 2026-[0-9_-]*' $log | tail -1 | cut -d' ' -f2); PROJ="RT-3 01410784 A peaks"
[ -n "$RUN" ] || { say "hand finish: no run filed"; exit 2; }
d="$P/$PROJ/runs/$RUN"; for f in summary.json gauge_cells.json lines.json; do [ -f "$d/$f" ] && cp "$d/$f" $D/; done; cp "$P/$PROJ/rt1.json" $D/rt1.json; echo $RUN > $D/RUN
cp $log $D/run.log; cp $log.server $D/server.log 2>/dev/null
node $X/check.mjs "$PROJ" --run $RUN --out $D --stage p3 > $L/$id.p3.check 2>&1; while read -r l; do say "[1/1] $l"; done < $L/$id.p3.check
say "[1/1] filed by hand (run $RUN); GPU time $(used) s"; commit "EXP-2026-121 $id: one 2 m run filed by hand after a cap extension (outputs only, not scored)"; say "ALL_DONE"
