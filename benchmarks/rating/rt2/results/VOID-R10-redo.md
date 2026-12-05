# Revision 10 redo: first runs kept as void

Revision 10 closes the whole grid side a river enters by, in a steady-flow test. Under the old app, the edge was closed
only across the channel, and water spread along the edge past that span and left the domain there.

R10-redo.json lists every filed run whose top-step run has a wet cell (max depth over 5 cm) on the entry-side edge
outside the old closed span, with the counts. Those 12 sites are rerun once, after the queue and the retries, under
the same rules and gated on Overpass like the retries.

Each first run's result files are kept in void/ as <id>.run-<run>.*.json, and the run folders are kept. Each project's
old checkpoint is moved aside as runs/_checkpoint.void-R10-<run>, so the rerun starts fresh.

No level has been read.
