#!/usr/bin/env bash
# EXP-2026-417 A1 (coordinator cmsg_013HE6sc1CeGVyUp17zsv9Um87NRMMbZj1xH9YPydoCZxY, cap 1.8 GPU h): Westport S7E0
# (stageEdge off, run FLOOD-VDSANDYM-20261216-0005) then S7E (stageEdge on, -0002), one commit (PR 93 + 296bcd9 wiring).
# Each job waits its own turn in the one GPU queue (CHI c8bfff4 wait_for_gpu.sh, SPARC_EXP + SPARC_RUN_ID), each is cut
# at 0.85 h wall so the pair stays under 1.8 GPU h. Checks after each: rain matches the saved S7, no river inflow entry,
# no "Land cover unavailable"/missing rain frames. Heartbeat every 20 min; ALL_DONE / FAILED closes the log.
#   powershell Start-Process detached: bash benchmarks/surge/run-exp417.sh
set -uo pipefail
FS="$(cd "$(dirname "$0")/../.." && pwd)"; CHI="${CHI:-/c/Users/kylew/Desktop/CHI-exp417}"
LOGS="${SPARC_LIVE_LOGS:-/c/Users/kylew/sparc-live/logs}"; LOG="$LOGS/Flood--FLOOD-VDSANDYM-20261216-0005.log"
export SPARC_EXP=FloodSim/EXP-2026-417 SPARC_LIVE_LOG="$LOG"
export FLOODSIM_OSM_DIR="${FLOODSIM_OSM_DIR:-C:/Users/kylew/sparc-data/osm}"
SITE=CT-1371--1835; LL=41.147/-73.365
PROJ="${FLOODSIM_PROJECTS:-$HOME/Documents/FloodSim Projects}"
JOBS=("S7E0 FLOOD-VDSANDYM-20261216-0005 off" "S7E FLOOD-VDSANDYM-20261216-0006 on")
RUNS() { python -X utf8 "$CHI/tools/os/runs.py" "$@" --by "storm surge EXP-417 runner" 2>&1 | tee -a "$LOG"; }
say() { echo "$(date -u +%FT%TZ)  $*" | tee -a "$LOG"; }
rc=9; hb=; cur=
finish() { [[ -n "$hb" ]] && kill "$hb" 2>/dev/null
  [[ -n "$cur" && "$rc" != 0 ]] && RUNS update "$cur" --status failed --notes "launcher rc=$rc" >/dev/null
  if [[ "$rc" == 0 ]]; then say "ALL_DONE"; echo "ALL_DONE rc=0" >> "$LOG"; else say "FAILED rc=$rc"; echo "ALL_DONE rc=$rc FAILED" >> "$LOG"; fi; }
trap finish EXIT
trap 'rc=143; exit 143' TERM INT HUP
cd "$FS"
( while sleep 1200; do echo "$(date -u +%FT%TZ)  heartbeat: EXP-2026-417 launcher pid $$ alive" >> "$LOG"; done ) & hb=$!
say "EXP-2026-417 A1: S7E0 (stageEdge off) then S7E (on), FloodSim $(git rev-parse --short HEAD), pid $$"
k=0
for j in "${JOBS[@]}"; do
  read -r V RID SE <<< "$j"; k=$((k + 1)); P="Surge $SITE $V"; cur=$RID
  export SPARC_RUN_ID="$RID"
  say "job $k of 2: $P (stageEdge $SE), run $RID: waiting for the GPU"
  RUNS update "$RID" --status queued >/dev/null
  bash "$CHI/tools/gate2/wait_for_gpu.sh" 12 2>&1 | tee -a "$LOG"; g=${PIPESTATUS[0]}
  [[ "$g" == 0 ]] || { say "job $k FAILED: GPU gate rc=$g"; rc=2; exit 2; }
  RUNS update "$RID" --status running >/dev/null
  node benchmarks/surge/daily-list.mjs "$LL" 2>&1 | tee -a "$LOG"; [[ "${PIPESTATUS[0]}" == 0 ]] || { say "job $k FAILED: no daily rain list"; rc=3; exit 3; }
  mark=$(wc -l < "$LOG"); t0=$(date +%s)
  say "[$k/2] job $k START $P"
  timeout -s INT 3060 node benchmarks/surge/run.mjs "$P" 2>&1 | sed -u "s/ALL_DONE/queue done/; s/^rc=/queue rc=/; s/\[1\/1\] job 1 of 1/[$k\/2] job $k of 2/; s/\[1\/1\] job 1 /[$k\/2] job $k /" | tee -a "$LOG"; r=${PIPESTATUS[0]}
  say "[$k/2] job $k ended rc=$r after $(( $(date +%s) - t0 )) s wall"
  [[ "$r" == 0 ]] || { say "job $k FAILED (rc=$r; 124/130 = cut at 0.85 h)"; rc=4; exit 4; }
  node benchmarks/surge/rain-match.mjs "$SITE" "$V" S7 2>&1 | tee -a "$LOG"; [[ "${PIPESTATUS[0]}" == 0 ]] || { say "job $k FAILED: rain is not the saved S7's"; rc=5; exit 5; }
  RUN=$(ls "$PROJ/$P/runs" | grep -v '^_' | sort | tail -1)
  python -X utf8 - "$PROJ/$P/runs/$RUN/summary.json" <<'EOF' 2>&1 | tee -a "$LOG"; inf=${PIPESTATUS[0]}
import json, sys
d = json.load(open(sys.argv[1], encoding='utf-8'))
n, b = len(d.get('inflow') or []), (d.get('books') or {}).get('inflow') or 0
t = d.get('tide') or {}
print(f"  like-for-like: inflow entries {n}, books.inflow {b}; edge peak {t.get('peak')} m on {t.get('edgeCells')} cells; stageEdge {t.get('stageEdge', False)} stageHead {t.get('stageHead', False)}")
sys.exit(1 if n or b > 0 else 0)
EOF
  if tail -n +"$mark" "$LOG" | grep -qiE 'Land cover unavailable|missing (rain |radar |mrms )?frames?|frames? missing'; then say "job $k: 'Land cover unavailable' or missing rain frames"; rc=7; exit 7; fi
  [[ "$inf" == 0 ]] || { say "job $k FLAG: river inflow present, not like-for-like"; rc=6; exit 6; }
  RUNS update "$RID" --status completed --artifact "$PROJ/$P/runs/$RUN:EXPERIMENTAL" >/dev/null
  say "[$k/2] job $k done, checks passed: $P runs/$RUN"
done
cur=; rc=0; exit 0
