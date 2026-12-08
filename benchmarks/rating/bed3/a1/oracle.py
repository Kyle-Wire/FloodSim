"""BED-3 A1 (PROTOCOL.md): the oracle channel at each of the 6 DEV sites, from the gauge's own USGS channel measurements.
BED-1's rule: visits since 2010 at 0.5-1.5 x Q2, median width W and median area A, D = A / W. With fewer than 2 such
visits, the in-bank visits (flow <= 0.8 x Q2; since 2000 where there are any, else all), as check B. Q2 is the RT
candidates row's (the same Q2 the build gives the app). Writes a1/oracle.json.
   python benchmarks/rating/bed3/a1/oracle.py
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from common import *
import numpy as np, pandas as pd
from model import cm_rows

SITES = ['01115276', '03307000', '01672500', '04276842', '05063398', '09143000']


def main():
    rows = []
    for f in ('rt2/candidates.json', 'rt3/candidates.json'):
        rows += json.loads((RATING / f).read_text(encoding='utf8'))['rows']
    out = {}
    for sid in SITES:
        cand = next(r for r in rows if r['id'] == 'USGS-' + sid); q2 = cand['q2'] * CFS
        cm = cm_rows(sid); near = cm[(cm.year >= 2010) & (cm.Q >= 0.5 * q2) & (cm.Q <= 1.5 * q2)]; rule = 'near Q2 since 2010'
        if len(near) < 2:
            near = cm[(cm.Q >= 0.5 * q2) & (cm.Q <= 1.5 * q2)]; rule = 'near Q2, all years'
        if len(near) < 2:
            ib = cm[cm.Q <= 0.8 * q2]; ib2 = ib[ib.year >= 2000]; near = ib2 if len(ib2) else ib; rule = 'in-bank (fewer than 2 near Q2)'
        W, A = float(np.median(near.W)), float(np.median(near.A))
        out[sid] = {'W': round(W, 2), 'D': round(A / W, 3), 'n': int(len(near)), 'rule': rule, 'q2': round(q2, 2), 'qRange': [round(float(near.Q.min()), 2), round(float(near.Q.max()), 2)]}
        print(sid, out[sid])
    save_json(HERE / 'a1' / 'oracle.json', {'made': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), 'rule': __doc__.split('\n')[1].strip(), 'sites': out})


if __name__ == '__main__':
    main()
