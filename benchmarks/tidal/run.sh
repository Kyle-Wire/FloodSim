#!/usr/bin/env bash
# Tidal fast loop on THE-COW (FASTLOOP.md amendment A1). Builds the projects, waits for the GPU (CHI wait_for_gpu.sh),
# runs them one at a time, scores. Checkpointed: a project with a finished run is skipped. SPARC Live: Flood--tidal-probe.log.
# Detached (Git Bash):  cd /c/Users/kylew/FloodSim-tidal && nohup bash benchmarks/tidal/run.sh > /dev/null 2>&1 &
#   BOXES="hamilton,beach84,cityisland" DATES="2024-11-15,2025-03-01" DRAIN=network TAG= bash benchmarks/tidal/run.sh
set -uo pipefail
FS="$(cd "$(dirname "$0")/../.." && pwd)"; CHI="${CHI:-/c/Users/kylew/Desktop/CHI-runner}"
LOGS="${SPARC_LIVE_LOGS:-/c/Users/kylew/sparc-live/logs}"; LOG="$LOGS/Flood--${LOGNAME_TIDAL:-tidal-probe}.log"
BOXES="${BOXES:-hamilton,beach84,cityisland}"; DATES="${DATES:-2024-11-15,2025-03-01}"; DRAIN="${DRAIN:-network}"; TAG="${TAG:-}"; [[ "$DRAIN" == none && -z "$TAG" ]] && TAG=S
say() { echo "$(date -u +%FT%TZ)  $*" | tee -a "$LOG"; }
cd "$FS"; D=benchmarks/tidal/data
say "tidal fast loop: FloodSim $(git rev-parse --short HEAD) on $(git rev-parse --abbrev-ref HEAD), boxes $BOXES, dates $DATES, drains $DRAIN, pid $$"
node benchmarks/tidal/build.mjs --sensors $D/floodnet-sensors.csv --box "$BOXES" --dates "$DATES" --drain "$DRAIN" ${TAG:+--tag "$TAG"} ${SET:+--set "$SET"} 2>&1 | tee -a "$LOG"
Q=(); IFS=, read -ra BB <<< "$BOXES"; IFS=, read -ra DD <<< "$DATES"
for d in "${DD[@]}"; do for b in "${BB[@]}"; do Q+=("TIDE-$b-$d${TAG:+-$TAG}"); done; done
# Core cycle 5 (EXP-305, 16 Dec 2026): a failed gauge fetch (NWIS 502) left a project with no storm that passed the gate
# and crashed on the GPU. Every queued project's storm is loaded first (headless, no run); any that cannot run stops here.
for t in 1 2 3; do node benchmarks/tidal/run.mjs --check "${Q[@]}" 2>&1 | tee -a "$LOG"; sc=${PIPESTATUS[0]}; [[ "$sc" == 0 ]] && break
  say "storm check failed (rc=$sc, try $t of 3): a data service may be down"; [[ "$t" == 3 ]] || sleep 600; done
[[ "$sc" == 0 ]] || { say "storm check failed 3 times: not passing the GPU gate"; say "rc=$sc"; exit "$sc"; }
for attempt in 1 2 3; do
  # SKIP_WAIT=1 skips the GPU wait, never the rule-8 approval (CHI GPU_GATE_ONLY, 12 Dec 2026; refused = exit 2, the guard below stops the run)
  if [[ "${SKIP_WAIT:-}" == 1 ]]; then GPU_GATE_ONLY=1 bash "$CHI/tools/gate2/wait_for_gpu.sh" 0 2>&1 | tee -a "$LOG"
  else bash "$CHI/tools/gate2/wait_for_gpu.sh" 48 2>&1 | tee -a "$LOG"; fi
  { g=$?; [[ "$g" == 0 ]] || { echo "$(date -u +%FT%TZ)  GPU gate refused or gave up (rc=$g): not starting (rule 8)" | tee -a "$LOG"; exit "$g"; }; }
  node benchmarks/tidal/run.mjs "${Q[@]}" 2>&1 | tee -a "$LOG"; rc=${PIPESTATUS[0]}
  [[ "$rc" == 0 ]] && break
  say "queue had failures (attempt $attempt of 3, rc=$rc); finished runs are kept, retrying in 5 min"; sleep 300
done
mkdir -p benchmarks/tidal/results
python benchmarks/tidal/score.py --events $D/floodnet-events-slim.csv --sensors $D/floodnet-sensors.csv ${TAG:+--tag "$TAG"} --out "benchmarks/tidal/results/$(date -u +%Y%m%dT%H%MZ)${TAG:+-$TAG}.json" 2>&1 | tee -a "$LOG"
if [[ "$rc" == 0 ]]; then say "ALL_DONE"; say "rc=0"; else say "FAILED after 3 attempts"; say "rc=1"; fi; exit "$rc"
