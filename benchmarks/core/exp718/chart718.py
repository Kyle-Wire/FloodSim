# Core cycle 9 chart: EXP-708 A10 held-tide books and EXP-718 gate-free control (modelled, SWMM 5.2.4 + scratch patch).
import json, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
w = [json.loads(l) for l in open('wedge718.jsonl')]
fig, ax = plt.subplots(1, 2, figsize=(12, 4.6), dpi=150)
lab = ['V1 1.3 m\nA9 (seen)', 'V2 2.0 m\nA9 (seen)', 'W1 1.6 m\nA10', 'W2 1.25 m\nA10', 'W3 rising\nA10', 'W4 K9 1.5 m\nA10']
val = [2.01, 2.0, 2.457, 2.41, 2.463, 2.446]; col = ['#9aa7b8'] * 2 + ['#c0504d'] * 4
ax[0].bar(range(6), val, color=col); ax[0].axhline(1, color='k', ls='--', lw=1); ax[0].text(5.4, 1.05, 'pass line 1 %', ha='right', fontsize=8)
for i, v in enumerate(val): ax[0].text(i, v + 0.05, f'+{v:.2f}', ha='center', fontsize=8)
ax[0].set_xticks(range(6)); ax[0].set_xticklabels(lab, fontsize=8); ax[0].set_ylabel('SWMM books error after shaft water (%)')
ax[0].set_title('Held tide over a shut gate (compound sandbox, modelled)\nA10 caps the gate end at the crown: the miss stays', fontsize=9)
ax[0].set_ylim(0, 3)
x = [r['askedM3'] for r in w]
ax[1].plot(x, [r['lossM3'] for r in w], 'o-', color='#c0504d', label='SWMM books loss (inflow - booked storage)')
ax[1].plot(x, [r['wedgeM3'] for r in w], 's--', color='#4f81bd', label='hand formula: level pool minus L(a1+a2)/2')
ax[1].axhline(0, color='k', lw=0.6); ax[1].axhline(0.37, color='#9aa7b8', ls=':', lw=1); ax[1].text(2, 0.40, 'held-tide leftover ~0.37 m³', fontsize=8, color='#555')
ax[1].set_xlabel('water put into the pipe (m³); pipe holds 12.4 m³ full'); ax[1].set_ylabel('m³')
ax[1].set_title('EXP-718: same 44 m x 0.6 m pipe, NO gate, dead end (modelled)\nSWMM misses by itself; sign follows the sloped-pool term', fontsize=9)
ax[1].legend(fontsize=8, loc='upper left')
fig.text(0.01, 0.01, 'Source: FloodSim benchmarks/core/exp708/a10, exp718 (16 Dec 2026). Vendored SWMM 5.2.4 (right); scratch patch A9/A10 (left). Inflow = V1 run\'s logged J0 inflow. Not observed data.', fontsize=7, color='#555')
plt.tight_layout(rect=(0, 0.04, 1, 1)); plt.savefig('/mnt/project-files/flood-core/10-exp708a10-exp718.png'); plt.savefig('10-exp708a10-exp718.png')
