#!/usr/bin/env bash
# Cycle 1 rehearsal R1-R2 on THE-COW (REHEARSAL.md, CANDIDATE.md A4). Starts only after RT-3 has released the GPU:
# waits on CHI tools/gate2/wait_for_gpu.sh (flood RT-3 keeps priority), builds the 14 projects, then runs them one at a
# time. Logs to SPARC Live as Flood--c1-rehearsal.log. Run it detached: nohup bash run.sh > /dev/null 2>&1 &
#   bash benchmarks/cycles/c1/rehearse/run.sh [--build-only]
set -euo pipefail
FS="$(cd "$(dirname "$0")/../../../.." && pwd)"; CHI="${CHI:-}"
# the gated CHI checkout every FloodSim GPU runner uses (Desktop\CHI-runner, on main); Git Bash or WSL path
for d in /c /mnt/c; do [[ -z "$CHI" && -d "$d/Users/kylew/Desktop/CHI-runner" ]] && CHI="$d/Users/kylew/Desktop/CHI-runner"; done; CHI="${CHI:-$HOME/climate-home-inspection}"
LOG="${SPARC_LIVE_LOGS:-/mnt/c/Users/kylew/sparc-live/logs}/Flood--c1-rehearsal.log"; mkdir -p "$(dirname "$LOG")"
say() { echo "$(date -u +%FT%TZ)  $*" | tee -a "$LOG"; }
cd "$FS"
say "c1 rehearsal: FloodSim $(git rev-parse --short HEAD) on $(git rev-parse --abbrev-ref HEAD)"
SITES=(06709530 06730200); VARIANTS=(main cand cand-F1 cand-F2 cand-F3 cand-F6 cand-F7)
say "building ${#SITES[@]} sites x ${#VARIANTS[@]} variants (no GPU)"
for s in "${SITES[@]}"; do node benchmarks/cycles/c1/rehearse/build.mjs --site "$s" 2>&1 | tee -a "$LOG"; done
[[ "${1:-}" == "--build-only" ]] && { say "build only: done"; exit 0; }
# RT-3 alternates P2/P3 jobs and the GPU idles briefly at each hand-off, so GPU idle alone is not enough:
# wait for RT-3's DONE flag (or RT3_DONE path) AND no rt3.sh / run-dry.mjs process, then wait_for_gpu.sh.
RT3_DONE="${RT3_DONE:-}"; for d in /c /mnt/c; do [[ -z "$RT3_DONE" && -d "$d/Users" ]] && RT3_DONE="$d/Users/kylew/FloodSim-rt2/benchmarks/rating/rt3/DONE"; done  # Git Bash or WSL
say "waiting for RT-3 to finish ($RT3_DONE and no rt3 process)"
while [[ ! -f "$RT3_DONE" ]] || pgrep -f 'rt3\.sh|rt3/run-dry\.mjs' >/dev/null 2>&1 || \
      { command -v powershell.exe >/dev/null && powershell.exe -NoProfile -Command \
        "Get-CimInstance Win32_Process | Where-Object { \$_.Name -eq 'node.exe' -and \$_.CommandLine -match 'rt3' }" 2>/dev/null | grep -q .; }; do sleep 300; done
say "waiting for the GPU (RT-3 first)"; bash "$CHI/tools/gate2/wait_for_gpu.sh" 48 2>&1 | tee -a "$LOG"
Q=(); for s in "${SITES[@]}"; do for v in "${VARIANTS[@]}"; do Q+=("C1 $s $v"); done; done
node benchmarks/cycles/c1/rehearse/run-queue.mjs "${Q[@]}" 2>&1 | tee -a "$LOG"
say "rc=0"
