#!/usr/bin/env bash
# Storm surge fast-loop probe 5 on THE-COW (FASTLOOP.md amendments P5 and P6; Kyle's card, 11 Dec 2026): job 1 the GPU test
# suite (the kernel gained stageHead), job 2 "Surge CT-1371--1835 S7" (recorded river flow + stageHead). Started by a hold
# script once the flood queue ahead is clear. Job 2 runs only if job 1 passes. Before job 2: the site's daily rain list
# (daily-list.mjs, at most one request, not retried); after it: the rain must match S4's. Job 2 is tried again only if it
# fails within 10 minutes and the log shows no 429. Every exit closes the log: "<UTC>  ALL_DONE" and "ALL_DONE rc=0", or
# "<UTC>  FAILED rc=<n>" and "ALL_DONE rc=<n> FAILED".
set -uo pipefail
FS="$(cd "$(dirname "$0")/../.." && pwd)"; CHI="${CHI:-/c/Users/kylew/Desktop/CHI-runner}"; P="Surge CT-1371--1835 S7"
LOGS="${SPARC_LIVE_LOGS:-/c/Users/kylew/sparc-live/logs}"; LOG="$LOGS/Flood--surge-probe5.log"
export FLOODSIM_OSM_DIR="${FLOODSIM_OSM_DIR:-C:/Users/kylew/sparc-data/osm}"
say() { echo "$(date -u +%FT%TZ)  $*" | tee -a "$LOG"; }
rc=9
# the ponding A9 queue waits for this log to close: "<UTC>  ALL_DONE", or a line with FAILED and rc=
finish() { if [[ "$rc" == 0 ]]; then say "ALL_DONE"; echo "ALL_DONE rc=0" >> "$LOG"; else say "FAILED rc=$rc"; echo "ALL_DONE rc=$rc FAILED" >> "$LOG"; fi; }
trap 'rc=143; exit 143' TERM INT HUP
trap finish EXIT
cd "$FS"
say "surge probe 5: FloodSim $(git rev-parse --short HEAD), pid $$, 2 jobs"
gate() { bash "$CHI/tools/gate2/wait_for_gpu.sh" 48 2>&1 | tee -a "$LOG" || { say "GPU gate gave up"; rc=2; exit 2; }; }
gate
say "[1/2] job 1 of 2: npm run test:gpu"; t0=$(date +%s)
npm run test:gpu -- --timeout 30 --json "$(cygpath -m "$LOGS")/surge-probe5-gpu.json" 2>&1 | tee -a "$LOG" > /dev/null; r=${PIPESTATUS[0]}
if [[ "$r" != 0 ]]; then say "[1/2] job 1 FAILED rc=$r: job 2 not started"; rc=1; exit 1; fi
say "[1/2] job 1 done in $(( $(date +%s) - t0 )) s"
gate
for attempt in 1 2; do
  node benchmarks/surge/daily-list.mjs 41.147/-73.365 2>&1 | tee -a "$LOG" || { say "job 2 FAILED: no daily rain list"; rc=3; exit 3; }
  n0=$(wc -l < "$LOG"); t0=$(date +%s)
  node benchmarks/surge/run.mjs "$P" 2>&1 | sed -u "s/ALL_DONE/queue done/; s/^rc=/queue rc=/; s/\[1\/1\] job 1 of 1/[2\/2] job 2 of 2/; s/\[1\/1\] job 1 /[2\/2] job 2 /" | tee -a "$LOG"; rc=${PIPESTATUS[0]}
  [[ "$rc" == 0 ]] && break
  if (( $(date +%s) - t0 > 600 )) || tail -n +"$n0" "$LOG" | grep -qE '\b429\b'; then exit "$rc"; fi
  [[ "$attempt" == 1 ]] && { say "job 2 failed early (rc=$rc), one more try"; sleep 300; }
done
[[ "$rc" == 0 ]] || exit "$rc"
node benchmarks/surge/rain-match.mjs CT-1371--1835 S7 S4 2>&1 | tee -a "$LOG" || { say "job 2 FAILED: its rain is not S4's"; rc=5; }
exit "$rc"
