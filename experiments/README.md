# Experiments

The scientific record of this model's experiments, under `docs/standards/MODEL-DEV-STANDARD.md` in
climate-home-inspection (the SPARC Labs Universal Model Development & Experimentation Standard v1.0, rule 8).

- `REGISTRY.csv`: one row per experiment, append and update in place (status, results, compute). Never delete a row;
  a dropped idea is `rejected`, a stopped run is `stopped`, with the reason in `result`.
- `proposed/`, `active/`, `completed/`, `rejected/`: one file per experiment, `EXP-YYYY-NNN-<slug>.md`, moved with
  `git mv` as its status changes. The proposal text above the "Result" heading is never edited after the first run.
- `templates/EXP-SHORT.md` (T0-T3, five lines) and `templates/EXP-FULL.md` (T4 and up, or over ~2 GPU hours).

Status words: `proposed`, `approved`, `running`, `done`, `stopped`, `rejected`.

Heavy runs (GPU, or CPU over an hour on THE-COW): before launch, register and get approval on THE-COW with
`python tools/exp/exp.py propose|approve` in climate-home-inspection, then launch with `SPARC_EXP=<Repo>/<id>` set so
`tools/gate2/wait_for_gpu.sh` lets the job through, and a SPARC Live log. Afterwards `exp.py finish` and update the row
here. The coordinator approves up to about 2 GPU hours; above that, Kyle on a decision card.

Older experiments live where they were written (protocol files, FASTLOOP docs, validation folders). They are not
moved; STATUS.md links to them.
