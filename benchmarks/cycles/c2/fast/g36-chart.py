# G36 (surveyed-bed carve) vs G3 per site, signed high-flow error. Reads the newest scored run of each project via node.
#   py -3 g36-chart.py "G36-K1=K 1.0" ["G36=K 0.4" ...]   → g36.png
import json, os, subprocess, sys
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
P = os.path.join(os.path.expanduser('~'), 'Documents', 'FloodSim Projects')
SITES = [('05063398', 'MN'), ('010965852', 'NH'), ('04276842', 'NY'), ('01452000', 'PA (control)')]
JS = r'''import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const { siteError } = await import(pathToFileURL(process.argv[2])); const d = path.join(process.argv[3], 'runs');
if (!fs.existsSync(d)) { console.log('null'); process.exit(0); }
const r = fs.readdirSync(d).filter(x => fs.existsSync(path.join(d, x, 'rt2-score.json'))).sort().at(-1);
const e = r ? siteError(JSON.parse(fs.readFileSync(path.join(d, r, 'rt2-score.json'), 'utf8'))) : null; console.log(e?.scored ? e.error : 'null');'''
js = os.path.join(os.environ.get('TEMP', '.'), 'g36err.mjs'); open(js, 'w').write(JS)
V = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..', 'rating', 'rt2', 'verdict.mjs'))
def err(site, cfg):
    o = subprocess.run(['node', js, V, os.path.join(P, f'C2 {site} {cfg}')], capture_output=True, text=True).stdout.strip()
    return None if o in ('', 'null') else float(o)
series = [('G3', 'G3 (smoother channel)', '#a8a29e'), ('G13', 'G13 (+ BED-3 carve)', '#2563eb')] + [(a.split('=')[0], a.split('=')[1], c) for a, c in zip(sys.argv[1:], ['#c2410c', '#16a34a', '#7c3aed'])]
fig, ax = plt.subplots(figsize=(11, 5.5)); w = 0.8 / len(series); out = {}
for j, (cfg, lab, c) in enumerate(series):
    v = [err(s, cfg) for s, _ in SITES]; out[cfg] = dict(zip([s for s, _ in SITES], v))
    xs = [i + (j - (len(series) - 1) / 2) * w for i in range(len(SITES))]
    # 'no valid score' = the scorer refused the run (NY K 0.4: level rises as the flow falls), or it has not run
    ax.bar(xs, [x if x is not None else 0 for x in v], w * .92, color=c, label=lab)
    for x, y in zip(xs, v): ax.text(x, (y or 0) + (0.02 if (y or 0) >= 0 else -0.06), 'no valid score' if y is None else f'{y:+.2f}', ha='center', fontsize=8, rotation=90 if y is None else 0)
ax.axhline(0, color='k', lw=.8); ax.set_xticks(range(len(SITES))); ax.set_xticklabels([n for _, n in SITES]); ax.set_ylabel('error at high flow (m), model − measured'); ax.legend(fontsize=8)
ax.set_title('G36: carving the gauge reach down to the surveyed bed (flood cycle 2, P8)', loc='left', fontsize=11); fig.tight_layout(); fig.savefig('g36.png', dpi=110); print(json.dumps(out))
