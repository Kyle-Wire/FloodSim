# EXP-2026-713 native storage books (diagnostic only, not part of FloodSim)
EPA SWMM 5.2.4 from vendor/swmm/src/solver, copied to a scratch folder, `instrument.patch` applied (records each
conduit's end areas and each junction's continuity volume), built with the driver:
    cp -r vendor/swmm/src/solver /tmp/s713/src && (cd /tmp/s713/src && patch -p0 < .../instrument.patch)   # or apply by hand
    node stages.mjs                       # writes /tmp/s713/stages.txt (tide per minute) and a3.inp
    cd /tmp/s713/src && gcc -O2 -w -D_FORTIFY_SOURCE=0 -I include -I . -o ../drv ../drv.c *.c -lm
    cd /tmp/s713 && ./drv a3.inp late off.csv ; ./drv a3.inp pre on.csv   # pre = stages set before swmm_start
Prints the first-step storage jump split by conduit type, hourly storage vs booked flows, and the junctions with the
largest per-node residual. unbooked-off.csv / unbooked-on.csv are its outputs for the chart.
