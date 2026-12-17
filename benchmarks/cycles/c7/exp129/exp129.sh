#!/usr/bin/env bash
# FloodSim/EXP-2026-129 (T3 GPU, cap 0.3 GPU h = 1080 s, DEV; coordinator approval, CHI inbox 7eb6020): finish EXP-124's run from
# its checkpoint with the EXP-128 resume path. c6/exp125/exp125.sh trimmed: no build (the project exists), the checkpoints swapped
# by RENAME only (EXP-125's set aside, EXP-124's put back; nothing deleted), run-resume.mjs instead of run.mjs, then the EXP-124
# check (c6/exp124/check.mjs, EXP-123 frames rule). Outputs under c7/exp129/01410784 for the independent verifier. NOT SCORED here.
#   SPARC_RUN_ID=<from runs.py new> bash benchmarks/cycles/c7/exp129/exp129.sh
[ -n "$SPARC_RUN_ID" ] || { echo "SPARC_RUN_ID missing: python tools/os/runs.py new --model floodsim --region camden-nj --exp FloodSim/EXP-2026-129"; exit 2; }
export SPARC_EXP=FloodSim/EXP-2026-129 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--$SPARC_RUN_ID.log
export SPARC_PYTHON=/c/Python314/python.exe FLOODSIM_PYTHON=C:/Python314/python.exe FLOODSIM_OSM_DIR=C:/Users/kylew/sparc-data/osm
[ -n "$USGS_API_KEY" ] || . /c/Users/kylew/rt2-runner/key.sh
FS=${FS:-/c/Users/kylew/FloodSim-c7}; cd $FS || exit 9
CHI=${CHI:-/c/Users/kylew/Desktop/CHI-runner}; BR=${BR:-claude/project-thread-x81oxb}; id=01410784
X=benchmarks/cycles/c7/exp129; D=$X/$id; L=/c/Users/kylew/sparc-live/logs/exp129; P="$HOME/Documents/FloodSim Projects"; proj="RT-3 01410784 A peaks rising"; CAP=1080
mkdir -p $L/tmp $D; export TEMP='C:\Users\kylew\sparc-live\logs\exp129\tmp' TMP='C:\Users\kylew\sparc-live\logs\exp129\tmp'
say() { echo "$(date -u +%FT%TZ)  $*" >> $SPARC_LIVE_LOG; }
mine_off() { powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | ?{ \$_.Name -match 'msedge|chrome' -and \$_.CommandLine -like '*exp129\\tmp\\floodsim-batch*' } | %{ Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" > /dev/null 2>&1; }
push() { for i in 1 2 3 4; do git push -q -u origin HEAD:refs/heads/$BR && return 0; git fetch -q origin $BR && git merge -q --no-edit FETCH_HEAD; sleep $((i*15)); done; say "PUSH FAILED"; }
commit() { git add $X; git commit -q -m "$1

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && push; }
say "EXP-2026-129 start: $(git rev-parse --short HEAD) on $BR; resume EXP-124's checkpoint at Sicklerville $id; cap $CAP s"
[ -f $D/p3-tools.json ] && { say "[1/1] already filed"; say "ALL_DONE"; exit 0; }
R="$P/$proj/runs"; [ -d "$R/_checkpoint.aside-202740" ] || { say "[1/1] EXP-124 checkpoint (_checkpoint.aside-202740) not found"; say "rc=4"; exit 4; }
grep -q '"t"' "$R/_checkpoint.aside-202740/meta.json" || { say "[1/1] EXP-124 checkpoint meta has no clock"; say "rc=4"; exit 4; }
cp "$R/_checkpoint.aside-202740/meta.json" $D/checkpoint-meta.json
bash $CHI/tools/gate2/wait_for_gpu.sh 6 > $L/gate.last 2>&1; r=$?
{ [ $r -eq 0 ] && tail -1 $L/gate.last | grep -aqE "free \(|queue: claimed by"; } || { say "GPU gate refused or gave up (exit $r): $(tail -1 $L/gate.last)"; say "rc=3"; exit 3; }
# swap by rename only: EXP-125's checkpoint aside (kept), EXP-124's back as the project's checkpoint
[ -d "$R/_checkpoint" ] && mv "$R/_checkpoint" "$R/_checkpoint.aside-exp125-$(date -u +%H%M%S)"
mv "$R/_checkpoint.aside-202740" "$R/_checkpoint"; say "[1/1] EXP-124 checkpoint put back as runs/_checkpoint (EXP-125's set aside)"
log=$L/$id.log; t0=$(date +%s); SERVER_LOG="$(cygpath -w $log.server)" node $X/run-resume.mjs "$proj" > $log 2>&1 & pid=$!
while kill -0 $pid 2>/dev/null; do sleep 10; u=$(( $(date +%s) - t0 )); echo $u > $L/used.s
  if [ $u -ge $CAP ]; then taskkill //PID $(cat /proc/$pid/winpid) //T //F > /dev/null 2>&1; mine_off; say "[1/1] STOPPED AT CAP ($u s)"; break; fi; done
wait $pid; r=$?; mine_off; U=$(( $(date +%s) - t0 )); cp $log $D/run.log; cp $log.server $D/server.log 2>/dev/null
RUN=$(grep -ao 'filed 2026-[0-9_-]*' $log | tail -1 | cut -d' ' -f2)
if [ -z "$RUN" ]; then echo "{\"site\":\"$id\",\"run\":null,\"exit\":$r,\"gpuS\":$U,\"notScored\":[\"no run filed\"]}" > $D/p3-tools.json; commit "EXP-2026-129 $id: no run filed ($U s); see run.log"; say "[1/1] no run filed (exit $r): $(tail -2 $log | tr '\n' ' ' | cut -c1-240)"; say "rc=1"; exit 1; fi
d="$R/$RUN"; for f in summary.json gauge_cells.json lines.json; do [ -f "$d/$f" ] && cp "$d/$f" $D/; done; cp "$P/$proj/rt1.json" $D/rt1.json; echo $RUN > $D/RUN
node -e 'const s=JSON.parse(require("fs").readFileSync(process.argv[1]+"/summary.json","utf8"));const f=(o,k)=>{if(!o||typeof o!=="object")return;for(const[x,v]of Object.entries(o)){if(x===k)return v;const r=f(v,k);if(r!==undefined)return r}};
  console.log(JSON.stringify({resumedAt:f(s,"resumedAt")??null,steadyFill:f(s,"steadyFill")??null}))' "$(cygpath -w "$d")" > $D/resume-fields.json
node benchmarks/cycles/c6/exp124/check.mjs "$proj" --run $RUN --out $D --stage p3 > $L/$id.check 2>&1; while read -r l; do say "[1/1] $l"; done < $L/$id.check
fills=$(grep -ac "Fill: [0-9]* of" $log); echo "{\"site\":\"$id\",\"run\":\"$RUN\",\"gpuS\":$U,\"fillLinesInLog\":$fills}" > $D/p3-tools.json
say "[1/1] filed $RUN in $U s; fill lines in log: $fills; $(cat $D/resume-fields.json | cut -c1-200)"
commit "EXP-2026-129 $id: EXP-124's run finished from its checkpoint (outputs only, not scored)"
say "GPU time used $U s"; say "ALL_DONE"
