#!/bin/bash
LOG=/c/Users/kylew/sparc-live/logs/Flood--ponding-exp205-206.log
WT=/c/Users/kylew/FloodSim-ponding2; D=$WT/benchmarks/pluvial/diag/exp205; PD="C:/Users/kylew/Documents/FloodSim Projects"
export CACHES="C:/Users/kylew/FloodSim/.cache;C:/Users/kylew/FloodSim-pluvial/.cache;C:/Users/kylew/FloodSim-tidal/.cache;C:/Users/kylew/FloodSim-compound/.cache;C:/Users/kylew/FloodSim-coastal/.cache"
cd /c/Users/kylew/FloodSim || exit 1
echo "$(date -u +%FT%TZ) EXP-2026-205/206 street ponding cycle 2 (CPU only)" >> $LOG
echo "job 1 of 2: EXP-205 grates in water count, 39 runs" >> $LOG; t0=$(date +%s)
mapfile -t R < <(cat $D/runs.txt | sed "s|^|$PD/|")
node $WT/benchmarks/pluvial/diag/exp205/exp205-grates.mjs $D/exp205.json "${R[@]}" 2>&1 | tee $D/exp205.txt | tee -a $LOG; rc=${PIPESTATUS[0]}
rm -f $D/exp205.json.nlcd.png
echo "job 1 done in $(( $(date +%s)-t0 )) s rc=$rc" >> $LOG
