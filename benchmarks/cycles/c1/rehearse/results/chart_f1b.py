# Cycle 1 rehearsal: F1b rerun vs first rehearsal (numbers from keep-summary.json and keep-summary-f1b.json, THE-COW)
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
V = ['main', 'cand', 'cand−F1', 'cand−F2', 'cand−F3', 'cand−F4', 'cand−F6', 'cand−F7']
first = [0.293, 0.292, 0.291, 0.301, 0.294, 0.293, 0.279, 0.315]
f1b = [0.293, 0.989, 0.291, 0.580, 0.996, 0.989, 0.965, 0.989]
ink, mute, A, B = '#1f2328', '#6e7781', '#2f6fb3', '#c0562f'
fig, (a1, a2) = plt.subplots(1, 2, figsize=(12, 4.8), gridspec_kw={'width_ratios': [1.6, 1]})
x = range(len(V)); w = 0.38
a1.bar([i - w / 2 for i in x], first, w, color=A, label='first rehearsal (F1 = old flattened-surface carve)')
a1.bar([i + w / 2 for i in x], f1b, w, color=B, label='rerun with F1b (section carve along the stem)')
a1.axhline(0.293 + 0.05, color=mute, lw=1, ls='--'); a1.text(-0.45, 0.37, 'rule 1 limit: main + 0.05 m', ha='left', va='bottom', fontsize=8, color=mute)
for i, v in enumerate(f1b): a1.text(i + w / 2, v + 0.015, f'{v:.2f}', ha='center', fontsize=8, color=ink)
a1.set_xticks(list(x)); a1.set_xticklabels(V, fontsize=9); a1.set_ylabel('pooled median |error| (m)', color=ink)
a1.set_title('Keep rule: with F1b the candidate loses (0.99 vs 0.29 m)', fontsize=11, color=ink, loc='left')
a1.set_ylim(0, 1.3); a1.legend(frameon=False, fontsize=8, loc='upper left'); a1.text(1.0, -0.2, 'main and cand−F1 have no carve: same runs in both bars', transform=a1.transAxes, ha='right', fontsize=8, color=mute)
sites = ['Plum Creek\n06709530', 'Boulder Creek\n06730200']
rows = [('main', [0.67, -0.242], mute), ('cand with F1b', [-0.328, -1.006], B)]
for k, (lab, vals, c) in enumerate(rows):
    a2.bar([i + (k - 0.5) * 0.38 for i in range(2)], vals, 0.38, color=c, label=lab)
    for i, v in enumerate(vals): a2.text(i + (k - 0.5) * 0.38, v + (0.03 if v > 0 else -0.08), f'{v:+.2f}', ha='center', fontsize=8, color=ink)
a2.axhline(0, color=ink, lw=0.8); a2.set_xticks([0, 1]); a2.set_xticklabels(sites, fontsize=9)
a2.set_ylabel('mean error, model − measured (m)', color=ink); a2.set_title('F1b lowers both rivers ~0.8-1.0 m: overshoots', fontsize=11, color=ink, loc='left')
a2.set_ylim(-1.2, 0.9); a2.legend(frameon=False, fontsize=8, loc='upper right')
for a in (a1, a2):
    for s in ('top', 'right'): a.spines[s].set_visible(False)
    a.tick_params(colors=ink)
fig.text(0.01, 0.01, 'DEV sites (spent RT-1). Plum: 3-4 scored measurements; its reference is unstable (two measurements 0.1 m³/s apart differ by 0.55 m). R3 not run.', fontsize=8, color=mute)
fig.tight_layout(rect=(0, 0.04, 1, 1)); fig.savefig('c1_rehearsal_f1b.png', dpi=160, transparent=True)
