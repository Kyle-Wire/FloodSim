"""Gauge water level, observed vs regional surge model runs (EXP-2026-416 and on).
  python benchmarks/surge/regional/chart_gauges.py <out.png> <title> <id,id,...> <run.json>[:label] ...
Observed (CO-OPS 6-min, NAVD88) in black; each model run = surge + predicted tide + background. Units m and ft.
"""
import sys, json, datetime as dt
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt, matplotlib.dates as md

out, title, ids = sys.argv[1], sys.argv[2], sys.argv[3].split(',')
runs = []
for a in sys.argv[4:]:
    p, _, lab = a.partition(':'); d = json.load(open(p)); runs.append((lab or d['summary']['tag'], d))
S = runs[0][1]['summary']
P = lambda s: dt.datetime.fromisoformat(s.replace('Z', '+00:00').replace(' ', 'T') + ('' if ('Z' in s or '+' in s) else '+00:00'))
cols = ['#1f6fd1', '#d1801f', '#7a7a7a', '#2a9d5c', '#b03aa0']
n = len(ids); nc = 2 if n > 1 else 1; nr = (n + nc - 1) // nc
fig, axs = plt.subplots(nr, nc, figsize=(7.2 * nc, 3.1 * nr), squeeze=False)
for ax, gid in zip(axs.flat, ids):
    g0 = runs[0][1]['gauges'].get(gid)
    if not g0: ax.set_visible(False); continue
    s = g0['series']; ot = [P(t) for t in s['obs_t']]
    w0 = P(s['t'][0]) + dt.timedelta(days=1.5)
    ax.plot([t for t, v in zip(ot, s['obs']) if v is not None and t >= w0], [v for t, v in zip(ot, s['obs']) if v is not None and t >= w0], color='black', lw=1.6, label='observed (CO-OPS)')
    for (lab, d), c in zip(runs, cols):
        g = d['gauges'][gid]; mt = [P(t) for t in g['series']['t']]
        ax.plot([t for t in mt if t >= w0], [v for t, v in zip(mt, g['series']['model']) if t >= w0], color=c, lw=1.2, label=f"{lab}: peak miss {g['miss']:+.2f} m")
    ax.set_title(f"{g0['name']} ({gid}){'' if g0['obs_complete'] else '  - gauge record incomplete at peak'}", fontsize=10)
    ax.set_ylabel('water level, m NAVD88'); ax.grid(alpha=0.3); ax.legend(fontsize=7.5, loc='upper left')
    ax.xaxis.set_major_formatter(md.DateFormatter('%d %b\n%H UTC')); ax.tick_params(labelsize=8)
    sec = ax.secondary_yaxis('right', functions=(lambda m: m / 0.3048, lambda f: f * 0.3048)); sec.set_ylabel('ft', fontsize=8); sec.tick_params(labelsize=8)
for ax in list(axs.flat)[n:]: ax.set_visible(False)
fig.suptitle(f"{title}\nModelled (our regional surge solve, 1/96 deg, {S['grid']['nx']}x{S['grid']['ny']} cells) vs observed. "
             f"Bed: NOAA STOFS-3D-Atl mesh. Winds: HURDAT2 vortex / ERA5 (Copernicus C3S). FloodSim branch claude/project-thread-5oirry", fontsize=9)
fig.tight_layout(); fig.savefig(out, dpi=130)
print(out)
