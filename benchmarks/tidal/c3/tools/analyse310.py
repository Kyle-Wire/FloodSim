"""EXP-2026-310 analysis: diffs, joins, flagged grates, J225 tree. Usage: python -I analyse310.py <exp310 dir> <CR net json> <core raw dir>"""
import json, sys, hashlib, os, collections
D, CR, CORE = sys.argv[1], sys.argv[2], sys.argv[3]
x = json.load(open(os.path.join(D, 'raw', 'edgemere-310.json')))
cr = json.load(open(CR))
sha = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()
out = {'experiment': 'FloodSim/EXP-2026-310', 'box': 'edgemere', 'code': 'FloodSim acc8025 (branch claude/project-thread-c3zw4v head) + read-only hooks + ponding d262de1 gutterDrop hunk (scratch only)',
       'settings': x['settings'], 'util': x['util'], 'utilityData': x['utilityData'], 'solver': x['solver'], 'sensorCell': x['sensorCell']}
nets = x['nets']
# 1. hashes against Core's A1 files and the CR network
core = {k: sha(os.path.join(CORE, f'edgemere-{k}.inp')) for k in ('A', 'B')}
mine = {k: sha(os.path.join(D, 'raw', f'edgemere-{k}.inp')) for k in ('H', 'i', 'ii', 'iii')}
out['inp_sha256'] = {'mine': mine, 'core_A1': core, 'i_eq_coreA': mine['i'] == core['A'], 'ii_eq_coreB': mine['ii'] == core['B'], 'H_eq_i': mine['H'] == mine['i'], 'iii_eq_ii': mine['iii'] == mine['ii']}
strip = lambda nodes: [{k: v for k, v in n.items() if k != 'streetZ'} for n in nodes]  # streetZ is a debug field of the dump, not the network
IK = ('node', 'cell', 'fineCell', 'grates', 'real', 'crest', 'parts')
same_cr = {k: {'nodes': strip(nets[k]['nodes']) == strip(cr['nodes']), 'pipes': nets[k]['pipes'] == cr['pipes'], 'inlets': [{q: g.get(q) for q in IK} for g in nets[k]['inlets']] == [{q: g.get(q) for q in IK} for g in cr['inlets']]} for k in ('H', 'i')}
out['vs_CR_net_json'] = same_cr
out['counts'] = {k: {'nodes': len(n['nodes']), 'pipes': len(n['pipes']), 'inlets': len(n['inlets']), 'grates': n['stats'].get('grates'), 'realOutfalls': n['stats'].get('realOutfalls'), 'offsiteOutlets': n['stats'].get('offsiteOutlets')} for k, n in nets.items()}
out['counts']['CR'] = {'nodes': len(cr['nodes']), 'pipes': len(cr['pipes']), 'inlets': len(cr['inlets'])}
out['outfallJoins'] = {k: nets[k]['stats'].get('outfallJoins') for k in ('i', 'ii', 'iii')}
out['skippedOutfalls'] = {k: nets[k]['stats'].get('skippedOutfalls') for k in ('i', 'ii', 'iii')}

def ndiff(a, b):
    A = {n['name']: n for n in a['nodes']}; B = {n['name']: n for n in b['nodes']}
    added = sorted(set(B) - set(A), key=lambda s: int(s[1:]) if s[1:].isdigit() else 1e9); removed = sorted(set(A) - set(B))
    changed = []
    for k in sorted(set(A) & set(B), key=lambda s: int(s[1:]) if s[1:].isdigit() else 1e9):
        f = [f for f in set(A[k]) | set(B[k]) if A[k].get(f) != B[k].get(f)]
        if f: changed.append({'node': k, 'fields': sorted(f), **{f'{g}': [A[k].get(g), B[k].get(g)] for g in ('ground', 'invert', 'outfall', 'realOutfall', 'gutter') if g in f}})
    pk = lambda n, p: (n['nodes'][p['from']]['name'], n['nodes'][p['to']]['name'])
    PA = {pk(a, p): p for p in a['pipes']}; PB = {pk(b, p): p for p in b['pipes']}
    pch = [{'pipe': list(k), 'fields': sorted(f for f in set(PA[k]) | set(PB[k]) if f not in ('from', 'to', 'name') and PA[k].get(f) != PB[k].get(f))} for k in PA if k in PB]
    return {'nodes_added': added, 'nodes_removed': removed, 'nodes_changed': changed, 'pipes_added': [list(k) for k in PB if k not in PA], 'pipes_removed': [list(k) for k in PA if k not in PB],
            'pipes_changed': [p for p in pch if p['fields']]}
out['diff_i_ii'] = ndiff(nets['i'], nets['ii']); out['diff_ii_iii'] = ndiff(nets['ii'], nets['iii'])
il = lambda n: sorted((g['node'], g['fineCell'], g['grates']) for g in n['inlets'])
out['inlets_moved_ii_iii'] = [ [a, b] for a, b in zip(nets['ii']['inlets'], nets['iii']['inlets']) if a['fineCell'] != b['fineCell'] ]
out['inlets_moved_ii_iii'] = [{'node': a['nodeName'], 'grates': a['grates'], 'from_cell': a['fineCell'], 'to_cell': b['fineCell'], 'drop_before': round(a['drop'], 3), 'drop_after': round(b['drop'], 3), 'water_before': a['water'], 'water_after': b['water']} for a, b in out['inlets_moved_ii_iii']]

