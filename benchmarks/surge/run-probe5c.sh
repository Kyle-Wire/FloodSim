#!/usr/bin/env bash
# Storm surge probe 5b on THE-COW, after the full GPU suite stopped at bridge loss (11 Dec 2026). After wait_for_gpu:
#  1. the bridge-loss GPU section on f62cdea, the commit before the stageHead kernel change (scratch worktree
#     C:/Users/kylew/FloodSim-surge-f62; FloodSim-surge is not touched);
#  2. the stagehead GPU section on this checkout;
#  3. only if 2 passes and 1 fails the same way ("still water moved", so the bridge failure predates the change):
#     "Surge CT-1371--1835 S7" as probe 5 planned (daily rain list in one request, then the rain must match S4's).
# If 1 passes on f62cdea, today's change caused the failure: stop with rc=2. Every exit closes the log:
# "<UTC>  ALL_DONE" and "ALL_DONE rc=0", or "<UTC>  FAILED rc=<n>" and "ALL_DONE rc=<n> FAILED".
set -uo pipefail
FS="$(cd "$(dirname "$0")/../.." && pwd)"; OLD="${OLD:-C:/Users/kylew/FloodSim-surge-f62}"; CHI="${CHI:-/c/Users/kylew/Desktop/CHI-runner}"
P="Surge CT-1371--1835 S7"; LOGS="${SPARC_LIVE_LOGS:-/c/Users/kylew/sparc-live/logs}"; LOG="$LOGS/Flood--surge-probe5c.log"
export FLOODSIM_OSM_DIR="${FLOODSIM_OSM_DIR:-C:/Users/kylew/sparc-data/osm}"
say() { echo "$(date -u +%FT%TZ)  $*" | tee -a "$LOG"; }
rc=9
finish() { if [[ "$rc" == 0 ]]; then say "ALL_DONE"; echo "ALL_DONE rc=0" >> "$LOG"; else say "FAILED rc=$rc"; echo "ALL_DONE rc=$rc FAILED" >> "$LOG"; fi; }
trap finish EXIT
trap 'rc=143; exit 143' TERM INT HUP
cd "$FS"
say "surge probe 5b: FloodSim $(git rev-parse --short HEAD), old $(git -C "$OLD" rev-parse --short HEAD 2>/dev/null || echo missing), pid $$, 3 jobs"
[[ "$(git -C "$OLD" rev-parse --short HEAD 2>/dev/null)" == f62cdea ]] || { say "job 1 FAILED: no checkout of f62cdea at $OLD"; rc=3; exit 3; }
gate() { bash "$CHI/tools/gate2/wait_for_gpu.sh" 48 2>&1 | tee -a "$LOG" || { say "GPU gate gave up"; rc=2; exit 2; }; }
section() { # job number, folder, section → sets r and out
  local t0=$(date +%s); say "[$1/3] job $1 of 3: GPU section $3 at $(git -C "$2" rev-parse --short HEAD)"
  out=$(cd "$2" && node tests/run-gpu-browser.mjs --timeout 15 --only "$3" 2>&1); r=$?; printf '%s\n' "$out" | tee -a "$LOG" > /dev/null
  say "[$1/3] job $1 done in $(( $(date +%s) - t0 )) s: section $3 $([[ $r == 0 ]] && echo PASSED || echo failed, rc=$r)"; }
gate
section 1 "$OLD" bridge; r1=$r; o1=$out
section 2 "$FS" stagehead; r2=$r
if [[ "$r1" == 0 ]]; then say "bridge loss PASSES on f62cdea: today's kernel change caused the failure; Westport not run"; rc=2; exit 2; fi
if ! grep -q 'still water moved' <<< "$o1"; then say "bridge loss on f62cdea failed differently (not 'still water moved'); Westport not run"; rc=4; exit 4; fi
say "bridge loss fails the same way on f62cdea: it predates the stageHead change"
if [[ "$r2" != 0 ]]; then say "stagehead section failed; Westport not run"; rc=1; exit 1; fi
gate
node benchmarks/surge/daily-list.mjs 41.147/-73.365 2>&1 | tee -a "$LOG" || { say "job 3 FAILED: no daily rain list"; rc=5; exit 5; }
t0=$(date +%s); say "[3/3] job 3 of 3: $P"
node benchmarks/surge/run.mjs "$P" 2>&1 | sed -u "s/ALL_DONE/queue done/; s/^rc=/queue rc=/; s/\[1\/1\] job 1 of 1/[3\/3] job 3 of 3 (run)/; s/\[1\/1\] job 1 /[3\/3] job 3 /" | tee -a "$LOG"; rc=${PIPESTATUS[0]}
[[ "$rc" == 0 ]] || exit "$rc"
node benchmarks/surge/rain-match.mjs CT-1371--1835 S7 S4 2>&1 | tee -a "$LOG" || { say "job 3 FAILED: its rain is not S4's"; rc=6; exit 6; }
say "[3/3] job 3 done in $(( $(date +%s) - t0 )) s"
exit 0
