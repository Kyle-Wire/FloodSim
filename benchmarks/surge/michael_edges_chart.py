"""Chart 16: Michael 2018 TEST half, three edge levels (EXP-2026-407, -408): gauge, nearest sensor, CORA-shaped gauge."""
import csv, json, os, statistics as S, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
H = os.path.dirname(os.path.abspath(__file__)); IN = 1 / 0.0254
A = {r['id']: r for r in csv.DictReader(open(os.path.join(H, 'residuals', 'michael-step1.csv')))}
C = {r['id']: r for r in csv.DictReader(open(os.path.join(H, 'residuals', 'michael-cora.csv')))}
grp = [('bay / harbor / river\n(counts toward a pass)', [i for i in A if A[i]['wave'] == 'False']), ('open coast, wave-flagged\n(scored apart)', [i for i in A if A[i]['wave'] == 'True'])]
fig, ax = plt.subplots(figsize=(10, 5.5), dpi=150); w = 0.26
for k, (lab, col, f) in enumerate((('NOAA tide gauge peak (what a report uses today)', '#3b6fb6', lambda i: A[i]['err_gauge']),
                                   ('nearest USGS storm sensor (~10 km away)', '#e08a00', lambda i: A[i]['err_sensor']),
                                   ('gauge + CORA reanalysis shape', '#7b3294', lambda i: C[i]['err_cora']))):
    v = [S.median(abs(float(f(i))) for i in g) * IN for _, g in grp]; lean = [S.median(float(f(i)) for i in g) * IN for _, g in grp]
    b = ax.bar([j + (k - 1) * w for j in range(2)], v, w, color=col, label=lab)
    for bb, x, l in zip(b, v, lean): ax.text(bb.get_x() + bb.get_width() / 2, x + 0.6, f'{x:.0f} in\nlean {l:+.0f}', ha='center', fontsize=8)
ax.set_xticks([0, 1]); ax.set_xticklabels([f'{n}\n{len(g)} marks, {len({A[i]["cell"] for i in g})} cells' for n, g in grp], fontsize=9)
ax.set_ylabel('typical (median) error at the high-water marks, inches'); ax.set_ylim(0, 48); ax.legend(fontsize=8, loc='upper right')
ax.set_title('Hurricane Michael 2018, TEST half: every available edge sea level reads LOW; none beats the tide gauge\n'
             'Gap: the bay/river set is thin (11 marks in 5 cells); CORA under-reads the peak at Panama City by ~0.7 m', fontsize=10)
fig.tight_layout(); fig.savefig(os.path.join(H, 'results', '16-surge-michael-edges.png'))
