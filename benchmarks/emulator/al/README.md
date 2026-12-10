# Active learning for the what-if emulator (item C)

`al.mjs`, 10 Dec 2026. Pool-based and retrospective on the backyard block: 81 plan runs are the pool, 40 random storms
the exam (124 CPU solver runs, re-run in the cloud; outputs not committed). Rule in the header, written before scoring
(sizes and seeds trimmed for CPU time before any score; AL retrains every 2 picks).

| Runs | Fixed plan | Random (median of 3) | Active learning (median of 3) |
|---|---|---|---|
| 16 | 0.83 cm | 0.84 cm | 0.73 cm |
| 24 | 0.85 cm | 0.74 cm | 0.77 cm |
| 32 | 0.81 cm | 0.77 cm | 0.77 cm |
| 40 | 0.78 cm | 0.74 cm | 0.73 cm |
| all 81 | 0.72 cm | | |

Verdict: **DROP**. AL at 40 matches all 81 runs (0.73 vs 0.72 cm) but does not beat random at 24 and 32.
Reading: this block is too easy to separate the methods: every choice lands within 0.13 cm (0.05 in) from 16 runs up.
The block saturates early. That does not mean a real lot needs only 16 runs: the score here is the median, while the
cascade's safety rule is the worst answer that gets through (24 runs let a 3.4 cm answer through in the 23 Nov sweep).
Next: the same test on PHL-POC-001's real-lot runs (where fixes move water 8 cm), scored on the cascade rules.