# 2. J225 -> outlet tree (build ii, the A1 build EXP-305 would use; also i and iii)
def tree(n, start='J225'):
    names = [a['name'] for a in n['nodes']]; s = names.index(start)
    down = collections.defaultdict(list); up = collections.defaultdict(list)
    for p in n['pipes']: down[p['from']].append(p); up[p['to']].append(p['from'])
    path, k, seen = [], s, set()
    while k not in seen:
        seen.add(k); a = n['nodes'][k]; ps = down.get(k, [])
        path.append({'node': a['name'], 'ground': round(a['ground'], 3), 'invert': round(a['invert'], 3), 'outfall': a['outfall'], 'realOutfall': a['realOutfall'], 'shore': a.get('shore'), 'city': (a.get('city') or {}).get('id') if isinstance(a.get('city'), dict) else None,
                     'pipe': ({'name': ps[0]['name'], 'to': names[ps[0]['to']], 'L': round(ps[0]['L'], 1), 'D': ps[0]['D'], 'shape': ps[0].get('shape', 'CIRCULAR'), 'W': ps[0].get('W'), 'barrels': ps[0].get('barrels', 1)} if ps else None), 'n_down': len(ps)})
        if not ps: break
        k = ps[0]['to']
    catch, st = set(), [s]
    while st:
        q = st.pop()
        if q in catch: continue
        catch.add(q); st += up.get(q, [])
    on = {p['node'] for p in path} | {names[q] for q in catch}
    outlet = path[-1]['node']
    # every node draining to the same outlet
    def outlet_of(k0):
        k, seen = k0, set()
        while k not in seen and down.get(k): seen.add(k); k = down[k][0]['to']
        return names[k]
    same = sorted({a['name'] for i, a in enumerate(n['nodes']) if outlet_of(i) == outlet})
    return {'path': path, 'outlet': outlet, 'upstream_of_J225': sorted(names[q] for q in catch), 'tree_nodes': sorted(on), 'outlet_catchment': same,
            **{f'{j}_on_path': j in {p['node'] for p in path} for j in ('J331', 'J341', 'J17')}, **{f'{j}_in_outlet_catchment': j in same for j in ('J331', 'J341', 'J17')}}, on, set(same)
T = {}
for k in ('i', 'ii', 'iii'):
    T[k], on, same = tree(nets[k])
    T[k]['_on'], T[k]['_same'] = on, same
# 3. flagged grates: real grate cells > 0.3 m below the ground under their node, or on a water cell; also grateless exchange points
def flags(n, t):
    r = []
    for g in n['inlets']:
        if g['drop'] > 0.3 or g['water']:
            r.append({'node': g['nodeName'], 'grates': g['grates'], 'real': g['real'], 'fineCell': g['fineCell'], 'drop_m': round(g['drop'], 3), 'z': round(g['z'], 3), 'zNode': round(g['zNode'], 3), 'water': g['water'],
                      'dist_sensor_m': round(g['distSensor'], 1), 'dist_node_m': round(g['distNode'], 1), 'on_J225_tree': g['nodeName'] in t['_on'], 'same_outlet_as_J225': g['nodeName'] in t['_same'], 'within_100m_sensor': g['distSensor'] <= 100})
    return sorted(r, key=lambda q: q['dist_sensor_m'])
out['flagged'] = {k: flags(nets[k], T[k]) for k in ('i', 'ii', 'iii')}
for k in T: T[k].pop('_on'); T[k].pop('_same')
out['J225_tree'] = T
out['grates_near_sensor_100m'] = {k: sorted([{'node': g['nodeName'], 'grates': g['grates'], 'real': g['real'], 'drop_m': round(g['drop'], 3), 'water': g['water'], 'dist_sensor_m': round(g['distSensor'], 1)} for g in nets[k]['inlets'] if g['distSensor'] <= 100], key=lambda q: q['dist_sensor_m']) for k in ('ii', 'iii')}
json.dump(out, open(os.path.join(D, 'exp310-edgemere.json'), 'w'), indent=1, default=str)
s = dict(out); [s.pop(k) for k in ('J225_tree', 'flagged', 'grates_near_sensor_100m', 'utilityData', 'settings', 'diff_i_ii', 'diff_ii_iii')]
print(json.dumps(s, indent=1, default=str)[:6000])
for k in ('i_ii', 'ii_iii'):
    d = out['diff_' + k]; print(k, {q: (len(v) if isinstance(v, list) else v) for q, v in d.items()}); print('  ', json.dumps(d)[:2500])
for k in ('i', 'ii', 'iii'):
    t = out['J225_tree'][k]; print('TREE', k, 'outlet', t['outlet'], ' -> '.join(f"{p['node']}" for p in t['path']), {q: t[q] for q in t if q.endswith('_path') or q.endswith('_catchment') and not q.startswith('outlet')}, 'upstream n', len(t['upstream_of_J225']), 'outlet catchment n', len(t['outlet_catchment']))
    print('  flagged', len(out['flagged'][k]), json.dumps(out['flagged'][k])[:3000])
print('near sensor', json.dumps(out['grates_near_sensor_100m'])[:2000])
