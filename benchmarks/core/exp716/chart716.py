# EXP-2026-716 chart: where startStage's last ~50 m3 sits (native SWMM 5.2.4 books, A3 build B, 12 h tide)
import re, sys, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
rows = [l.split() for l in open('S-a3.txt') if re.match(r'^\s?\d+\s+[+-]', l)]
h = [int(r[0]) + 0.5 for r in rows]; J = [float(r[5]) for r in rows]; E = [float(r[6]) for r in rows]
fig, (a, b) = plt.subplots(1, 2, figsize=(12, 4.6), gridspec_kw={'width_ratios': [1.6, 1]})
a.bar([x - 0.2 for x in h], J, 0.4, label='junctions (cancels over the tide: net +7.6)', color='#4a7bb7')
a.bar([x + 0.2 for x in h], E, 0.4, label='outfall ends of tide conduits (net +23.9)', color='#d08c2b')
a.axhline(0, color='k', lw=0.6); a.set_xlabel('hour of the 12 h run (high water at 6 h)'); a.set_ylabel('unbooked storage change, m³ per hour')
a.set_title('After the first step: hour by hour'); a.legend(fontsize=8, loc='lower left')
parts = [('first routing step\n(start state)', 41.0), ('outfall ends', 23.9), ('junctions, net', 7.6)]
b.bar([p[0] for p in parts], [p[1] for p in parts], color=['#b23a3a', '#d08c2b', '#4a7bb7'])
b.axhline(22.2, color='#d08c2b', ls='--', lw=1); b.text(1.45, 23.5, 'edge half already in\nfullyCorrectedPct (22.2)', fontsize=7)
for i, p in enumerate(parts): b.text(i, p[1] + 0.8, f'{p[1]:.1f}', ha='center', fontsize=9)
b.set_ylabel('m³ (+ = storage SWMM never booked)'); b.set_title('Raw gap 72.6 m³ (-2.12 %), split'); b.tick_params(axis='x', labelsize=8)
fig.suptitle('EXP-2026-716: tidal EXP-312 residual with startStage = SWMM start state, not the J115/J169/J202 manholes\n'
             'Modelled (SWMM 5.2.4 native, instrumented), edgemere build B, Inwood tide 18-19 Apr 2026, FloodSim 0dd24fb', fontsize=10)
fig.tight_layout(); fig.savefig(sys.argv[1] if len(sys.argv) > 1 else 'exp716.png', dpi=130)
