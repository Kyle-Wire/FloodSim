# Run 1 is void (tool fault)

The results below came from run 1, built before Revision 4. In that build the domain ring crossed itself at 37 of the
38 projects, so the river drained into the ring's holes near the inflow. They are void as a tool fault and are not
scored. They stay in git as a record.

- 10140700.json, 10140700.rt1.json: setup invalid (no water at the gauge at the top step)
- 04125460.json, 04125460.rt1.json: setup invalid (no flow across the gauge section). c6c14d6 was committed before the
  crossings file. Its levels have not been read.
- 06836500: job 3 was aborted, so there is no result.

Revision 4 (c912c2d) rebuilds all 38 projects and reruns them. Each run 2 result replaces the run 1 file of the same
name. The run 1 versions stay in this file's history (commits 3070e2d and c6c14d6).
