# EXP-2026-312 chart: SWMM-alone books on build B (EXP-305 A3 set-up), raw vs fully corrected, R / S / H.
import json, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt, sys
d = json.load(open(sys.argv[1])); runs = {r['mode']: r['books'] for r in d['runs']}
lab = {'R': 'As A3\n(stage set after start)', 'S': 'startStage\n(stage set before start)', 'H': 'startStage + app\'s\ngated-outlet rule'}
fig, ax = plt.subplots(figsize=(8, 4.6)); x = range(3); w = 0.36
raw = [runs[m]['errorPct'] for m in 'RSH']; full = [runs[m]['fullyCorrectedPct'] for m in 'RSH']
b1 = ax.bar([i - w/2 for i in x], raw, w, color='#9aa5b1', label='SWMM raw continuity')
b2 = ax.bar([i + w/2 for i in x], full, w, color='#2f6fb0', label='fully corrected (shaft + outlet half)')
ax.axhspan(-1, 1, color='#3a9a5b', alpha=0.15, label='pass band ±1 % (fixed before the run)')
for b, v in list(zip(b1, raw)) + list(zip(b2, full)): ax.text(b.get_x() + b.get_width()/2, v + (1.2 if v >= 0 else -2.6), f'{v:+.2f} %', ha='center', fontsize=9)
ax.axhline(0, color='k', lw=0.6); ax.set_xticks(list(x)); ax.set_xticklabels([lab[m] for m in 'RSH']); ax.set_ylabel('continuity error, % (negative = water lost)')
ax.set_ylim(-46, 16); ax.legend(loc='lower right', fontsize=8, frameon=False)
ax.set_title('EXP-312: Beach 35 St drain network alone, 19 Apr 2026 tide (Inwood 01311850)\nstartStage fixes 97 % of the gap; -1.3 to -1.5 % left, just outside the line', fontsize=10)
fig.text(0.01, 0.01, 'Modelled (EPA SWMM 5.2.4 in FloodSim, build B fe923cc1, 36 tide outfalls, 12 h). FloodSim branch claude/project-thread-gx33xv. Not a flood depth.', fontsize=7, color='#555')
fig.tight_layout(rect=(0, 0.03, 1, 1)); fig.savefig(sys.argv[2], dpi=150)
