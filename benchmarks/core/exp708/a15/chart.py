# Core cycle 13 chart: EXP-708 A15 gate excess (stub vs twin) and EXP-724 tidal books (G start from src vs plain startStage S)
import json, glob, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
rows = [json.loads(l) for f in sorted(glob.glob('exp708/a15/out/*.jsonl')) for l in open(f)]
k = lambda r: (r['variant'], r['rule']); S = {k(r): r for r in rows if r['build'] == 'stub'}; T = {k(r): r for r in rows if r['build'] == 'twin'}
keys = sorted(S); E = [S[x]['residM3'] - T[x]['residM3'] for x in keys]
fig, ax = plt.subplots(1, 2, figsize=(13, 4.8))
a = ax[0]; a.bar(range(len(keys)), E, color='#c0504d'); a.axhspan(-0.10, 0.10, color='#9bbb59', alpha=0.3, label='pass band +-0.10 m3')
a.axhline(-0.28, ls='--', c='k', lw=1, label='H2: stub sea half unread (-0.28)'); a.set_xticks(range(len(keys))); a.set_xticklabels([f'{v}\n{r}' for v, r in keys], fontsize=7)
a.set_ylabel('gate excess E (m3), stub minus no-gate twin'); a.set_title('EXP-708 A15: stub gate vs dead-end twin, read with nodePct\nFAIL: E = -0.19 m3 on all 12 (modelled, sandbox K5/K9, cloud CPU, vendored SWMM 5.2.4)', fontsize=9); a.legend(fontsize=7, loc='lower right'); a.set_ylim(-0.35, 0.15)
cases = ['a3', '20240203', '20240409', '20240415', '20240703', '20241017', '20241203', '20250114', '20250303', '20250611', '20250803', '20251105', '20251203']
G, H = [], []
for c in cases:
    m = {r['mode']: r for r in json.load(open(f'exp724/results/exp724-{c}.json'))['runs']}; G.append(m['C']['books']['nodePct'])
    t = {r['mode']: r for r in json.load(open(f'../tidal/c5/results/exp316-{c}.json'))['runs']}; H.append(t['H']['books'].get('edgeHalfM3'))
b = ax[1]; x = range(len(cases)); b.bar([i - 0.2 for i in x], [abs(h) for h in H], 0.4, color='#4f81bd', label='plain start + held rule (H): |outlet-half water deleted| m3')
b2 = b.twinx(); b2.plot(x, G, 'o-', c='#c0504d', label='src heldStart (= tidal G): nodePct %'); b2.axhspan(-1, 1, color='#9bbb59', alpha=0.15); b2.set_ylim(-2, 2); b2.set_ylabel('SWMM books, nodePct (%)')
b.set_xticks(list(x)); b.set_xticklabels(cases, rotation=60, fontsize=7); b.set_ylabel('m3'); b.set_title('EXP-724: held-consistent start in src on tidal build B (SWMM alone)\nvector = tidal G on 13/13 windows, bit-identical results (modelled; NOAA Battery / USGS Inwood tides)', fontsize=9)
h1, l1 = b.get_legend_handles_labels(); h2, l2 = b2.get_legend_handles_labels(); b.legend(h1 + h2, l1 + l2, fontsize=7, loc='upper left')
fig.tight_layout(); fig.savefig('exp708/a15/core-cycle13.png', dpi=110)
