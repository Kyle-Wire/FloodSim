#!/usr/bin/env bash
# FloodSim/EXP-2026-144 items 3-4 (CPU only, no solver; rule experiments/proposed/EXP-2026-144-*.md). Switch-off for the three
# sites, then the three RT_AREA plans in the rule's order; each qualifying plan is built. Log: run144-log.txt beside this script.
cd "$(dirname "$0")"
exec > >(tee "run144-log${RUN_TAG:+-$RUN_TAG}.txt") 2>&1
rc_all=0
for s in 01467048 01410784 01480015; do echo "== switch-off ${s}"; node build144.mjs --site "$s" --off; rc=$?; [ "$rc" = 0 ] || rc_all=4; done
( cd ../../../.. && node tests/run-rating-tests.mjs | tail -1 && npm test 2>&1 | tail -3 )
if [ "$rc_all" != 0 ]; then echo "EXP-144: switch-off FAILED; plans not run"; exit 4; fi
for s in 01467048 01410784 01480015; do echo "== area plan ${s}"; node build144.mjs --site "$s"; rc=$?; echo "rc ${s} = ${rc}"; done
echo ALL_DONE
