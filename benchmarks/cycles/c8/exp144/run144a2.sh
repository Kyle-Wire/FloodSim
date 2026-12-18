#!/usr/bin/env bash
# FloodSim/EXP-2026-144 A2 (CPU only, no solver): Pennypack's area grown 100 m, then 200 m, before the ring is traced; the first
# that passes item 4 + the A2 freeboard check is built (project "RT-3 01467048 A area g<grow>"). Switch-off
# first: RT_AREA_GROW unset = the A1 plan. Log: run144-log-a2.txt here. No measured level is printed.
cd "$(dirname "$0")"
exec > >(tee "run144-log-a2.txt") 2>&1
RUN_TAG=s146 node build144.mjs --site 01467048 --dry > /dev/null 2>&1
node -e 'const fs=require("fs"),[a,b]=process.argv.slice(1).map(f=>JSON.parse(fs.readFileSync(f,"utf8")));const ok=a.boxCells===b.boxCells&&a.area.ringLow===b.area.ringLow&&a.area.reachCells===b.area.reachCells;console.log(`${ok?"PASS":"FAIL"}  switch-off: grow unset = A1 plan (${b.boxCells} = ${a.boxCells} cells)`);process.exit(ok?0:4)' build144-01467048-a1.json build144-01467048-s146.json || { echo "A2 switch-off FAILED"; exit 4; }
for g in 100 200; do echo "== Pennypack grow ${g} m"; RUN_TAG=a2 node build144.mjs --site 01467048 --grow $g --dry; rc=$?; echo "rc grow ${g} = ${rc}"
  if [ $rc = 0 ]; then RUN_TAG=a2 node build144.mjs --site 01467048 --grow $g; echo "built grow ${g}: rc $?"; break; fi; done
echo ALL_DONE
