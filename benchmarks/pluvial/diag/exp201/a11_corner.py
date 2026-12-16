"""Untracked (A11): a10_1.py's corner rule on a replay box. python a11_corner.py <grid.json> <out corner-pts.json>"""
import json, sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import a10_1 as A
g = json.load(open(sys.argv[1])); ny, nx = g['ny'], g['nx']
B = dict(z2=np.array(g['z'], float).reshape(ny, nx), road2=np.array(g['road'], bool).reshape(ny, nx), bld2=np.array(g['bld'], bool).reshape(ny, nx), x0=g['x0'], y1=g['y1'], ny2=ny, nx2=nx,
         roads=[(np.array(r['p'], float), r['w']) for r in g['roads'] if len(r['p']) >= 2])
B['road2'] &= ~B['bld2']; P = A.corner(B); json.dump(P.tolist(), open(sys.argv[2], 'w')); print('corner points', len(P))
