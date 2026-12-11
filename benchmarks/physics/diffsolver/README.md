# Differentiable-solver sandbox: backprop through a river solver

Built 10 Dec 2026 (Kyle chose it). `reach.py` (JAX): a steady 1-D standard-step solver that JAX can differentiate, a
made-up 2 km reach with a riffle and a pool, and two fits to gauge water levels: **knobs** (one bed offset + Manning n,
the way the fast loop tunes switches) and **gradient** (every cell's bed + n, Adam on the gradient, smoothness penalty).
Pass rules are in the docstring; case 2's was added after case 1 failed, before case 2 ran.

| Case | Bed error in gauged reach: start / knobs / gradient | Held-out gauge miss, all flows: knobs / gradient | Verdict |
|---|---|---|---|
| 1: 3 gauges, 4 flows | 0.98 / 0.42 / 0.36 m | 5 / 11 cm | FAIL |
| 2: + water-surface profile every 100 m (SWOT-like, 10 cm noise) | 0.98 / 0.42 / 0.31 m | 5 / 9 cm | FAIL |

What it says:
- The gradients work: the fit finds where the pool is and gets the bed closer than the knobs, more so with a profile.
- But two knobs already explain the gauge levels here (held-out miss 5 cm), and the shape fit gives some of that back
  between gauges. Bed shape between gauges is weakly visible in water levels; the smoothness penalty also flattens the
  riffle and pool.
- So the value of this method is where the knobs **can't** fit: a site that stays ~1 m high whatever the offset and n,
  like NY in cycle 2. Next case (protocol first): a local control just below a gauge that no offset reproduces, with
  the penalty weight chosen by holding out one gauge, not by the answer.

Runs in about a minute on CPU (`python3 reach.py`, then `python3 chart.py out.png`).
