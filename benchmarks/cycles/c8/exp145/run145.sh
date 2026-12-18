#!/usr/bin/env bash
# FloodSim/EXP-2026-145 items 3-4 (CPU only, no solver; rule experiments/proposed/EXP-2026-145-*.md). Switch-off: the three
# EXP-2026-144 A1 area plans again with RT_AREA_OUTFALL unset (dry), compared with their filed -a1 plans (cells, ringLow,
# reach); EXP-144's own switch-off (RT_AREA unset) for the three; rating tests + npm test. Then the one Red Clay plan with
# --outfall; built if it qualifies. Log: run145-log.txt here. No measured level is printed.
cd "$(dirname "$0")/../exp144" || exit 9
exec > >(tee "../exp145/run145-log${RUN_TAG:+-$RUN_TAG}.txt") 2>&1
rc_all=0
for s in 01467048 01410784 01480015; do
  echo "== switch-off (RT_AREA_OUTFALL unset) ${s}"
  RUN_TAG=s145 node build144.mjs --site "$s" --dry > /dev/null 2>&1
  node -e '
    const fs = require("fs"), [a, b] = process.argv.slice(1).map(f => JSON.parse(fs.readFileSync(f, "utf8")));
    const keys = [["boxCells", x => x.boxCells], ["totalH", x => x.totalH], ["ringLow", x => x.area?.ringLow], ["ringLowBehind", x => x.area?.ringLowBehind], ["reachCells", x => x.area?.reachCells], ["padLimitedM", x => x.area?.padLimitedM]];
    let ok = !b.area?.outfall; for (const [k, f] of keys) { const same = f(a) === f(b); ok &&= same; console.log(`${same ? "PASS" : "FAIL"}  ${k} ${f(b)} = filed ${f(a)}`); }
    console.log(`${!b.area?.outfall ? "PASS" : "FAIL"}  no outfall block with RT_AREA_OUTFALL unset`); process.exit(ok ? 0 : 4);' "build144-${s}-a1.json" "build144-${s}-s145.json" || rc_all=4
  echo "== switch-off (RT_AREA unset) ${s}"; node build144.mjs --site "$s" --off || rc_all=4
done
( cd ../../../.. && node tests/run-rating-tests.mjs | tail -1 && npm test 2>&1 | tail -3 )
if [ "$rc_all" != 0 ]; then echo "EXP-145: switch-off FAILED; plan not run"; exit 4; fi
echo "== Red Clay outfall plan"; RUN_TAG=e145 node build144.mjs --site 01480015 --outfall; rc=$?; echo "rc 01480015 = ${rc}"
cp build144-01480015-outfall-e145.json ../exp145/ 2>/dev/null
echo ALL_DONE
