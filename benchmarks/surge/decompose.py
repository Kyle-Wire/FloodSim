"""Split each Sandy mark's miss into the edge-level error and the model's own transfer (Stage 2, surge, 11 Dec 2026).

miss = model level - mark = (edge peak - mark) + (model level - edge peak)
                            '-- edge error --'   '--- transfer ---'

The edge error is an input error (which sea level the box edge was handed). The transfer is what FloodSim's physics did
with it between the edge and the mark. Only marks the model wetted have a transfer; dry marks are listed, not split.
Reads the scored probe files in results/ (all Sandy, DEV, already read). Writes residuals/decomposition.csv and
results/11-surge-error-split.png. No model run, no new observation read.
"""
import csv, glob, json, os, statistics as st

HERE = os.path.dirname(os.path.abspath(__file__))
SENSOR = ('S5', 'S4')  # sensor-level edges, best first (S5 = S4 + corrected Keyport crest)

rows = {}
for f in sorted(glob.glob(os.path.join(HERE, 'results', '20*.json'))):
    for r in json.load(open(f)):
        for m in r['marks']:
            if m.get('model') is None:
                continue
            rows[(r['site'], r['variant'], m['id'])] = dict(
                site=r['site'], variant=r['variant'], water=r['water'], mark=m['id'], wet=bool(m['wet']),
                observed=m['observed'], edge=r['tide']['peak'], model=m['model'],
                edge_err=r['tide']['peak'] - m['observed'], transfer=m['model'] - r['tide']['peak'],
                miss=m['model'] - m['observed'], result=os.path.basename(f))

marks = sorted({(s, i) for (s, v, i) in rows})
out = []
for s, i in marks:
    g = rows.get((s, 'A', i))
    se = next((rows[(s, v, i)] for v in SENSOR if (s, v, i) in rows), None)
    for tag, r in (('gauge', g), ('sensor', se)):
        if r:
            out.append(dict(edge_kind=tag, **r))

with open(os.path.join(HERE, 'residuals', 'decomposition.csv'), 'w', newline='') as fh:
    w = csv.DictWriter(fh, fieldnames=list(out[0]))
    w.writeheader(); w.writerows(out)


def summ(kind):
    wet = [r for r in out if r['edge_kind'] == kind and r['wet']]
    return dict(n=len(wet), boxes=len({r['site'] for r in wet}),
                edge=st.median(abs(r['edge_err']) for r in wet), transfer=st.median(abs(r['transfer']) for r in wet),
                transfer_bias=st.median(r['transfer'] for r in wet), miss=st.median(abs(r['miss']) for r in wet))


S = {k: summ(k) for k in ('gauge', 'sensor')}
json.dump(S, open(os.path.join(HERE, 'residuals', 'decomposition.summary.json'), 'w'), indent=1)
print(json.dumps(S, indent=1))

if __name__ == '__main__':
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    M = 39.37
    fig, axes = plt.subplots(1, 2, figsize=(13, 8.5), sharey=True, facecolor='white')
    labels = [f'{s}  #{i}' for s, i in marks]
    for ax, kind, title in ((axes[0], 'gauge', 'Edge = nearest NOAA gauge (what a report can do)'),
                            (axes[1], 'sensor', 'Edge = nearby USGS storm sensor (tests the physics)')):
        for y, (s, i) in enumerate(marks):
            r = next((r for r in out if r['edge_kind'] == kind and r['site'] == s and r['mark'] == i), None)
            if not r:
                ax.text(0, y, 'not run', va='center', ha='center', fontsize=8, color='#999'); continue
            if not r['wet']:
                ax.plot(r['miss'] * M, y, 'x', color='#999', ms=7)
                continue
            ax.barh(y + 0.18, r['edge_err'] * M, height=0.34, color='#2f6db3')
            ax.barh(y - 0.18, r['transfer'] * M, height=0.34, color='#e07b26')
            ax.plot(r['miss'] * M, y, 'o', color='black', ms=4)
        sm = S[kind]
        ax.set_title(f'{title}\nwet marks {sm["n"]} in {sm["boxes"]} boxes: typical edge error {sm["edge"]*M:.1f} in, '
                     f'typical transfer {sm["transfer"]*M:.1f} in', fontsize=10)
        ax.axvline(0, color='#444', lw=0.8); ax.grid(axis='x', color='#ddd')
        ax.set_xlabel('inches (model minus mark; + = model too high)')
        ax.set_xlim(-75, 50)
    axes[0].set_yticks(range(len(marks))); axes[0].set_yticklabels(labels, fontsize=8)
    from matplotlib.lines import Line2D
    from matplotlib.patches import Patch
    fig.legend(handles=[Patch(color='#2f6db3', label='edge error: sea level handed to the box edge minus the mark'),
                        Patch(color='#e07b26', label="transfer: FloodSim's own change from edge to mark"),
                        Line2D([], [], marker='o', color='black', ls='', label='total miss'),
                        Line2D([], [], marker='x', color='#999', ls='', label='model left the mark dry (not split)')],
               loc='lower center', ncol=2, fontsize=9, frameon=False)
    fig.suptitle('Storm surge, Hurricane Sandy practice marks (DEV): where the miss comes from', fontsize=13, y=0.985)
    fig.text(0.5, 0.075, 'Keyport bay marks 6159/6160 (NJ-1348--1856) sit 0.4 m above a 4.02 m wall: the model stays behind it; '
             'waves are not modelled. All data already read; nothing new opened.', ha='center', fontsize=8.5, color='#555')
    fig.tight_layout(rect=(0, 0.1, 1, 0.95))
    fig.savefig(os.path.join(HERE, 'results', '11-surge-error-split.png'), dpi=130)
