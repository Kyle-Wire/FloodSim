#!/usr/bin/env bash
# FloodSim/EXP-2026-144 A3 (CPU only, no solver): switch-off (RT_AREA_HELD unset: Red Clay = its A1 plan; Pennypack g100 and
# Sicklerville unchanged), rating tests + npm test, then the one Red Clay plan with --held; built if it qualifies
# ("RT-3 01480015 A join tide area held"). Log: run144-log-a3.txt here. No measured level is printed.
cd "$(dirname "$0")"
exec > >(tee "run144-log-a3.txt") 2>&1
rc_all=0
cmp() { node -e 'const fs=require("fs"),[a,b]=process.argv.slice(1,3).map(f=>JSON.parse(fs.readFileSync(f,"utf8")));const ok=a.boxCells===b.boxCells&&a.totalH===b.totalH&&a.area?.ringLow===b.area?.ringLow&&a.area?.reachCells===b.area?.reachCells&&!b.area?.held;console.log(`${ok?"PASS":"FAIL"}  switch-off ${process.argv[3]}: ${b.boxCells} = ${a.boxCells} cells, ringLow ${b.area?.ringLow} = ${a.area?.ringLow}, no held block`);process.exit(ok?0:4)' "$1" "$2" "$3"; }
RUN_TAG=s147 node build144.mjs --site 01480015 --dry > /dev/null 2>&1; cmp build144-01480015-a1.json build144-01480015-s147.json "Red Clay" || rc_all=4
RUN_TAG=s147 node build144.mjs --site 01410784 --dry > /dev/null 2>&1; cmp build144-01410784-a1.json build144-01410784-s147.json "Sicklerville" || rc_all=4
RUN_TAG=s147 node build144.mjs --site 01467048 --grow 100 --dry > /dev/null 2>&1; cmp build144-01467048-g100-a2.json build144-01467048-g100-s147.json "Pennypack g100" || rc_all=4
( cd ../../../.. && node tests/run-rating-tests.mjs | tail -1 && npm test 2>&1 | tail -3 )
if [ "$rc_all" != 0 ]; then echo "A3: switch-off FAILED; plan not run"; exit 4; fi
echo "== Red Clay held-side plan"; RUN_TAG=a3 node build144.mjs --site 01480015 --held; echo "rc 01480015 = $?"
echo ALL_DONE
