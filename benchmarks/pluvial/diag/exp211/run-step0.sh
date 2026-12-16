#!/usr/bin/env bash
# EXP-2026-211 step 0: 600 s probes (CPU). w-T070 checks (a)-(c); w-T0 against w-free checks (d); l-T070 the Linden arm.
export PATH="/usr/bin:/mingw64/bin:/c/Program Files/nodejs:/c/Python314:$PATH"
cd /c/Users/kylew/FloodSim-pond3 || exit 1
D=benchmarks/pluvial/diag/exp211; O=$D/step0; P="C:/Users/kylew/Documents/FloodSim Projects"; END=${END:-600}
W="$P/PLUV-BK-wallabout-st-throop-ave-1-2025-10-30/runs/2026-12-10_111430_2025-10-30-Existing-conditions"
LI="$P/PLUV-Q-whitestone-expressway-lind-2025-10-30/runs/2026-12-10_172544_2025-10-30-Existing-conditions"
env INLETS=real H_IN=9.13 TRUNK=0.70 node $D/exp211-coupled.mjs "$W" $O/w-T070.json $END > $O/w-T070.log 2>&1 &
env INLETS=real H_IN=9.13 TRUNK=0 node $D/exp211-coupled.mjs "$W" $O/w-T0.json $END > $O/w-T0.log 2>&1 &
env INLETS=real H_IN=9.13 node $D/exp211-coupled.mjs "$W" $O/w-free.json $END > $O/w-free.log 2>&1 &
env INLETS=real H_IN=4.69 STIDE=1 TRUNK=0.70 node $D/exp211-coupled.mjs "$LI" $O/l-T070.json $END > $O/l-T070.log 2>&1 &
wait; echo step0 done
