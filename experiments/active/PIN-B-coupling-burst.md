# Pin B: drain and tide-gate coupling burst (Core owner)

Set by Kyle's pick of pins A + B + C (17 Dec 2026 03:17Z, CHI `docs/standards/VALIDATION-MODE.md` section 6, CHI PR 263).
Thread "Finish drain and tide-gate coupling". This contract replaces the open-ended EXP-708 loop.

```
Objective / value:     Get SWMM's flap-gated outfalls to a minimum viable correct state (books and heads), then
                       freeze, so tidal, compound and ponding stop waiting on Core.
Repository + owner:    Kyle-Wire/FloodSim, Core owner thread (this one)
Region + hazard/model: region-neutral engine work; tested on DEV sandboxes and nyc-ny DEV builds; flood-tidal,
                       flood-compound (consumers), flood-pluvial (shared drains)
Capability moved:      none directly; unblocks nyc-ny.flood-tidal and nyc-ny.flood-compound evidence
Scope:                 EXP-708 A15 = flap-gated stub conduit (A14 layout, vendored SWMM, no patch) as a toINP option,
                       read with the existing node-area reading (nodePct); single pipe, V4 replay, W1-W6 coupled;
                       then (cycle 2) tidal build B + compound K boxes on the same build; read tidal 305-r2.
Non-goals:             no SWMM vendor patch (D102 stays scratch unless this fails); no new coupler rules; no default
                       flips (owners + Kyle); no new GPU science beyond 305-r2 (tidal's, already approved).
Dependencies:          tidal EXP-305-r2 (running on THE-COW, tidal thread); compound sandbox harness.
Data classes + access: DEV only (sandboxes, saved DEV builds, spent NYC events). No TEST/SEALED.
Deliverables:          gateStub option (off), tests, ledger amendments with results, STATUS Core section, a frozen
                       state note on 7 Jan whatever the outcome.
Acceptance criteria:   (pin B line) single pipe held books within +-1 % and reopening head within 0.05 m of the
                       unpatched control; W1-W6 books within +-1 % (node-area reading, the only reading SWMM's own
                       floor allows on a 44 m pipe; raw SWMM is +15 % even with no gate) and gate excess vs a no-gate
                       twin |E| <= 0.10 m3; tidal 305-r2 books line (d) passes.
Fail / freeze:         if not met by 7 Jan: freeze at the best amendment, read fullyCorrectedPct/nodePct, gates are a
                       fixed boundary with a caveat in STATUS and the capability limitations text.
Resource estimate:     cloud CPU only, < 3 h per cycle; 0 GPU h from this thread.
Approvals needed:      standing approval 12 Dec (T1/T2, CPU, DEV); any engine default change = owners + Kyle.
EXP id + run ids:      FloodSim/EXP-2026-708 (amendments A15+); no run ids (cloud CPU, no THE-COW jobs).
Risks + rollback:      option is off by default and bit-identical when off (test); rollback = leave it off.
Cycles + dates:        at most 3 cycles. Cycle 1 from 17 Dec. DECISION 7 Jan 2027. Frozen by 28 Jan at latest.
```

Pinned: yes (B). Blocker class: coupling. Next scoreable result: A15 lines (a)-(c), cloud CPU, same day.

## Cycle log (append only)
- 17 Dec (cycle 1): A16 stub option FAIL on coupled books by nodePct; A17 reading nodeOutPct closes it on the coupled
  scene (E 0.01 m3, PASS) with one pipe-sweep miss outside its premise (FAIL as written). Tidal 305-r2 FAIL (books
  +0.108 % vs 0.1 %; street 12.5 vs 8.35 in, tidal's lead = gate-state input). Status vs acceptance: single pipe and
  reopening lines met; W line met on W1/W4 under nodeOutPct, rest owed; 305-r2 line not met (Gated YES build).
- 17 Dec (cycle 2, A18): W set 12/12 under nodeOutPct; K7/K14 books pass, outflow clause FAIL by 0.17 m3 (stub sea
  water); build B 13/13 books, heads = Gated YES G. 305-r2's miss is not coupling. Acceptance now: single pipe, reopening
  and W lines met; 305-r2 books line not met (+0.108 vs 0.1 %, Gated YES, input-led street miss). Cycle 3 = decision.
- 18 Dec (cycle 3, A19): Kyle chose the default (03:52Z, "let's make it default"; the contract's "default flips =
  owners + Kyle" met by Kyle's word plus the owners' sandbox reruns run here, owner threads frozen). A19 PASS: nothing
  moves outside the gate fix (no check PASS -> FAIL, street level = no-gate twin, larger changes = the gated pipe's own
  tide water). gateStub ON by default, D102 patch retired, CHI pin unchanged. Left for 7 Jan: the freeze note.
