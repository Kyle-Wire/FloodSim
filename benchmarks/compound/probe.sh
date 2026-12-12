#!/usr/bin/env bash
# Compound baseline probe on THE-COW (FASTLOOP.md A4/A5): the tidal thread's boxes on a rain-on-high-tide DEV day,
# three projects per box: R (rain only: tCoast off), T (tide only: histDry on), C (both). Builds, waits for the GPU
# (CHI wait_for_gpu.sh), runs one at a time, verifies, scores. Checkpointed: a project with a finished run is skipped.
# SPARC Live: Flood--compound-probe.log.
# Detached (Git Bash):  cd /c/Users/kylew/FloodSim-compound && nohup bash benchmarks/compound/probe.sh > /dev/null 2>&1 &
set -uo pipefail
FS="$(cd "$(dirname "$0")/../.." && pwd)"; CHI="${CHI:-/c/Users/kylew/Desktop/CHI-runner}"
LOGS="${SPARC_LIVE_LOGS:-/c/Users/kylew/sparc-live/logs}"; LOG="$LOGS/Flood--compound-probe.log"
BOXES="${BOXES:-hamilton,beach84,cityisland}"; DATE="${DATE:-2023-09-29}"
say() { echo "$(date -u +%FT%TZ)  $*" | tee -a "$LOG"; }
cd "$FS"; D=benchmarks/tidal/data
say "compound probe: FloodSim $(git rev-parse --short HEAD) on $(git rev-parse --abbrev-ref HEAD), boxes $BOXES, date $DATE, pid $$"
b() { node benchmarks/tidal/build.mjs --sensors $D/floodnet-sensors.csv --box "$BOXES" --dates "$DATE" --tag "$1" ${2:+--set "$2"} 2>&1 | tee -a "$LOG"; }
# downspout=100: the shared New York drain baseline (roofs to the sewer, benchmarks/pluvial/FASTLOOP.md A4.1)
# VARIANTS: space-separated "tag|inputs|verify blocks"; default = the baseline three (A5). A7: CS and TS add shoreOutfalls
VARIANTS="${VARIANTS:-C|downspout=100|rain,coast,drains R|tCoast=false,downspout=100|rain,drains T|histDry=true,downspout=100|coast,drains}"
Q=(); TAGS=(); IFS=, read -ra BB <<< "$BOXES"
for v in $VARIANTS; do IFS='|' read -r tag set want <<< "$v"; TAGS+=("$tag"); b "$tag" "$set"; for x in "${BB[@]}"; do Q+=("TIDE-$x-$DATE-$tag:$want"); done; done
TAGLIST="$(IFS=,; echo "${TAGS[*]}")"
for attempt in 1 2 3; do
  # SKIP_WAIT=1 skips the GPU wait, never the rule-8 approval (CHI GPU_GATE_ONLY, 12 Dec 2026; refused = exit 2, the guard below stops the run)
  if [[ "${SKIP_WAIT:-}" == 1 ]]; then GPU_GATE_ONLY=1 bash "$CHI/tools/gate2/wait_for_gpu.sh" 0 2>&1 | tee -a "$LOG"
  else bash "$CHI/tools/gate2/wait_for_gpu.sh" 48 2>&1 | tee -a "$LOG"; fi
  { g=$?; [[ "$g" == 0 ]] || { echo "$(date -u +%FT%TZ)  GPU gate refused or gave up (rc=$g): not starting (rule 8)" | tee -a "$LOG"; exit "$g"; }; }
  node benchmarks/compound/probe-run.mjs "${Q[@]}" 2>&1 | tee -a "$LOG"; rc=${PIPESTATUS[0]}
  [[ "$rc" == 0 ]] && break
  say "queue had failures (attempt $attempt of 3, rc=$rc); finished runs are kept, retrying in 5 min"; sleep 300
done
mkdir -p benchmarks/compound/results
python benchmarks/compound/probe_score.py --events $D/floodnet-events-slim.csv --sensors $D/floodnet-sensors.csv --date "$DATE" --tags "${SCORE_TAGS:-$TAGLIST}" --out "benchmarks/compound/results/probe-$(date -u +%Y%m%dT%H%MZ).json" 2>&1 | tee -a "$LOG"
if [[ "$rc" == 0 ]]; then say "ALL_DONE"; say "rc=0"; else say "FAILED after 3 attempts"; say "rc=1"; fi; exit "$rc"
