# EXP-2026-513: Beach 35 St / Beach Channel Dr: is there a logged flood with real rain near high water?  (short proposal, T0)

Model / component: inputs only (FloodNet events, Inwood tide, MRMS gauge-corrected rain, JFK)   Owner: compound   Date: 12 Dec 2026   Status: Proposed
Champion: none   Candidate: none   Flood type: compound (H3 second box)   Bucket: DEV

1. **Question.** EXP-512 closed because both picked tides were dry. Has the Beach 35 St/Beach Channel Dr sensor logged any flood with ≥ 5 mm of rain within ±6 h of the Inwood high water? Without one, Beach 35 can test tide-through-drains (tidal's 305) but not rain + tide.
2. **Prediction.** Few: most of this sensor's floods are sunny-day tides. I expect 1-4 events with ≥ 5 mm, mostly nor'easters or autumn storms, and most with rain peaks away from high water.
3. **Test.** CPU, THE-COW: list every logged flood at this sensor (kb2e-tjy3 events, install to now). For each, give the Inwood high water (time, level), MRMS gauge-corrected rain at the sensor for ±6 h and for the A5.2 window (−12/+6 h), the peak rain hour vs high water, JFK as a cross-check, and the logged peak depth and onset. Rank the events by ±6 h rain.
4. **Pass line.** An event is usable for a rain + tide run if MRMS ±6 h ≥ 5 mm, the Inwood peak ≥ the 1.297 m onset, the sensor was live (no gap over 30 min in the window), and the event isn't already spent in a tidal or compound score. If one or more qualify, the first-ranked one goes into a new T3 proposal with tidal's tide-only twin on the same window. If none qualify, Beach 35 is tide-only for H3 and the second compound box search moves on.
5. **Cost.** CPU ~20-30 min, no GPU.

## A1 (12 Dec 2026 17:35Z, tidal's guard, sent to THE-COW before any rows were reported)
Before any per-sensor read, drop held-out days ±1 day: tidal TEST/SEALED 13 Jan 2024, 9 Mar 2024, 19-22 Sep 2024, 18 Oct 2024, 26 Jun 2025, 21-22 Aug 2025, 15 Jun 2026, 10-13 Aug 2026, 28 Sep 2026 (benchmarks/tidal/FASTLOOP.md), and compound held-out 26-27 Sep 2026. Filter by date first; report only the count dropped; rank what is left.

## A2 (12 Dec 2026 ~17:45Z, before any analysis): exposure disclosure and fuller guard
- Disclosure: before A1 reached THE-COW, the session there had seen four Beach 35 St flood rows (start, end, depth, duration). Two were on 9 Mar 2024, a tidal SEALED day: seen in a text search for position flags during EXP-509. One was on 12 Jan 2024, the day before a tidal TEST day, and one on 10 Jan 2024, outside the guard; both were seen while checking the event file for 513. It also saw that the file holds 77 rows for this sensor. None of these numbers was used in EXP-509 to 512, none was matched with rain or tide, and the depths are not repeated here. Treatment of the two held-out episodes at this sensor is tidal's call (suggested: mark Beach 35 St as seen for them and leave it out when they are scored).
- Guard widened: compound's own held-out days ±1 day are added (benchmarks/compound/FASTLOOP.md): TEST 14 Jul 2025, 20 May 2026, 3 Aug 2026, 23 Aug 2026; SEALED 31 Jul 2025, 18 Jul 2026, 7 Aug 2026, 12 Nov 2026. A1 left them out, which was my miss. The filter runs on dates alone before any depth, onset or rain is read.
- The 10 Jan 2024 event, if it qualifies, is listed and flagged "seen before analysis".

## A3 (12 Dec 2026 17:36Z): coordinator ruling
The two seen held-out episodes at Beach 35 St (9 Mar 2024; 12-13 Jan 2024) are now spent (DEV), and tidal drops them from its exam. They stay filtered out of this search. The date filter runs first in every search from now on.

## Result (append only, never edit the lines above)

### Result (12 Dec 2026 ~17:55Z, THE-COW via RC, CPU; sparc-scratch\compound-probe\exp513\ events.json, exp513-chart.png; no independent review)

77 logged floods since install (19 Dec 2023); the date filter (A1+A2) dropped 30 before any read; 47 left. 10 floods on 9 tides have MRMS ±6 h ≥ 5 mm with Inwood HW ≥ 1.297 m; none is already scored at this sensor (30 Oct 2025 is a pluvial DEV day scored at inland sensors only).

| Rank | Flood start (UTC) | Inwood HW | Rain ±6 h MRMS / JFK (mm) | −12/+6 h MRMS | Wettest hour vs HW | Logged peak |
|---|---|---|---|---|---|---|
| 1 | 30 Oct 2025 18:59 | 1.591 m 20:00 | 46.1 / 46.0 | 51.1 | 29.5 mm, hour before | 10.67 in |
| 2 | 13 Oct 2025 05:56 | 1.341 | 24.7 / 26.9 | 33.5 | 2.1 h before | 2.64 |
| 3 | 13 Sep 2026 14:09 | 1.338 | 20.5 / 17.5 | 20.5 | 0.8 h before | 0.94 |
| 4 | 18 Aug 2024 22:52 | 1.427 | 18.6 / 9.9 | 19.3 | 5.7 h after (edge hour; whole hours inside: 2.7 mm) | 5.04 |
| 5 | 13 Feb 2024 14:41 | 1.491 | 18.3 / 14.7 | 22.7 | 2.2 h before | 7.36 |
| 6 | 1 Apr 2025 01:55 | 1.402 | 16.3 / 15.8 | 16.3 | at HW | 3.43 |
| 7 | 12 Oct 2025 17:02 | 1.323 | 11.3 / 11.9 | 11.3 | 3 h after | 1.38 |
| 8-9 | 22 May 2025 20:22, 20:49 (one tide) | 1.356 | 10.1 / 5.3 | 21.4 | 2.8 h after | 1.34, 0.91 |
| 10 | 12 Apr 2024 02:09 | 1.448 | 6.2 / 3.6 | 6.5 | 5.3 h after | 5.75 |

10 Jan 2024 (seen before analysis) does not qualify (3.2 mm).

Pass line: the sensor-live item is only partly checked (open data holds readings during floods only; longest in-flood gap on 30 Oct 2 min, none > 30 min in any qualifying flood; full-window uptime needs the FloodNet raw feed, licence unchecked). So 30 Oct 2025 is the lead candidate, not yet confirmed.

Post-hoc lead (seen after the data, NOT a result): a line through the 27 dry floods (depth vs Inwood HW) gives 10.3 in for 30 Oct vs 10.67 logged, inside that line's ~0.5 in scatter despite 46 mm of rain; across the 10, logged minus line runs −1.1 to +1.2 in with no clear link to rain. If rain adds < ~1 in here, a run tests the tide path again, not rain + tide. Settled next by a physics forecast written before use (EXP-2026-514), not by this fit.

Side finding: src/mrms.js rejects MRMS hours stored as 8-bit PNG (40 of 836 hours here); one such hour would stop a historic-storm build. Passed to Core.
