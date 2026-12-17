#!/usr/bin/env bash
# EXP-314 follow-up: keep every E1 checkpoint as it appears (read-only copy; the run and its settings are untouched).
E=/c/Users/kylew/sparc-scratch/tidal-c4/exp314; m="/c/Users/kylew/Documents/FloodSim Projects/TIDE-hamilton-2024-11-15-E1/runs/_checkpoint"; last=""; n=0
for i in $(seq 1 2500); do
  if [ -s "$m/meta.json" ] && grep -q '"bytes"' "$m/meta.json"; then s=$(cat "$m/meta.json"); if [ "$s" != "$last" ]; then sleep 8; n=$((n+1)); cp -r "$m" "$E/ckE1-$n" && last=$s && echo "$(date -u +%FT%TZ) kept $n: $(head -c 60 "$m/meta.json")" >> "$E/keepck.log"; fi; fi
  grep -qE "\[2/2\] run done|FAILED|ALL_DONE" /c/Users/kylew/sparc-live/logs/Flood--FLOOD-NYC-20261216-0005.log && break; sleep 10; done
