# Cycle 2 triage inputs (collected during cycle 1; DEV data only, nothing scored)

These are leads, not findings. Each one needs a pass line written before it is scored.

- **Riverbed (BED3-A1, riverbed thread, 8 Dec; FloodSim branch claude/project-thread-dusjhu, benchmarks/rating/bed3/).**
  Carving the gauge's own measured channel barely moves the level:
  - CO 09143000: A −0.29 m, measured channel −0.33 m, BED-3 −0.36 m.
  - NY 04276842: A +1.57 m, measured channel +1.50 m, BED-3 +1.49 m.

  So the high bias at these sites is not the bed; roughness or structures are more likely. `CURVES.BED3` (learned
  from HYDRoSWOT; state-held-out depth error 21 %, against 32 % for BED-1) is off by default, in FloodSim PR 45 (draft).
- **Bridges (bridge check, FloodSim PR 46).**
  1. **Bug.** The gauge-alignment code in check-sites.mjs placed structures upstream at 18 of 23 sites, so the
     upstream/downstream-of-gauge labels in the RT site screens can't be trusted until PR 46's fix is in.
  2. **Lead, seen after looking at the data, so it needs a pass line first.** The 9 sites with a road bridge at or just
     above the gauge miss by a median of 1.07 m, against 0.52 m for the rest. All of those bridges are in OSM, and RT-3
     ran with bridge losses off. c1's F3 (formLoss K 0.05) is the first part of this.
  3. **Data.** OK 07326000 has a listed bridge 12 m below the gauge that is missing from OSM; add it as a structure.
- **RT-3 intermediate (DEV):** 20 of 23 sites read high; only the 3 steepest read low (rt3/RESULTS-intermediate.md).
- **c1 rehearsal:** Plum Creek reads +0.4 to +1.1 m and Boulder −0.17 to −0.34 m. Plum's reference is unstable: two
  measurements 0.1 m³/s apart differ by 0.55 m.
- **c1 F1b rerun (8 Dec): the hidden channel is a big lever.** Carving it to BED-1 bankfull W·D along the stem moved
  both Colorado rivers 0.8-1.0 m low (Plum +0.67 to −0.33, Boulder −0.24 to −1.01). Lead: size the hidden channel
  from the measured low-flow depth at the gauge (BED-3, HYDRoSWOT), and find out why BED3-A1's measured-channel carve
  moved levels only 4-7 cm. One possibility to check: a flattened versus an unflattened water surface.
