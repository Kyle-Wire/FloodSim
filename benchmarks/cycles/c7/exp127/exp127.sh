#!/usr/bin/env bash
# FloodSim/EXP-2026-127 (T2 GPU, cap 0.5 GPU h = 1800 s, DEV, no level read; coordinator approval, CHI inbox 7eb6020): time the fill.
#   SPARC_RUN_ID=<from runs.py new> bash benchmarks/cycles/c7/exp127/exp127.sh
[ -n "$SPARC_RUN_ID" ] || { echo "SPARC_RUN_ID missing: python tools/os/runs.py new --model floodsim --region camden-nj --exp FloodSim/EXP-2026-127"; exit 2; }
export SPARC_EXP=FloodSim/EXP-2026-127 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--$SPARC_RUN_ID.log
[ -n "$USGS_API_KEY" ] || . /c/Users/kylew/rt2-runner/key.sh
FS=${FS:-/c/Users/kylew/FloodSim-c7}; cd $FS || exit 9
CHI=${CHI:-/c/Users/kylew/Desktop/CHI-runner}; BR=${BR:-claude/project-thread-x81oxb}
X=benchmarks/cycles/c7/exp127; L=/c/Users/kylew/sparc-live/logs/exp127; mkdir -p $L/tmp $X/out
export TEMP='C:\Users\kylew\sparc-live\logs\exp127\tmp' TMP='C:\Users\kylew\sparc-live\logs\exp127\tmp' GIT_COMMIT=$(git rev-parse --short HEAD)
say() { echo "$(date -u +%FT%TZ)  $*" >> $SPARC_LIVE_LOG; }
say "EXP-2026-127 start: $GIT_COMMIT on $BR; fill timing, 4 arms; cap 1800 s"
bash $CHI/tools/gate2/wait_for_gpu.sh 6 > $L/gate.last 2>&1; r=$?
{ [ $r -eq 0 ] && tail -1 $L/gate.last | grep -aqE "free \(|queue: claimed by"; } || { say "GPU gate refused or gave up (exit $r): $(tail -1 $L/gate.last)"; say "rc=3"; exit 3; }
say "[1/4] GPU free; arms idle64, idleK, load64, loadK"
node $X/time-fill.mjs "RT-3 01410784 A peaks rising" --out $X/out --cap-s 1800 > $L/run.log 2>&1 &
pid=$!; n=1; while kill -0 $pid 2>/dev/null; do sleep 15; c=$(grep -ac "fill hour" $L/run.log); [ $c -ge $n ] && { n=$((c+1)); say "[$c/4] $(grep -a 'fill hour' $L/run.log | tail -1 | cut -c1-160)"; }; done
wait $pid; r=$?; cp $L/run.log $X/out/run.log
powershell.exe -NoProfile -Command "Get-CimInstance Win32_Process | ?{ \$_.Name -match 'msedge|chrome' -and \$_.CommandLine -like '*exp127\\tmp\\floodsim-batch*' } | %{ Stop-Process -Id \$_.ProcessId -Force -ErrorAction SilentlyContinue }" > /dev/null 2>&1
git add $X/out && git commit -q -m "EXP-2026-127: fill timing on THE-COW (exit $r)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && for i in 1 2 3 4; do git push -q -u origin HEAD:refs/heads/$BR && break; git fetch -q origin $BR && git merge -q --no-edit FETCH_HEAD; sleep $((i*15)); done
say "$(grep -a verdict $L/run.log | tail -1 | cut -c1-200)"; [ $r -eq 0 ] && say "ALL_DONE" || say "rc=$r"
