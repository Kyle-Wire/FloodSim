#!/usr/bin/env bash
# FloodSim/EXP-2026-144 diagnostic: profile the page after Run on a stalling project (profile144.mjs), through the GPU gate (the page
# holds the GPU while it sets up). Within Kyle's EXP-2026-144 approval; ~10 min wall. No level read, no run filed.
#   SPARC_RUN_ID=<id> bash benchmarks/cycles/c8/exp144/profile144.sh "<project>"
[ -n "$SPARC_RUN_ID" ] || { echo "SPARC_RUN_ID missing"; exit 2; }
export SPARC_EXP=FloodSim/EXP-2026-144 SPARC_LIVE_LOG=/c/Users/kylew/sparc-live/logs/Flood--$SPARC_RUN_ID.log
FS=${FS:-/c/Users/kylew/FloodSim-c7}; cd $FS || exit 9
CHI=${CHI:-/c/Users/kylew/Desktop/CHI-runner}; BR=${BR:-claude/project-thread-mls5pz}
X=benchmarks/cycles/c8/exp144; D=$X/diag-profile; L=/c/Users/kylew/sparc-live/logs/exp144/profile; mkdir -p $L/tmp $D
export TEMP="$(cygpath -w $L/tmp)" TMP="$(cygpath -w $L/tmp)"
say() { echo "$(date -u +%FT%TZ)  $*" >> $SPARC_LIVE_LOG; }
say "EXP-2026-144 profile start: $1 at $(git rev-parse --short HEAD); [1/2] GPU gate"
bash $CHI/tools/gate2/wait_for_gpu.sh 2 > $L/gate.last 2>&1; r=$?
{ [ $r -eq 0 ] && tail -1 $L/gate.last | grep -aqE "free \(|queue: claimed by"; } || { say "GPU gate refused (exit $r): $(tail -1 $L/gate.last)"; say "rc=3"; exit 3; }
t0=$(date +%s); say "[2/2] profiling 240 s after Run"
node $X/profile144.mjs "$1" --out "$(cygpath -w $L)" > $L/profile.log 2>&1; r=$?
echo $(( $(date +%s) - t0 )) > $L/wall.s; cat $L/profile.log >> $SPARC_LIVE_LOG
cp $L/profile-summary.json $L/profile.log $L/wall.s $D/ 2>/dev/null
wt=$L/wt; git fetch -q origin $BR; rm -rf $wt; git worktree add -q --detach $wt FETCH_HEAD && { mkdir -p $wt/$D; cp -r $D/. $wt/$D/; ( cd $wt && git add $D && git commit -q -m "EXP-2026-144 diag: page profile after Run on $1 (no level read)

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" && git push -q origin HEAD:refs/heads/$BR ) || say "PUSH FAILED"; git worktree remove --force $wt; }
say "GPU time $(cat $L/wall.s) s"; [ $r -eq 0 ] && say "ALL_DONE" || { say "rc=$r"; exit $r; }
