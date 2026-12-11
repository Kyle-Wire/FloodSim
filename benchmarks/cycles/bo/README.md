# Bayesian optimization of fast-loop switch settings

Built 10 Dec 2026 (Kyle chose it). `bo.py suggest tried.json` proposes the next setting for one or two switches (for
example `steadyTest.channelN`, `designAri`, `bedFlight`) from the settings already scored; `bo.py sandbox` is the test.
GP (Matern 5/2, noise term for seed noise) + expected improvement, numpy only, written fresh.

Sandbox: 200 made-up response curves (bowls and ramps in 1-2 switches, 0.01 m seed noise). Pass rule in the docstring,
written before run 1: after 8 runs BO's pick is within 0.02 m of the true best in >= 80 % of curves, and an 8-run grid
does worse.

| Run | BO, 8 runs | Grid, 8 runs | Grid, 16 runs | Verdict |
|---|---|---|---|---|
| v1 (3 random starts), seed 5 | 75 % | 66 % | 77 % | DROP |
| v2 (spread start: centre + two quarter points; changed after v1), seed 5 | 86 % | 69 % | 80 % | KEEP |
| v2, fresh seed 6 (check of the change) | 82 % | 68 % | 74 % | KEEP |

Reading: 8 BO runs do what a 16-run grid does. On the GPU that halves a switch sweep. Made-up curves only; the first
real use is the next fast-loop knob.
