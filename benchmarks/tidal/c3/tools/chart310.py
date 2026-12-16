import json, sys, os, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
D = sys.argv[1]; x = json.load(open(os.path.join(D, 'raw', 'edgemere-310.json'))); a = json.load(open(os.path.join(D, 'exp310-edgemere.json')))
n = x['nets']['ii']; dx = x['fine']['dx']; nm = [q['name'] for q in n['nodes']]; P = lambda q: (q['p'][0] * dx, -q['p'][1] * dx)
W = x['fine']['nx']; t = a['J225_tree']['ii']; up = set(t['upstream_of_J225']); path = [p['node'] for p in t['path']]
fig, ax = plt.subplots(figsize=(9, 7), dpi=110)
for p in n['pipes']:
    A, B = P(n['nodes'][p['from']]), P(n['nodes'][p['to']]); on = nm[p['from']] in up or nm[p['from']] in path
    ax.plot([A[0], B[0]], [A[1], B[1]], color='#1f5fbf' if on else '#c8c8c8', lw=2.2 if nm[p['from']] in path else (1.2 if on else 0.6), zorder=2 if on else 1)
for k in ('J331', 'J341', 'J17', 'J225'):
    q = n['nodes'][nm.index(k)]; X, Y = P(q); ax.plot(X, Y, 'ks', ms=5, zorder=5); ax.annotate({'J331': 'J331 (ROC-651)', 'J341': 'J341 (ROC-670)', 'J17': 'J17 (ROC-532 dropped)', 'J225': 'J225'}[k], (X, Y), xytext=(5, 5), textcoords='offset points', fontsize=8)
sx, sy = x['sensorCell'][0] * dx, -x['sensorCell'][1] * dx
ax.plot(sx, sy, '*', color='#111', ms=13, zorder=6, label='Beach 35 St sensor (position only)'); ax.add_patch(plt.Circle((sx, sy), 100, fill=False, ls='--', color='#555'))
for g in a['flagged']['ii']:
    k = g['fineCell']; X, Y = (k % W + 0.5) * dx, -((k // W) + 0.5) * dx
    ax.plot(X, Y, 'o', ms=4 + 6 * min(g['drop_m'], 1.0), color='#d62728' if g['real'] else '#ff9f1c', mec='k', mew=0.4, zorder=4)
ax.plot([], [], 'o', color='#d62728', label='real (DEP) grate >0.3 m below its node ground'); ax.plot([], [], 'o', color='#ff9f1c', label='grateless gutter point >0.3 m below (moved by gutterDrop)')
ax.plot([], [], color='#1f5fbf', lw=2.2, label='J225 -> J240 -> J330 -> J331 -> O331X and its upstream tree')
ax.set_aspect('equal'); ax.set_xlabel('m east (box origin)'); ax.set_ylabel('m north (box top = 0)'); ax.legend(fontsize=7, loc='lower left')
ax.set_title('EXP-2026-310 edgemere build (ii) CR + outfallCity + outfallReach 75: J225 tree and flagged grates\nmodelled network, build only (no solver); FloodSim acc8025 + hooks; DEM 3DEP, inlets NYC DEP (research use)', fontsize=9)
fig.tight_layout(); fig.savefig(os.path.join(D, 'exp310-j225-tree.png'))
