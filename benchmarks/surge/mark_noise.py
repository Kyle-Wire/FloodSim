"""EXP-2026-401: Sandy high-water-mark noise floor from mark pairs (proposal: experiments/proposed/EXP-2026-401-*.md).

Two marks within 100 m on the same named water body should record the same still-water peak. Half their squared
difference estimates one mark's noise (local setup, debris lines, survey), a floor no surge model can beat.
Sandy is DEV as a whole (all elevations already read). Bootstrap is over places (1 km cells), not pairs.
Writes results/mark-noise.json and results/12-surge-mark-noise.png.
"""
import json, math, os, random, re, statistics as st

HERE = os.path.dirname(os.path.abspath(__file__))
WAVE = re.compile(r'atlantic|ocean|gulf', re.I)
R, MAXD = 6371000.0, 100.0

marks = [m for m in json.load(open(os.path.join(HERE, 'data', 'sandy-hwms.json')))['marks']
         if m.get('elev_ft') is not None and m.get('vertical_datum_name') == 'NAVD88' and m.get('environment') == 'Coastal']


def dist(a, b):
    p1, p2 = math.radians(a['latitude']), math.radians(b['latitude'])
    dl = math.radians(b['longitude'] - a['longitude'])
    x = dl * math.cos((p1 + p2) / 2); y = p2 - p1
    return R * math.hypot(x, y)


def qual(m):
    q = (m.get('hwm_quality_name') or '').split(':')[0].strip().lower()
    return 'good' if q in ('excellent', 'good') else ('poor' if q in ('fair', 'poor') else 'unknown')


pairs = []
for i, a in enumerate(marks):
    for b in marks[i + 1:]:
        wa, wb = (a.get('waterbody') or '').strip().lower(), (b.get('waterbody') or '').strip().lower()
        if not wa or wa != wb:
            continue
        d = dist(a, b)
        if d > MAXD:
            continue
        diff = (a['elev_ft'] - b['elev_ft']) * 0.3048
        cell = (round(a['latitude'] / 0.009), round(a['longitude'] / 0.012))  # ~1 km place
        pairs.append(dict(a=a['id'], b=b['id'], d=d, diff=diff, wave=bool(WAVE.search(wa)), cell=cell,
                          q='good' if qual(a) == qual(b) == 'good' else 'mixed/poor', water=wa))


def floor(ps, seed=31, B=2000):
    """Typical single-mark noise: median |diff| / sqrt 2, one value per place first (median over its pairs)."""
    byc = {}
    for p in ps:
        byc.setdefault(p['cell'], []).append(abs(p['diff']))
    per = [st.median(v) for v in byc.values()]
    if not per:
        return None
    est = st.median(per) / math.sqrt(2)
    rnd = random.Random(seed); boot = []
    for _ in range(B):
        s = [rnd.choice(per) for _ in per]; boot.append(st.median(s) / math.sqrt(2))
    boot.sort()
    return dict(pairs=len(ps), places=len(per), floor_m=est, floor_in=est * 39.37,
                ci90_in=[boot[int(0.05 * B)] * 39.37, boot[int(0.95 * B)] * 39.37],
                pair_median_abs_in=st.median(abs(p['diff']) for p in ps) * 39.37)


out = dict(marks=len(marks), max_distance_m=MAXD,
           nonwave=floor([p for p in pairs if not p['wave']]),
           wave=floor([p for p in pairs if p['wave']]),
           nonwave_good=floor([p for p in pairs if not p['wave'] and p['q'] == 'good']),
           nonwave_mixed_poor=floor([p for p in pairs if not p['wave'] and p['q'] != 'good']),
           nonwave_within_30m=floor([p for p in pairs if not p['wave'] and p['d'] <= 30]))
json.dump(out, open(os.path.join(HERE, 'results', 'mark-noise.json'), 'w'), indent=1)
print(json.dumps(out, indent=1))

if __name__ == '__main__':
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    fig, ax = plt.subplots(figsize=(10, 5.6), facecolor='white')
    bins = [x * 2 for x in range(0, 31)]
    nw = [abs(p['diff']) * 39.37 for p in pairs if not p['wave']]
    wv = [abs(p['diff']) * 39.37 for p in pairs if p['wave']]
    ax.hist([nw, wv], bins=bins, stacked=False, color=['#2f6db3', '#c9a227'],
            label=[f'bay, sound, river pairs ({len(nw)})', f'open ocean pairs ({len(wv)})'])
    f = out['nonwave']
    ax.axvline(5.6, color='#e07b26', lw=2, ls='--'); ax.text(5.9, ax.get_ylim()[1] * 0.9, 'model, sensor edge:\n5.6 in typical miss', color='#e07b26', fontsize=9)
    ax.axvline(f['floor_in'], color='black', lw=2)
    ax.text(f['floor_in'] + 0.3, ax.get_ylim()[1] * 0.65,
            f"one mark's noise (bay/sound/river):\n{f['floor_in']:.1f} in (90 % {f['ci90_in'][0]:.1f}-{f['ci90_in'][1]:.1f})", fontsize=9)
    ax.set_xlabel('difference between two Sandy marks within 100 m on the same water (inches)')
    ax.set_ylabel('mark pairs'); ax.legend(frameon=False)
    ax.set_title('How much do two Sandy high-water marks at the same place disagree? (DEV, already read)', fontsize=11)
    ax.set_xlim(0, 60); ax.grid(axis='y', color='#eee')
    fig.tight_layout(); fig.savefig(os.path.join(HERE, 'results', '12-surge-mark-noise.png'), dpi=130)
