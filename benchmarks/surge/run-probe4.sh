#!/usr/bin/env bash
# Storm surge fast-loop probe 4 on THE-COW (FASTLOOP.md amendment P4): variant S5 (S4 without sensors flagged peak suspect,
# data/sensor-lift-v2.json) at the two Keyport sites: NJ-1348--1856 (+0.695 m) first, then NJ-1348--1857 (+0.670 m).
# Started by a hold script. Before each run: CHI wait_for_gpu, then the site's daily rain list (daily-list.mjs), which
# is at most one request to IEM; if IEM refuses it, that run is not started and nothing is retried. After each run its
# rain must match S4's. A run that fails for another reason is tried up to 3 times; scored runs are skipped.
# Logs to Flood--surge-probe4.log, which always ends with one line "ALL_DONE rc=0" or "ALL_DONE rc=<n> FAILED".
#   cd /c/Users/kylew/FloodSim-surge && nohup bash benchmarks/surge/run-probe4.sh > /dev/null 2>&1 &
set -uo pipefail
FS="$(cd "$(dirname "$0")/../.." && pwd)"; CHI="${CHI:-/c/Users/kylew/Desktop/CHI-runner}"
LOGS="${SPARC_LIVE_LOGS:-/c/Users/kylew/sparc-live/logs}"; LOG="$LOGS/Flood--surge-probe4.log"
export FLOODSIM_OSM_DIR="${FLOODSIM_OSM_DIR:-C:/Users/kylew/sparc-data/osm}"
say() { echo "$(date -u +%FT%TZ)  $*" | tee -a "$LOG"; }
rc=9
finish() { if [[ "$rc" == 0 ]]; then echo "ALL_DONE rc=0" >> "$LOG"; else echo "ALL_DONE rc=$rc FAILED" >> "$LOG"; fi; }
trap finish EXIT
cd "$FS"
say "surge probe 4 (S5 sensor lift v2): FloodSim $(git rev-parse --short HEAD), pid $$, 2 runs"
one() { # job number, site, its place in the daily-list address
  local k=$1 site=$2 ll=$3 r=9 attempt
  for attempt in 1 2 3; do
    bash "$CHI/tools/gate2/wait_for_gpu.sh" 48 2>&1 | tee -a "$LOG" || { say "job $k FAILED: GPU gate gave up"; return 2; }
    node benchmarks/surge/daily-list.mjs "$ll" 2>&1 | tee -a "$LOG" || { say "job $k FAILED: no daily rain list, $site not started"; return 3; }
    node benchmarks/surge/run.mjs "Surge $site S5" 2>&1 | sed -u "s/ALL_DONE/queue done/; s/^rc=/queue rc=/; s/\[1\/1\] job 1 of 1/[$k\/2] job $k of 2/; s/\[1\/1\] job 1 /[$k\/2] job $k /" | tee -a "$LOG"; r=${PIPESTATUS[0]}
    [[ "$r" == 0 ]] && break
    tail -n 60 "$LOG" | grep -qE 'IEM.*429|\b429\b' && { say "job $k: a 429 in the log, not retried"; return "$r"; }
    say "job $k attempt $attempt of 3 failed (rc=$r)"; [[ "$attempt" -lt 3 ]] && sleep 600
  done
  [[ "$r" == 0 ]] || return "$r"
  node benchmarks/surge/rain-match.mjs "$site" S5 S4 2>&1 | tee -a "$LOG" || { say "job $k FAILED: its rain is not S4's, the run does not count"; return 5; }
}
one 1 NJ-1348--1856 40.444/-74.220; r1=$?
one 2 NJ-1348--1857 40.457/-74.250; r2=$?
rc=$(( r1 > r2 ? r1 : r2 ))
exit "$rc"
