#!/usr/bin/env bash
# FloodSim/EXP-2026-143 item 3: the fixed order, first plan that qualifies is built (rule: experiments/proposed/EXP-2026-143-*.md).
# Every try runs (--dry) for the record; then the first qualifying one is built for real. rc 3 = no plan qualifies.
cd "$(dirname "$0")"
first=""
for ds in 3 5; do for up in 1000 1500 2000 2500 3000; do
  echo "== try up ${up} ds ${ds}"; node build143.mjs --up "$up" --ds "$ds" --dry; rc=$?
  if [ "$rc" = 0 ] && [ -z "$first" ]; then first="$up $ds"; fi
  if [ "$rc" != 0 ] && [ "$rc" != 3 ]; then echo "try up ${up} ds ${ds} crashed rc=${rc}"; exit "$rc"; fi
done; done
if [ -z "$first" ]; then echo "EXP-143: no plan qualifies"; exit 3; fi
set -- $first; echo "EXP-143: first qualifying plan up $1 ds $2; building"; node build143.mjs --up "$1" --ds "$2"
