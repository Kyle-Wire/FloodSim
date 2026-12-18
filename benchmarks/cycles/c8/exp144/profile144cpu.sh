#!/usr/bin/env bash
# FloodSim/EXP-2026-144 diagnostic D2, CPU only (no GPU, no gate): profile144.mjs on SwiftShader's CPU WebGPU, headless. Clicks
# Run, samples 60 s, then asks the profiler to stop and waits up to 45 min for the blocked main thread to answer, so the
# profile holds the whole stalled job. No level read, no run filed. Start it through launch.sh:
#   bash $CHI/tools/os/launch.sh <run_id> Flood -- bash benchmarks/cycles/c8/exp144/profile144cpu.sh "RT-3 01467048 A area"
FS=${FS:-/c/Users/kylew/FloodSim-c7}; cd $FS || exit 9
BR=${BR:-claude/project-thread-mls5pz}
X=benchmarks/cycles/c8/exp144; D=$X/diag-profile-cpu; L=/c/Users/kylew/sparc-live/logs/exp144/profilecpu; mkdir -p $L/tmp $D
export TEMP="$(cygpath -w $L/tmp)" TMP="$(cygpath -w $L/tmp)"
echo "[1/2] $1 at $(git rev-parse --short HEAD): CPU-only profile (SwiftShader, headless), stop wait 45 min"
t0=$(date +%s)
CPU_ONLY=1 PROFILE_S=60 STOP_WAIT_S=2700 node $X/profile144.mjs "$1" --out "$(cygpath -w $L)" > $L/profile.log 2>&1; r=$?
echo $(( $(date +%s) - t0 )) > $L/wall.s; cat $L/profile.log
cp $L/profile-summary.json $L/profile.log $L/wall.s $D/ 2>/dev/null
echo "[2/2] commit outputs (raw run.cpuprofile stays in $L)"
wt=$L/wt; git fetch -q origin $BR; rm -rf $wt; git worktree add -q --detach $wt FETCH_HEAD && { mkdir -p $wt/$D; cp -r $D/. $wt/$D/; ( cd $wt && git add $D && git commit -q -m "EXP-2026-144 diag D2: CPU-only page profile after Run on $1 (no level read)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git push -q origin HEAD:refs/heads/$BR ) || echo "PUSH FAILED"; git worktree remove --force $wt; }
[ $r -eq 0 ] && echo ALL_DONE || { echo "rc=$r"; exit $r; }
