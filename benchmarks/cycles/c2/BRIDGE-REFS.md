# Bridge references read for cycle 2 (8 Dec 2026, Kyle's link)

Only sources opened are cited.

- **HEC-RAS 6.3 1D Technical Reference, "Modeling bridge and culvert crossings" (dam-break chapter).** It covers whether
  to include a structure (include it if it causes backwater; if unsure, model it). It also covers instability when the
  water hits the low chord, and rating curves that must extend past every expected stage, because extrapolating from the
  last two points destabilizes runs. It has no coefficients, section spacing or scour.
  https://www.hec.usace.army.mil/confluence/rasdocs/ras1dtechref/6.3/performing-a-dam-break-study-with-hec-ras/modeling-bridge-and-culvert-crossings
- **TxDOT Hydraulic Design Manual ch. 9, Table 9-1:** contraction / expansion loss coefficients are 0.1 / 0.3 for a
  gradual transition, 0.3 / 0.5 for a typical bridge and 0.6 / 0.8 for a severe one.
  https://www.txdot.gov/manuals/des/hyd/chapter-9--bridges/section-4--hydraulics-of-bridge-openings/water-surface-profile-calculations.html
- **Kleinschmidt RAS note:** 0.3 / 0.5 at the bridge sections (2, 3, 4), and the 0.1 / 0.3 defaults elsewhere.
  https://kleinschmidtgroup.com/ras-post/coefficients-of-contraction-expansion-at-bridges

## What this means for cycle 2
- These losses raise the water **above** a bridge. At 8 of the 9 DEV bridge sites, the gauge reads from cells **below**
  the bridge (B1 step 1), and those sites already read high. More loss would not bring them down; this is c1's H3. F3
  (form loss K 0.05) stays off in fast loop 1, and no new loss switch is added.
- The coefficients multiply the change in velocity head between sections, while F3's K multiplies the velocity head at
  the deck. A 2D model already resolves part of the contraction, so the numbers can't be carried over directly.
- The low-chord warning matters only for runs above the deck. RT steps top out near Q2, and no DEV bridge was
  pressurized in the RT-3 runs; that is worth a check if a later cycle runs larger floods.
- Bridge scour (G2) has no backing in these pages. HEC-18 (FHWA) is the source for scour depths; it was not read in full
  here, so k = 0.5 stays a fast-loop guess.
